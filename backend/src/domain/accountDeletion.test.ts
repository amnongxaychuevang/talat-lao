import { describe, expect, it } from 'vitest';
import { deletionBlock, deletedUsername } from './accountDeletion';

const base = { role: 'customer', shopMemberships: 0, username: 'Noy', confirm: 'noy', passwordOk: true as boolean | null };

describe('deletionBlock', () => {
  it('lets a customer close their account', () => {
    expect(deletionBlock(base)).toBeNull();
    expect(deletionBlock({ ...base, passwordOk: null })).toBeNull();
  });
  it('refuses staff, shop members and wrong confirmations', () => {
    expect(deletionBlock({ ...base, role: 'admin' })).toBe('not_customer');
    expect(deletionBlock({ ...base, shopMemberships: 1 })).toBe('shop_member');
    expect(deletionBlock({ ...base, confirm: 'someone' })).toBe('wrong_confirmation');
    expect(deletionBlock({ ...base, passwordOk: false })).toBe('wrong_password');
  });
  it('names the closed account by id', () => {
    expect(deletedUsername(12)).toBe('deleted_12');
  });
});
