import { Request, Response } from 'express';
import prisma from '../libs/db';
import { Folder, SavedArticle } from 'generated/prisma/client';


type FolderWithChildren = Folder & {
  articles: SavedArticle[];
  children: FolderWithChildren[];
};

// Recursively get all descendant folder IDs
const getAllDescendantIds = (folders: Folder[], parentId: string): string[] => {
  const result: string[] = [];

  const walk = (id: string) => {
    folders
      .filter(f => f.parentId === id)
      .forEach(child => {
        result.push(child.id);
        walk(child.id);
      });
  };

  walk(parentId);
  return result;
};

//Check if there is a folder with the same name at the same level
const existsFolderWithName = async (
  userId: string,
  parentId: string | null,
  name: string,
  excludeId?: string
) => {
  const folder = await prisma.folder.findFirst({
    where: {
      userId,
      parentId,
      name,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    }
  });

  return folder !== null;
};


// Tạo folder (có thể là folder gốc hoặc folder con)
export const createFolder = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id; // Lấy từ middleware auth
    const { name, parentId } = req.body;

    if (!name) {
      return res.status(400).json({ message: "Folder name is required" });
    }

    // Nếu parentId có, kiểm tra folder cha tồn tại và thuộc user
    if (parentId) {
      const parentFolder = await prisma.folder.findUnique({
        where: { id: parentId },
      });

      if (!parentFolder || parentFolder.userId !== userId) {
        return res.status(404).json({ message: "Parent folder not found" });
      }
    }
    // Kiểm tra trùng tên trong cùng một cấp


    const folder = await prisma.folder.create({
      data: {
        name,
        userId: userId as string,
        parentId: parentId || null,
      },
    });

    return res.status(201).json(folder);
  } catch (err: any) {
    console.error(err);

    // Bắt lỗi trùng tên UNIQUE
    if (err.code === 'P2002') {
      return res.status(400).json({
        message: "A folder with this name already exists in this location."
      });
    }
    return res.status(500).json({ message: "Create folder failed" });
  }
};

// export const getFoldersTree = async (req: Request, res: Response) => {
//   try {
//     const userId = req.user?.id;
//     if (!userId) return res.status(401).json({ message: "Unauthorized" });

//     // Lấy tất cả folder của user
//     let folders = await prisma.folder.findMany({
//       where: { userId },
//       include: { articles: true }, // articles luôn có
//     });

//     // Nếu chưa có folder root → tạo
//     if (!folders.some(f => f.parentId === null)) {
//       const rootFolder = await prisma.folder.create({
//         data: {
//           name: "Lưu trữ chung",
//           userId,
//           parentId: null
//         },
//         include: { articles: true } // để rootFolder có luôn articles
//       });
//       folders = [...folders, rootFolder];
//     }

//     // Build tree, đảm bảo luôn có articles và children
//     const buildTree = (folders: (Folder & { articles: SavedArticle[] })[], parentId: string | null = null): FolderWithChildren[] =>
//       folders
//         .filter(f => f.parentId === parentId)
//         .map(f => ({
//           ...f,
//           articles: f.articles || [],
//           children: buildTree(folders, f.id)
//         }));

//     const tree = buildTree(folders);

//     return res.status(200).json(tree);
//   } catch (err) {
//     console.error(err);
//     return res.status(500).json({ message: "Get folders failed" });
//   }
// };

export const getFoldersTree = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    // Lấy folder user, KHÔNG include articles
    let folders = await prisma.folder.findMany({
      where: { userId },
    });

    // Nếu chưa có folder root → tạo
    if (!folders.some(f => f.parentId === null)) {
      const rootFolder = await prisma.folder.create({
        data: {
          name: "Lưu trữ chung",
          userId,
          parentId: null
        },
      });
      folders = [...folders, rootFolder];
    }

    // Build tree
    const buildTree = (folders: Folder[], parentId: string | null = null): any[] =>
      folders
        .filter(f => f.parentId === parentId)
        .map(f => ({
          ...f,
          children: buildTree(folders, f.id),
        }));

    const tree = buildTree(folders);

    return res.status(200).json(tree);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Get folders failed" });
  }
};

export const getFolders = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    // 1. Lấy root folder
    let rootFolder = await prisma.folder.findFirst({
      where: { userId, parentId: null },
    });

    if (!rootFolder) {
      rootFolder = await prisma.folder.create({
        data: {
          name: "Lưu trữ chung",
          userId,
          parentId: null
        }
      });
    }

    // 2. Các folder con (recent)
    const recentFolders = await prisma.folder.findMany({
      where: { userId, parentId: rootFolder.id },
      orderBy: { createdAt: "desc" },
      take: 6,
    });

    // 3. Trả về thành mảng
    return res.status(200).json({
      folders: [
        rootFolder,
        ...recentFolders,
      ],
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Failed to get folders" });
  }
};


export const getFolderById = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const parentId = req.params.id; // nếu null là folder gốc

    const children = await prisma.folder.findMany({
      where: { userId, parentId },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({ children });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Failed to get children folders" });
  }
};

export const getAllFolders = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const folders = await prisma.folder.findMany({
      where: { userId },
    });
    return res.status(200).json({ folders });
  }
  catch (error) {
    console.error('Error during getting all folders:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const deleteFolders = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const { folderIds } = req.body;
    console.log('Deleting folders with ids:', folderIds);

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!Array.isArray(folderIds) || folderIds.length === 0) {
      return res.status(400).json({ message: "Folder ids are required" });
    }

    // Xóa nhiều folder cùng lúc (chỉ của user hiện tại)
    const result = await prisma.folder.deleteMany({
      where: {
        id: { in: folderIds },
        userId,
      },
    });

    if (result.count === 0) {
      return res.status(404).json({ message: "No folders deleted" });
    }

    return res.status(200).json({
      message: "Folders deleted successfully",
      deletedCount: result.count,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Delete folders failed" });
  }
};

export const moveFolders = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const { folderIds, targetParentId } = req.body;
    console.log('targetParentId:', targetParentId);

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!Array.isArray(folderIds) || folderIds.length === 0) {
      return res.status(400).json({ message: "folderIds is required" });
    }

    // 1. Lấy toàn bộ folder của user
    const allFolders = await prisma.folder.findMany({
      where: { userId },
    });


    // 2. Validate target parent
    if (targetParentId) {
      const target = allFolders.find(f => f.id === targetParentId);
      if (!target) {
        return res.status(404).json({ message: "Target folder not found" });
      }
    }

    // 3. Chống move vào chính nó hoặc con của nó
    for (const folderId of folderIds) {
      if (folderId === targetParentId) {
        return res.status(400).json({
          message: "Cannot move folder into itself",
        });
      }

      const descendants = getAllDescendantIds(allFolders, folderId);
      if (descendants.includes(targetParentId)) {
        return res.status(400).json({
          message: "Cannot move folder into its own child",
        });
      }
    }

    // 4. Check trùng tên ở folder đích
    const targetLevelFolders = allFolders.filter(
      f => f.parentId === (targetParentId ?? null)
    );

    const movingFolders = allFolders.filter(f =>
      folderIds.includes(f.id)
    );

    for (const moving of movingFolders) {
      const duplicate = targetLevelFolders.find(
        f => f.name === moving.name && f.id !== moving.id
      );
      if (duplicate) {
        return res.status(400).json({
          message: `Folder "${moving.name}" already exists in target folder`,
        });
      }
    }

    // 5. Update parentId hàng loạt
    await prisma.folder.updateMany({
      where: {
        id: { in: folderIds },
        userId,
      },
      data: {
        parentId: targetParentId ?? null,
      },
    });

    return res.status(200).json({
      message: "Folders moved successfully",
      movedCount: folderIds.length,
    });

  } catch (error) {
    console.error("Move folders error:", error);
    return res.status(500).json({ message: "Move folders failed" });
  }
};


export const renameFolder = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const folderId = req.params.id;
    const { newName } = req.body;
    // Kiểm tra folder có tồn tại và thuộc user
    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
    });
    if (!folder || folder.userId !== userId) {
      return res.status(404).json({ message: "Folder not found" });
    }
    // Kiểm tra trùng tên trong cùng một cấp
    if (!newName || typeof newName !== "string") {
      return res.status(400).json({ message: "New folder name is required" });
    }
    // Nếu tên không thay đổi
    if (folder.name === newName.trim()) {
      return res.status(200).json({ message: "No changes" });
    }
    const folderExists = await existsFolderWithName(userId as string, folder.parentId, newName, folderId);

    if (folderExists) {
      return res.status(400).json({ message: "A folder with this name already exists." });
    }

    // Cập nhật tên folder
    await prisma.folder.update({
      where: { id: folderId },
      data: { name: newName },
    });
    return res.status(200).json({ message: "Folder renamed successfully" });
  } catch (error) {
    console.error('Error during renaming folder:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}