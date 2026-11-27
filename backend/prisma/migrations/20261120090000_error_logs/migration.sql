-- CreateTable
CREATE TABLE `error_logs` (
    `error_id` INTEGER NOT NULL AUTO_INCREMENT,
    `fingerprint` VARCHAR(64) NOT NULL,
    `source` ENUM('server', 'browser') NOT NULL,
    `message` VARCHAR(500) NOT NULL,
    `stack` TEXT NULL,
    `path` VARCHAR(300) NULL,
    `method` VARCHAR(10) NULL,
    `status_code` INTEGER NULL,
    `user_id` INTEGER NULL,
    `user_agent` VARCHAR(300) NULL,
    `count` INTEGER NOT NULL DEFAULT 1,
    `first_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `resolved_at` DATETIME(3) NULL,

    UNIQUE INDEX `error_logs_fingerprint_key`(`fingerprint`),
    INDEX `error_logs_resolved_at_last_seen_at_idx`(`resolved_at`, `last_seen_at`),
    PRIMARY KEY (`error_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

