-- Refunds: what a cancelled, already-paid bill gave back to the customer, and when.
-- AlterTable
ALTER TABLE `orders` ADD COLUMN `refund_amount` DECIMAL(12, 2) NULL,
    ADD COLUMN `refund_note` VARCHAR(255) NULL,
    ADD COLUMN `refunded_at` DATETIME(3) NULL;

-- Bills paid and cancelled before this existed were treated as fully refunded when cancelled;
-- write that down so the cash book stays as it was.
UPDATE `orders`
SET `refund_amount` = `total_amount`, `refunded_at` = COALESCE(`cancelled_at`, `updated_at`, `created_at`)
WHERE `status` = 'cancelled' AND `paid_at` IS NOT NULL;
