-- AlterTable
ALTER TABLE `products` ADD COLUMN `brand` VARCHAR(100) NULL,
    ADD COLUMN `tracks_expiry` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `stock_import_items` ADD COLUMN `expiry_date` DATE NULL,
    ADD COLUMN `lot_no` VARCHAR(60) NULL;

-- CreateIndex
CREATE INDEX `products_brand_idx` ON `products`(`brand`);

-- CreateIndex
CREATE INDEX `stock_import_items_product_id_expiry_date_idx` ON `stock_import_items`(`product_id`, `expiry_date`);
