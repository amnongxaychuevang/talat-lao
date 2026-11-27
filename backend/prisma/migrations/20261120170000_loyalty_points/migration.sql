-- AlterTable
ALTER TABLE `orders` ADD COLUMN `points_discount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `points_used` INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `loyalty_settings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `kip_per_point` INTEGER NOT NULL DEFAULT 10000,
    `point_value` DECIMAL(12, 2) NOT NULL DEFAULT 100,
    `max_redeem_percent` INTEGER NOT NULL DEFAULT 50,
    `updated_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_entries` (
    `entry_id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `order_id` INTEGER NULL,
    `points` INTEGER NOT NULL,
    `reason` ENUM('earn', 'redeem', 'redeem_refund', 'earn_revoke', 'adjust') NOT NULL,
    `note` VARCHAR(255) NULL,
    `created_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `loyalty_entries_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `loyalty_entries_order_id_idx`(`order_id`),
    PRIMARY KEY (`entry_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `loyalty_entries` ADD CONSTRAINT `loyalty_entries_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_entries` ADD CONSTRAINT `loyalty_entries_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`order_id`) ON DELETE SET NULL ON UPDATE CASCADE;

