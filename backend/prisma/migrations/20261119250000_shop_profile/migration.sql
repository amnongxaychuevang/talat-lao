-- CreateTable
CREATE TABLE `shop_profile` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `name` VARCHAR(80) NULL,
    `name_en` VARCHAR(80) NULL,
    `tagline` VARCHAR(150) NULL,
    `tagline_en` VARCHAR(150) NULL,
    `logo_url` VARCHAR(255) NULL,
    `email` VARCHAR(150) NULL,
    `address` VARCHAR(500) NULL,
    `address_en` VARCHAR(500) NULL,
    `opening_hours` VARCHAR(150) NULL,
    `opening_hours_en` VARCHAR(150) NULL,
    `facebook_url` VARCHAR(255) NULL,
    `updated_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

