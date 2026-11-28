-- AlterTable: Expand employees with personal, work duty, and compensation fields
ALTER TABLE `employees`
  ADD COLUMN `full_name_en` VARCHAR(150) NULL,
  ADD COLUMN `gender` VARCHAR(20) NULL,
  ADD COLUMN `email` VARCHAR(150) NULL,
  ADD COLUMN `duty` VARCHAR(255) NULL,
  ADD COLUMN `base_salary` DECIMAL(12, 2) NULL,
  ADD COLUMN `hired_at` DATE NULL,
  ADD COLUMN `id_card_no` VARCHAR(60) NULL,
  ADD COLUMN `bank_account` VARCHAR(150) NULL,
  ADD COLUMN `province` VARCHAR(100) NULL,
  ADD COLUMN `district` VARCHAR(100) NULL,
  ADD COLUMN `village` VARCHAR(100) NULL,
  ADD COLUMN `address` VARCHAR(255) NULL;
