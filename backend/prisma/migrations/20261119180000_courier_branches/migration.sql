-- Couriers in Laos deliver branch to branch: the branch the customer collects at (per order)
-- and the branch the shop drops parcels off at (per courier).
-- AlterTable
ALTER TABLE `orders` ADD COLUMN `destination_branch` VARCHAR(150) NULL;

-- AlterTable
ALTER TABLE `shipping_rates` ADD COLUMN `origin_branch` VARCHAR(150) NULL;
