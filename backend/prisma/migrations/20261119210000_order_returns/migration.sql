-- Goods brought back after delivery: per return, and per bill line (back on the shelf or written off).
-- CreateTable
CREATE TABLE `order_returns` (
    `return_id` INTEGER NOT NULL AUTO_INCREMENT,
    `return_no` VARCHAR(30) NOT NULL,
    `order_id` INTEGER NOT NULL,
    `refund_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `goods_value` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `cost_value` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `damaged_cost` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `note` VARCHAR(255) NULL,
    `created_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `order_returns_return_no_key`(`return_no`),
    INDEX `order_returns_order_id_idx`(`order_id`),
    INDEX `order_returns_created_at_idx`(`created_at`),
    PRIMARY KEY (`return_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_return_items` (
    `return_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `return_id` INTEGER NOT NULL,
    `order_item_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `qty` INTEGER NOT NULL,
    `restock` BOOLEAN NOT NULL,
    `unit_price` DECIMAL(12, 2) NOT NULL,
    `cost_price` DECIMAL(12, 2) NOT NULL,

    INDEX `order_return_items_return_id_idx`(`return_id`),
    INDEX `order_return_items_order_item_id_idx`(`order_item_id`),
    PRIMARY KEY (`return_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `order_returns` ADD CONSTRAINT `order_returns_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`order_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_returns` ADD CONSTRAINT `order_returns_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_return_items` ADD CONSTRAINT `order_return_items_return_id_fkey` FOREIGN KEY (`return_id`) REFERENCES `order_returns`(`return_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_return_items` ADD CONSTRAINT `order_return_items_order_item_id_fkey` FOREIGN KEY (`order_item_id`) REFERENCES `order_items`(`item_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_return_items` ADD CONSTRAINT `order_return_items_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

