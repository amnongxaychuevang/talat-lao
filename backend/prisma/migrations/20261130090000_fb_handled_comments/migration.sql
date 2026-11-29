-- CreateTable
CREATE TABLE `fb_handled_comments` (
    `comment_id` VARCHAR(100) NOT NULL,
    `shop_id` INTEGER NOT NULL,
    `source` VARCHAR(10) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fb_handled_comments_created_at_idx`(`created_at`),
    PRIMARY KEY (`comment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
