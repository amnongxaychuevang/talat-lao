-- AlterTable
ALTER TABLE `products` ADD COLUMN `promo_ends_at` DATETIME(3) NULL,
    ADD COLUMN `promo_price` DECIMAL(12, 2) NULL,
    ADD COLUMN `promo_starts_at` DATETIME(3) NULL;
