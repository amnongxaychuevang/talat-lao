-- Customers may live in Laos (province > district > village) or Thailand.
-- Existing accounts were all registered with Thai addresses.
ALTER TABLE `users`
    ADD COLUMN `country` ENUM('LA', 'TH') NOT NULL DEFAULT 'LA',
    ADD COLUMN `village` VARCHAR(100) NULL;
UPDATE `users` SET `country` = 'TH' WHERE `province` IS NOT NULL;

-- CreateTable
CREATE TABLE `lao_provinces` (
    `province_id` INTEGER NOT NULL,
    `name_lo` VARCHAR(100) NOT NULL,
    `name_en` VARCHAR(100) NOT NULL,

    PRIMARY KEY (`province_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lao_districts` (
    `district_id` INTEGER NOT NULL,
    `province_id` INTEGER NOT NULL,
    `name_lo` VARCHAR(100) NOT NULL,
    `name_en` VARCHAR(100) NOT NULL,

    INDEX `lao_districts_province_id_idx`(`province_id`),
    PRIMARY KEY (`district_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `lao_districts` ADD CONSTRAINT `lao_districts_province_id_fkey` FOREIGN KEY (`province_id`) REFERENCES `lao_provinces`(`province_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Thai couriers → Lao couriers. Orders keep their history under the matching Lao courier;
-- the old rates are dropped and the seed adds the Lao ones.
ALTER TABLE `orders` MODIFY `courier` ENUM('jt', 'flash', 'kerry', 'anousith', 'hal', 'mixay', 'pickup') NOT NULL;
UPDATE `orders` SET `courier` = CASE `courier` WHEN 'jt' THEN 'anousith' WHEN 'flash' THEN 'hal' WHEN 'kerry' THEN 'mixay' ELSE `courier` END;
ALTER TABLE `orders` MODIFY `courier` ENUM('anousith', 'hal', 'mixay', 'pickup') NOT NULL;

DELETE FROM `shipping_rates` WHERE `courier` IN ('jt', 'flash', 'kerry');
ALTER TABLE `shipping_rates` MODIFY `courier` ENUM('anousith', 'hal', 'mixay', 'pickup') NOT NULL;
