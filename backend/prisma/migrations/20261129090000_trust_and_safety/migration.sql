-- Trust & safety: sign-in sessions and history, two-step sign-in, shop identity checks (KYC),
-- shop reviews, product reports (take-downs) and order disputes.

-- AlterTable
ALTER TABLE `products` ADD COLUMN `blocked_at` DATETIME(3) NULL,
    ADD COLUMN `blocked_reason` VARCHAR(255) NULL;

-- AlterTable
ALTER TABLE `refresh_tokens` ADD COLUMN `ip_address` VARCHAR(45) NULL,
    ADD COLUMN `session_id` VARCHAR(36) NULL;

-- Sessions signed in before this change: each token is its own session.
UPDATE `refresh_tokens` SET `session_id` = UUID() WHERE `session_id` IS NULL;
ALTER TABLE `refresh_tokens` MODIFY `session_id` VARCHAR(36) NOT NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `totp_enabled_at` DATETIME(3) NULL,
    ADD COLUMN `totp_last_step` INTEGER NULL,
    ADD COLUMN `totp_recovery_codes` JSON NULL,
    ADD COLUMN `totp_secret` TEXT NULL;

-- CreateTable
CREATE TABLE `login_events` (
    `event_id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NULL,
    `identifier` VARCHAR(150) NULL,
    `method` VARCHAR(20) NOT NULL,
    `success` BOOLEAN NOT NULL,
    `reason` VARCHAR(50) NULL,
    `ip_address` VARCHAR(45) NULL,
    `user_agent` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `login_events_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `login_events_created_at_idx`(`created_at`),
    PRIMARY KEY (`event_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shop_kyc` (
    `kyc_id` INTEGER NOT NULL AUTO_INCREMENT,
    `shop_id` INTEGER NOT NULL,
    `doc_type` ENUM('id_card', 'passport') NOT NULL,
    `doc_number` VARCHAR(50) NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `front_image` VARCHAR(255) NOT NULL,
    `back_image` VARCHAR(255) NULL,
    `selfie_image` VARCHAR(255) NULL,
    `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `reject_reason` VARCHAR(255) NULL,
    `submitted_by` INTEGER NOT NULL,
    `submitted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewed_by` INTEGER NULL,
    `reviewed_at` DATETIME(3) NULL,

    UNIQUE INDEX `shop_kyc_shop_id_key`(`shop_id`),
    INDEX `shop_kyc_status_idx`(`status`),
    PRIMARY KEY (`kyc_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shop_reviews` (
    `review_id` INTEGER NOT NULL AUTO_INCREMENT,
    `shop_id` INTEGER NOT NULL,
    `order_id` INTEGER NOT NULL,
    `customer_id` INTEGER NOT NULL,
    `rating` INTEGER NOT NULL,
    `comment` TEXT NULL,
    `reply` TEXT NULL,
    `replied_at` DATETIME(3) NULL,
    `is_hidden` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    UNIQUE INDEX `shop_reviews_order_id_key`(`order_id`),
    INDEX `shop_reviews_shop_id_is_hidden_idx`(`shop_id`, `is_hidden`),
    PRIMARY KEY (`review_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_reports` (
    `report_id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `shop_id` INTEGER NOT NULL,
    `reporter_id` INTEGER NULL,
    `email` VARCHAR(255) NULL,
    `reason` ENUM('counterfeit', 'illegal', 'prohibited', 'misleading', 'scam', 'other') NOT NULL,
    `detail` TEXT NULL,
    `status` ENUM('open', 'dismissed', 'actioned') NOT NULL DEFAULT 'open',
    `resolution` VARCHAR(255) NULL,
    `resolved_by` INTEGER NULL,
    `resolved_at` DATETIME(3) NULL,
    `ip_address` VARCHAR(45) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `product_reports_status_created_at_idx`(`status`, `created_at`),
    INDEX `product_reports_product_id_idx`(`product_id`),
    PRIMARY KEY (`report_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_disputes` (
    `dispute_id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER NOT NULL,
    `shop_id` INTEGER NOT NULL,
    `customer_id` INTEGER NOT NULL,
    `reason` ENUM('not_received', 'wrong_item', 'damaged', 'not_as_described', 'missing_items', 'other') NOT NULL,
    `status` ENUM('open', 'escalated', 'resolved', 'cancelled') NOT NULL DEFAULT 'open',
    `resolution` TEXT NULL,
    `resolved_by` INTEGER NULL,
    `resolved_at` DATETIME(3) NULL,
    `escalated_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    INDEX `order_disputes_shop_id_status_idx`(`shop_id`, `status`),
    INDEX `order_disputes_customer_id_idx`(`customer_id`),
    INDEX `order_disputes_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`dispute_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dispute_messages` (
    `message_id` INTEGER NOT NULL AUTO_INCREMENT,
    `dispute_id` INTEGER NOT NULL,
    `side` ENUM('customer', 'shop', 'platform') NOT NULL,
    `sender_id` INTEGER NULL,
    `body` TEXT NOT NULL,
    `image_url` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `dispute_messages_dispute_id_created_at_idx`(`dispute_id`, `created_at`),
    PRIMARY KEY (`message_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `refresh_tokens_session_id_idx` ON `refresh_tokens`(`session_id`);

-- AddForeignKey
ALTER TABLE `login_events` ADD CONSTRAINT `login_events_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shop_kyc` ADD CONSTRAINT `shop_kyc_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shop_reviews` ADD CONSTRAINT `shop_reviews_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shop_reviews` ADD CONSTRAINT `shop_reviews_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`order_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shop_reviews` ADD CONSTRAINT `shop_reviews_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_reports` ADD CONSTRAINT `product_reports_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_reports` ADD CONSTRAINT `product_reports_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_reports` ADD CONSTRAINT `product_reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_disputes` ADD CONSTRAINT `order_disputes_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`order_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_disputes` ADD CONSTRAINT `order_disputes_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_disputes` ADD CONSTRAINT `order_disputes_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `dispute_messages` ADD CONSTRAINT `dispute_messages_dispute_id_fkey` FOREIGN KEY (`dispute_id`) REFERENCES `order_disputes`(`dispute_id`) ON DELETE CASCADE ON UPDATE CASCADE;

