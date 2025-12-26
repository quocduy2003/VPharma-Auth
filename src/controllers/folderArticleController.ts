import { Request, Response } from 'express';
import prisma from '../libs/db';
import qs from 'qs';
import axios from 'axios';


// Kiểm tra folder có tồn tại và thuộc user
const getUserFolder = async (userId: string, folderId: string) => {
    const folder = await prisma.folder.findUnique({ where: { id: folderId } });
    if (!folder || folder.userId !== userId) return null;
    return folder;
};

// Kiểm tra article có tồn tại và thuộc user
const getUserArticle = async (userId: string, articleId: string) => {
    const article = await prisma.savedArticle.findUnique({
        where: { id: articleId },
        include: { folder: true },
    });
    if (!article || article.folder.userId !== userId) return null;
    return article;
};


//lấy danh sách bài viết trong folder
export const getArticleInFolder = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        const folderId = req.params.folderId;
        const sortKey = (req.query.sortKey as string) || "LATEST_SAVED";
        const keyword = (req.query.search as string) || "";
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const folder = await getUserFolder(userId as string, folderId);
        if (!folder) {
            return res.status(404).json({ message: "Folder not found" });
        }

        const page = parseInt(req.query.page as string) || 1;
        const pageSize = parseInt(req.query.pageSize as string) || 10;
        const skip = (page - 1) * pageSize;

        // --- SORT TRONG PRISMA ---
        let prismaSort: any = {};

        if (sortKey === "LATEST_SAVED") {
            prismaSort = { createdAt: "desc" };
        } else {
            // fallback: để giữ đúng thứ tự khi fetch Strapi
            prismaSort = { createdAt: "desc" };
        }
        const folderArticles = await prisma.savedArticle.findMany({
            where: { folderId: folder.id },
            skip,
            take: pageSize,
            orderBy: prismaSort,
        });

        const articleIds = folderArticles.map((fa) => fa.postId);

        if (articleIds.length === 0) {
            return res.json({ data: [], total: 0, page, limit: pageSize });
        }

        const query = qs.stringify(
            {
                filters: {
                    id: {
                        $in: articleIds,
                    },
                },
                populate: {
                    coverImage: true,
                    blog_category: true,
                },

            },
            { encodeValuesOnly: true }
        );
        const response = await axios.get(`${process.env.STRAPI_API_URL}/blog-posts?${query}`);

        const strapiData = response?.data.data;
        let filtered = [...strapiData];

        if (keyword) {
            filtered = filtered.filter((item: any) =>
                item.attributes.title.toLowerCase().includes(keyword.toLowerCase())
            );
        }

        const existingIds = strapiData.map((item: any) => item.id.toString());

        // Tìm ID nào không còn trong Strapi → xóa khỏi Prisma
        const missingIds = articleIds.filter((id) => !existingIds.includes(id));

        if (missingIds.length > 0) {
            await prisma.savedArticle.deleteMany({
                where: {
                    postId: { in: missingIds },
                    folderId,
                },
            });
        }
        switch (sortKey) {
            case "LATEST_PUBLISH":
                strapiData.sort((a: any, b: any) =>
                    new Date(b.publishedAt).getTime() -
                    new Date(a.publishedAt).getTime()
                );
                break;

            case "TITLE_ASC":
                strapiData.sort((a: any, b: any) =>
                    a.title.localeCompare(b.title)
                );
                break;

            case "TITLE_DESC":
                strapiData.sort((a: any, b: any) =>
                    b.title.localeCompare(a.title)
                );
                break;
        }

        const total = await prisma.savedArticle.count({
            where: { folderId },
        });
        return res.json({ data: filtered, total: total, page, limit: pageSize });

    } catch (error) {
        console.error('Error during getting articles in folder:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};


// thêm bài viết vào folder
export const addArticleToFolder = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id; // Lấy từ middleware auth
        const { postId, folderId } = req.params;

        if (!postId || !folderId) {
            return res.status(400).json({ message: "postId and folderId are required" });
        }

        const folder = await getUserFolder(userId as string, folderId);
        if (!folder) {
            return res.status(404).json({ message: "Folder not found" });
        }
        const exists = await prisma.savedArticle.findFirst({ where: { postId, folderId } });
        if (exists) {
            return res.status(400).json({ message: "Article already exists in this folder" });
        }
        await prisma.savedArticle.create({
            data: {
                postId,
                folderId: folder.id,
            }
        });
        return res.status(200).json({ message: "Article added successfully" });

    } catch (error) {
        console.error('Error during creating article:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}

// Move posts between folders
export const moveArticle = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        const { articleIds, targetFolderId } = req.body;

        // 1️⃣ Auth
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        // 2️⃣ Validate input
        if (!Array.isArray(articleIds) || articleIds.length === 0 || !targetFolderId) {
            return res.status(400).json({
                message: "articleIds (array) and targetFolderId are required",
            });
        }

        // 3️⃣ ÉP articleIds → string[] (QUAN TRỌNG)
        const articleIdStrings: string[] = articleIds
            .map(String)
            .filter(id => id.trim().length > 0);

        if (articleIdStrings.length === 0) {
            return res.status(400).json({ message: "Invalid articleIds" });
        }

        // 4️⃣ Check folder đích
        const targetFolder = await getUserFolder(userId, targetFolderId);
        if (!targetFolder) {
            return res.status(404).json({ message: "Target folder not found" });
        }

        // 5️⃣ Lấy bài viết thuộc user
        const articles = await prisma.savedArticle.findMany({
            where: {
                postId: { in: articleIdStrings },
                folder: { userId },
            },
        });

        if (articles.length === 0) {
            return res.status(404).json({ message: "Articles not found" });
        }

        // 6️⃣ Check bài đã tồn tại ở folder đích
        const postIds = articles.map(a => a.postId);

        const existed = await prisma.savedArticle.findMany({
            where: {
                postId: { in: postIds },
                folderId: targetFolderId,
            },
            select: { postId: true },
        });

        const existedPostIds = new Set(existed.map(e => e.postId));

        // 7️⃣ Chỉ move bài chưa tồn tại
        const movableIds = articles
            .filter(a => !existedPostIds.has(a.postId))
            .map(a => a.id);

        if (movableIds.length === 0) {
            return res.status(400).json({
                message: "Selected articles already exist in target folder",
            });
        }

        // 8️⃣ Move hàng loạt
        const result = await prisma.savedArticle.updateMany({
            where: {
                id: { in: movableIds },
            },
            data: {
                folderId: targetFolderId,
            },
        });

        return res.status(200).json({
            message: "Articles moved successfully",
            movedCount: result.count,
        });

    } catch (error) {
        console.error("Error during moving articles:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};


//delete article
export const deleteArticles = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        const { articleIds } = req.body;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        if (!Array.isArray(articleIds) || articleIds.length === 0) {
            return res.status(400).json({ message: "Article ids are required" });
        }

        const stringIds = articleIds.map(id => id.toString());

        const result = await prisma.savedArticle.deleteMany({
            where: {
                postId: {
                    in: stringIds,
                },
            },
        });



        if (result.count === 0) {
            return res.status(404).json({ message: "No articles deleted" });
        }

        return res.status(200).json({
            message: "Articles deleted successfully",
            deletedCount: result.count,
        });
    } catch (error) {
        console.error("Error during deleting articles:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};



