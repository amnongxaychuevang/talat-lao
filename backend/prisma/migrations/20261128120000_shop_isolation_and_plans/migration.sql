-- Shop isolation + shop packages.
-- 1. shop_id becomes required on every shop-owned table (and a shop with rows cannot be hard-deleted).
-- 2. shops.plan_ends_at + shop_plans / shop_subscriptions / platform_billing for the paid packages.

-- DropForeignKey
ALTER TABLE `products` DROP FOREIGN KEY `products_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `orders` DROP FOREIGN KEY `orders_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `stock_imports` DROP FOREIGN KEY `stock_imports_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `stock_adjustments` DROP FOREIGN KEY `stock_adjustments_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `expenses` DROP FOREIGN KEY `expenses_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `cash_adjustments` DROP FOREIGN KEY `cash_adjustments_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `suppliers` DROP FOREIGN KEY `suppliers_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `purchase_orders` DROP FOREIGN KEY `purchase_orders_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `coupons` DROP FOREIGN KEY `coupons_shop_id_fkey`;

-- DropForeignKey
ALTER TABLE `employees` DROP FOREIGN KEY `employees_shop_id_fkey`;

-- Backfill: rows saved before shops existed (or with the shop left empty) belong to the first shop.
-- From here on every shop-owned row must name its shop, so no query can widen to "all shops" by accident.
SET @first_shop := (SELECT MIN(`shop_id`) FROM `shops`);
UPDATE `products` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `orders` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `stock_imports` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `stock_adjustments` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `expenses` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `cash_adjustments` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `suppliers` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `purchase_orders` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `coupons` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;
UPDATE `employees` SET `shop_id` = @first_shop WHERE `shop_id` IS NULL;

-- AlterTable
ALTER TABLE `products` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `orders` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `stock_imports` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `stock_adjustments` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `expenses` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `cash_adjustments` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `suppliers` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `purchase_orders` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `coupons` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `employees` MODIFY `shop_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `shops` ADD COLUMN `plan_ends_at` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `shop_plans` (
    `plan_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `name_en` VARCHAR(100) NULL,
    `months` INTEGER NOT NULL,
    `price` DECIMAL(14, 2) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    PRIMARY KEY (`plan_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shop_subscriptions` (
    `subscription_id` INTEGER NOT NULL AUTO_INCREMENT,
    `shop_id` INTEGER NOT NULL,
    `plan_id` INTEGER NULL,
    `kind` ENUM('paid', 'grant') NOT NULL DEFAULT 'paid',
    `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `months` INTEGER NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `slip_url` VARCHAR(255) NULL,
    `slip_hash` VARCHAR(64) NULL,
    `note` TEXT NULL,
    `reject_reason` VARCHAR(255) NULL,
    `period_start` DATETIME(3) NULL,
    `period_end` DATETIME(3) NULL,
    `requested_by` INTEGER NULL,
    `reviewed_by` INTEGER NULL,
    `reviewed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `shop_subscriptions_slip_hash_key`(`slip_hash`),
    INDEX `shop_subscriptions_shop_id_created_at_idx`(`shop_id`, `created_at`),
    INDEX `shop_subscriptions_status_idx`(`status`),
    PRIMARY KEY (`subscription_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `platform_billing` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `bank_name` VARCHAR(100) NULL,
    `account_name` VARCHAR(150) NULL,
    `account_no` VARCHAR(50) NULL,
    `qr_image_url` VARCHAR(255) NULL,
    `instructions` TEXT NULL,
    `trial_days` INTEGER NOT NULL DEFAULT 90,
    `updated_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `products` ADD CONSTRAINT `products_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_imports` ADD CONSTRAINT `stock_imports_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_adjustments` ADD CONSTRAINT `stock_adjustments_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_adjustments` ADD CONSTRAINT `cash_adjustments_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `suppliers` ADD CONSTRAINT `suppliers_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `coupons` ADD CONSTRAINT `coupons_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shop_subscriptions` ADD CONSTRAINT `shop_subscriptions_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shop_subscriptions` ADD CONSTRAINT `shop_subscriptions_plan_id_fkey` FOREIGN KEY (`plan_id`) REFERENCES `shop_plans`(`plan_id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- Every shop that is already open starts its free trial today (90 days), so nobody is closed by this change.
-- Shops still waiting for approval get their trial when the platform admin approves them.
UPDATE `shops` SET `plan_ends_at` = DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 90 DAY) WHERE `plan_ends_at` IS NULL AND `is_active` = 1 AND `deleted_at` IS NULL;

-- The platform's own billing row (account filled in later by the platform admin).
INSERT INTO `platform_billing` (`id`, `trial_days`) VALUES (1, 90) ON DUPLICATE KEY UPDATE `id` = `id`;
