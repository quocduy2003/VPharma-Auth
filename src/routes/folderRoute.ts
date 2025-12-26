import express from 'express';
import { createFolder, deleteFolders, getAllFolders, getFolderById, getFolders, getFoldersTree, moveFolders, renameFolder } from '../controllers/folderController';


const router = express.Router();

router.get('/', getFolders );

router.post('/', createFolder);

router.get('/tree', getFoldersTree);

router.get('/all', getAllFolders);

router.get('/:id', getFolderById );

router.delete('/', deleteFolders );

router.put('/move', moveFolders);

router.put('/:id', renameFolder );



export default router;