-- CreateTable
CREATE TABLE `stock_movements` (
    `movement_id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `qty_change` INTEGER NOT NULL,
    `balance_after` INTEGER NOT NULL,
    `reason` ENUM('opening', 'sale', 'order_edit', 'cancel', 'order_delete', 'return', 'import', 'adjustment', 'manual') NOT NULL,
    `doc_no` VARCHAR(40) NULL,
    `user_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `stock_movements_product_id_created_at_idx`(`product_id`, `created_at`),
    PRIMARY KEY (`movement_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Each product's card starts with today's shelf count.
INSERT INTO `stock_movements` (`product_id`, `qty_change`, `balance_after`, `reason`, `created_at`)
SELECT `product_id`, `stock_qty`, `stock_qty`, 'opening', NOW(3) FROM `products`;
