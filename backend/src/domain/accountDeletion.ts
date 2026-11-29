// A customer may close their own account (privacy policy: "delete your account at any time").
// Staff and shop owners cannot: their name is on shop records and a shop needs a handover first.

export type DeletionBlock = 'not_customer' | 'shop_member' | 'wrong_confirmation' | 'wrong_password';

export interface DeletionCheck {
  role: string;
  /** Active memberships in any shop (owner, manager, staff, pack team). */
  shopMemberships: number;
  username: string;
  /** What the user typed to confirm: their username. */
  confirm: string;
  /** null = the account has no password of its own to check (Google / Facebook sign-up). */
  passwordOk: boolean | null;
}

export function deletionBlock(c: DeletionCheck): DeletionBlock | null {
  if (c.role !== 'customer') return 'not_customer';
  if (c.shopMemberships > 0) return 'shop_member';
  if (c.confirm.trim().toLowerCase() !== c.username.toLowerCase()) return 'wrong_confirmation';
  if (c.passwordOk === false) return 'wrong_password';
  return null;
}

/** The name a closed account keeps (usernames are unique; the old one becomes free again). */
export const deletedUsername = (userId: number) => `deleted_${userId}`;
