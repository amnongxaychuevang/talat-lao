-- AlterTable
ALTER TABLE `orders` ADD COLUMN `payment_method` ENUM('transfer', 'cod') NOT NULL DEFAULT 'transfer';

-- AlterTable
ALTER TABLE `shipping_rates` ADD COLUMN `cod_enabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `cod_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0;

