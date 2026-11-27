-- AlterTable
ALTER TABLE `shops`
  ADD COLUMN `name_en` VARCHAR(150) NULL,
  ADD COLUMN `email` VARCHAR(150) NULL,
  ADD COLUMN `cover_url` VARCHAR(255) NULL,
  ADD COLUMN `province` VARCHAR(100) NULL,
  ADD COLUMN `district` VARCHAR(100) NULL,
  ADD COLUMN `village` VARCHAR(100) NULL,
  ADD COLUMN `house_no` VARCHAR(50) NULL,
  ADD COLUMN `location_url` VARCHAR(255) NULL,
  ADD COLUMN `shipping_couriers` JSON NULL,
  ADD COLUMN `opening_hours` JSON NULL,
  ADD COLUMN `payout_account` JSON NULL;
