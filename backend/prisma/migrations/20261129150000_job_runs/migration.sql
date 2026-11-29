-- CreateTable
CREATE TABLE `job_runs` (
    `name` VARCHAR(50) NOT NULL,
    `locked_until` DATETIME(3) NULL,
    `last_started_at` DATETIME(3) NULL,
    `last_finished_at` DATETIME(3) NULL,
    `last_ok` BOOLEAN NULL,
    `last_error` TEXT NULL,
    `runs` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

