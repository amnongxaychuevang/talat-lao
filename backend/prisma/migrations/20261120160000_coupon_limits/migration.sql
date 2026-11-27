-- AlterTable
ALTER TABLE `coupons` ADD COLUMN `category_id` INTEGER NULL,
    ADD COLUMN `first_order_only` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `max_uses_per_customer` INTEGER NULL,
    MODIFY `type` ENUM('percent', 'amount', 'free_shipping') NOT NULL;

-- AddForeignKey
ALTER TABLE `coupons` ADD CONSTRAINT `coupons_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`category_id`) ON DELETE SET NULL ON UPDATE CASCADE;

