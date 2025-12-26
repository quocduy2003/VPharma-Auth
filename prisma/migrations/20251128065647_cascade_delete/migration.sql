-- DropForeignKey
ALTER TABLE `folder` DROP FOREIGN KEY `Folder_parentId_fkey`;

-- DropForeignKey
ALTER TABLE `savedarticle` DROP FOREIGN KEY `SavedArticle_folderId_fkey`;

-- DropIndex
DROP INDEX `Folder_parentId_fkey` ON `folder`;

-- DropIndex
DROP INDEX `SavedArticle_folderId_fkey` ON `savedarticle`;

-- AddForeignKey
ALTER TABLE `Folder` ADD CONSTRAINT `Folder_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `Folder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SavedArticle` ADD CONSTRAINT `SavedArticle_folderId_fkey` FOREIGN KEY (`folderId`) REFERENCES `Folder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
