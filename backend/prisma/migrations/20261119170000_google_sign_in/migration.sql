-- "Continue with Google": the Google account id and its e-mail on the user (null for username sign-up).
-- AlterTable
ALTER TABLE `users` ADD COLUMN `email` VARCHAR(255) NULL,
    ADD COLUMN `google_id` VARCHAR(64) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `users_google_id_key` ON `users`(`google_id`);
