-- AlterTable
ALTER TABLE `products` ADD COLUMN `barcode` VARCHAR(64) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `products_barcode_key` ON `products`(`barcode`);

