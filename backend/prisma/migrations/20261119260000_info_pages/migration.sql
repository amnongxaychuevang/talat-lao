-- CreateTable
CREATE TABLE `info_pages` (
    `slug` VARCHAR(30) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `title_en` VARCHAR(120) NULL,
    `body` TEXT NOT NULL,
    `body_en` TEXT NULL,
    `is_published` BOOLEAN NOT NULL DEFAULT false,
    `updated_at` DATETIME(3) NULL,
    `updated_by` INTEGER NULL,

    PRIMARY KEY (`slug`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

