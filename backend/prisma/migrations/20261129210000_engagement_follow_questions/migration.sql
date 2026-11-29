-- AlterTable
ALTER TABLE `orders` ADD COLUMN `review_invited_at` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `shop_follows` (
    `user_id` INTEGER NOT NULL,
    `shop_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `shop_follows_shop_id_idx`(`shop_id`),
    PRIMARY KEY (`user_id`, `shop_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_questions` (
    `question_id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `shop_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `question` TEXT NOT NULL,
    `answer` TEXT NULL,
    `answered_by` INTEGER NULL,
    `answered_at` DATETIME(3) NULL,
    `hidden_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `product_questions_product_id_created_at_idx`(`product_id`, `created_at`),
    INDEX `product_questions_shop_id_answered_at_idx`(`shop_id`, `answered_at`),
    PRIMARY KEY (`question_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `shop_follows` ADD CONSTRAINT `shop_follows_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shop_follows` ADD CONSTRAINT `shop_follows_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_questions` ADD CONSTRAINT `product_questions_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_questions` ADD CONSTRAINT `product_questions_shop_id_fkey` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`shop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_questions` ADD CONSTRAINT `product_questions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_questions` ADD CONSTRAINT `product_questions_answered_by_fkey` FOREIGN KEY (`answered_by`) REFERENCES `users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Bills already delivered before this feature are never invited (no surprise messages about old orders).
UPDATE `orders` SET `review_invited_at` = CURRENT_TIMESTAMP(3) WHERE `status` = 'shipped';
