/*
  Warnings:

  - Added the required column `updatedAt` to the `Folder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `SavedArticle` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable Folder
ALTER TABLE `folder`
ADD COLUMN `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
ADD COLUMN `parentId` VARCHAR(191) NULL,
ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3);

-- AlterTable SavedArticle
ALTER TABLE `savedarticle`
ADD COLUMN `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3);

-- AddForeignKey Folder.parentId -> Folder.id
ALTER TABLE `folder`
ADD CONSTRAINT `Folder_parentId_fkey`
FOREIGN KEY (`parentId`) REFERENCES `Folder`(`id`)
ON DELETE SET NULL
ON UPDATE CASCADE;
