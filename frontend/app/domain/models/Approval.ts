// Stock bills and expenses an employee files wait for an admin's decision.
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export const APPROVAL_BADGE: Record<ApprovalStatus, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-danger',
};
