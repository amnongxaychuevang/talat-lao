-- PromptPay is a Thai payment ID; Lao shops take bank transfers (account number / QR), so the field goes.
-- AlterTable
ALTER TABLE `payment_settings` DROP COLUMN `promptpay_id`;
