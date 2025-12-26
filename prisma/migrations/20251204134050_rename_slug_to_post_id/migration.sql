/*
  Warnings:

  - You are about to drop the column `slug` on the `savedarticle` table. All the data in the column will be lost.
  - Added the required column `postId` to the `SavedArticle` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `savedarticle` DROP COLUMN `slug`,
    ADD COLUMN `postId` VARCHAR(191) NOT NULL;
