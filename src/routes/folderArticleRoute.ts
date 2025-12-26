import express from 'express';
import { addArticleToFolder, deleteArticles, moveArticle, getArticleInFolder } from '../controllers/folderArticleController';


const router = express.Router();

router.post('/:folderId/:postId', addArticleToFolder);
router.get('/:folderId/articles', getArticleInFolder); // You can add a controller to get articles in a folder
router.put("/articles/move", moveArticle);
router.delete("/articles", deleteArticles);

export default router;