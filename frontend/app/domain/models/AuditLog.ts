export interface AuditLog {
  auditId: number;
  action: string;
  entityType: string | null;
  entityId: string | null;
  detail: unknown;
  ipAddress: string | null;
  createdAt: string;
  user: { userId: number; username: string; role: string } | null;
}
