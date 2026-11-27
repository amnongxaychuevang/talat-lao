-- AlterTable
ALTER TABLE `orders` ADD COLUMN `contact_email` VARCHAR(255) NULL,
    ADD COLUMN `notice_lang` VARCHAR(2) NOT NULL DEFAULT 'lo';

