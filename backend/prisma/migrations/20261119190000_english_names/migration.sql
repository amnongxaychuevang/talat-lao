-- English names for the English shop (empty = the Lao text is shown).
-- AlterTable
ALTER TABLE `categories` ADD COLUMN `name_en` VARCHAR(100) NULL;

-- AlterTable
ALTER TABLE `products` ADD COLUMN `description_en` TEXT NULL,
    ADD COLUMN `name_en` VARCHAR(200) NULL;
