-- AlterTable
ALTER TABLE `audit_logs` MODIFY `action` ENUM('login', 'login_failed', 'logout', 'create', 'update', 'delete', 'status_change', 'approve', 'reject', 'price_change', 'ban', 'unban', 'slip_upload', 'export', 'customer_cancel', 'auto_cancel') NOT NULL;
