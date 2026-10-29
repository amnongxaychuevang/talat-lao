-- Customers are in Laos only: the Thai address lists and the Thai-only columns go,
-- and the Lao lists become the plain `provinces` / `districts`.
DROP TABLE `sub_districts`;
DROP TABLE `districts`;
DROP TABLE `provinces`;

RENAME TABLE `lao_provinces` TO `provinces`, `lao_districts` TO `districts`;
ALTER TABLE `districts` DROP FOREIGN KEY `lao_districts_province_id_fkey`;
ALTER TABLE `districts` RENAME INDEX `lao_districts_province_id_idx` TO `districts_province_id_idx`;
ALTER TABLE `districts` ADD CONSTRAINT `districts_province_id_fkey` FOREIGN KEY (`province_id`) REFERENCES `provinces`(`province_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `users`
    DROP COLUMN `country`,
    DROP COLUMN `sub_district`,
    DROP COLUMN `zipcode`;
