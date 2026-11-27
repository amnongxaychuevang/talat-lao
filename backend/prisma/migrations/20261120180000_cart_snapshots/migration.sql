-- CreateTable
CREATE TABLE `cart_snapshots` (
    `user_id` INTEGER NOT NULL,
    `items` JSON NOT NULL,
    `lang` VARCHAR(2) NOT NULL DEFAULT 'lo',
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reminded_at` DATETIME(3) NULL,

    INDEX `cart_snapshots_updated_at_idx`(`updated_at`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `cart_snapshots` ADD CONSTRAINT `cart_snapshots_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

