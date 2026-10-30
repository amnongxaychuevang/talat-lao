-- AlterTable
ALTER TABLE `payment_settings` ADD COLUMN `shop_phone` VARCHAR(30) NULL,
    ADD COLUMN `unpaid_cancel_hours` INTEGER NOT NULL DEFAULT 24;
