-- Sales tools: buy-X-get-Y deals, Facebook Live sessions with their line-up, order source (CF), shop tax details.

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `deal_discount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `deal_name` VARCHAR(100) NULL,
    ADD COLUMN `live_id` INTEGER NULL,
    ADD COLUMN `source` VARCHAR(20) NULL;

-- AlterTable
ALTER TABLE `shops` ADD COLUMN `tax_id` VARCHAR(30) NULL,
    ADD COLUMN `vat_registered` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `bundle_deals` (
    `deal_id` INTEGER NOT NULL AUTO_INCREMENT,
    `shop_id` INTEGER NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `name_en` VARCHAR(100) NULL,
    `buy_qty` INTEGER NOT NULL,
    `free_qty` INTEGER NOT NULL,
    `starts_at` DATETIME(3) NULL,
    `ends_at` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,
    `userUserId` INTEGER NULL,

    INDEX `bundle_deals_shop_id_is_active_idx`(`shop_id`, `is_active`),
    PRIMARY KEY (`deal_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bundle_deal_products` (
    `deal_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,

    INDEX `bundle_deal_products_product_id_idx`(`product_id`),
    PRIMARY KEY (`deal_id`, `product_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `live_sessions` (
    `live_id` INTEGER NOT NULL AUTO_INCREMENT,
    `shop_id` INTEGER NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `starts_at` DATETIME(3) NOT NULL,
    `ended_at` DATETIME(3) NULL,
    `status` ENUM('scheduled', 'live', 'ended') NOT NULL DEFAULT 'scheduled',
    `live_url` VARCHAR(255) NULL,
    `note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,
    `userUserId` INTEGER NULL,

    INDEX `live_sessions_shop_id_starts_at_idx`(`shop_id`, `starts_at`),
    INDEX `live_sessions_status_starts_at_idx`(`status`, `starts_at`),
    PRIMARY KEY (`live_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `live_items` (
    `item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `live_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `live_price` DECIMAL(12, 2) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `live_items_live_id_code_key`(`live_id`, `code`),
    UNIQUE INDEX `live_items_live_id_product_id_key`(`live_id`, `product_id`),
    PRIMARY KEY (`item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_live_id_fkey` FOREIGN KEY (`live_id`) REFERENCES `live_sessions`(`live_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bundle_deals` ADD CONSTRAINT `bundle_deals_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bundle_deals` ADD CONSTRAINT `bundle_deals_userUserId_fkey` FOREIGN KEY (`userUserId`) REFERENCES `users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bundle_deal_products` ADD CONSTRAINT `bundle_deal_products_deal_id_fkey` FOREIGN KEY (`deal_id`) REFERENCES `bundle_deals`(`deal_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bundle_deal_products` ADD CONSTRAINT `bundle_deal_products_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `live_sessions` ADD CONSTRAINT `live_sessions_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `live_sessions` ADD CONSTRAINT `live_sessions_userUserId_fkey` FOREIGN KEY (`userUserId`) REFERENCES `users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `live_items` ADD CONSTRAINT `live_items_live_id_fkey` FOREIGN KEY (`live_id`) REFERENCES `live_sessions`(`live_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `live_items` ADD CONSTRAINT `live_items_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Bills made from a Facebook "CF" comment or message before this change carry it in their note.
UPDATE `orders` SET `source` = 'facebook_cf' WHERE `source` IS NULL AND `note` LIKE 'Facebook CF%';
