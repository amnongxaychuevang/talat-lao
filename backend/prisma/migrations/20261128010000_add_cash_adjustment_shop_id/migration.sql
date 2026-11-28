-- AlterTable
ALTER TABLE `cash_adjustments` ADD COLUMN `shop_id` INTEGER NULL;

-- CreateIndex
CREATE INDEX `cash_adjustments_shop_id_idx` ON `cash_adjustments`(`shop_id`);

-- AddForeignKey
ALTER TABLE `cash_adjustments` ADD CONSTRAINT `cash_adjustments_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE SET NULL ON UPDATE CASCADE;
