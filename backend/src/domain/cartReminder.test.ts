import { describe, it, expect } from 'vitest';
import { cartReminderDue, cartReminderText } from './cartReminder';

describe('forgotten cart reminder', () => {
  const now = new Date('2026-11-20T12:00:00Z');
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
  it('is sent once, a day after the last change, and not for old or empty carts', () => {
    expect(cartReminderDue({ itemCount: 2, updatedAt: hoursAgo(25), remindedAt: null }, now)).toBe(true);
    expect(cartReminderDue({ itemCount: 2, updatedAt: hoursAgo(5), remindedAt: null }, now)).toBe(false);
    expect(cartReminderDue({ itemCount: 0, updatedAt: hoursAgo(25), remindedAt: null }, now)).toBe(false);
    expect(cartReminderDue({ itemCount: 2, updatedAt: hoursAgo(25), remindedAt: hoursAgo(1) }, now)).toBe(false);
    expect(cartReminderDue({ itemCount: 2, updatedAt: hoursAgo(24 * 8), remindedAt: null }, now)).toBe(false);
  });
  it('lists the items, escaped', () => {
    const t = cartReminderText('en', 'TalatLao', ['Tee <b>'], 'https://s.la/checkout');
    expect(t.mail.text).toContain('1 item(s)');
    expect(t.mail.html).toContain('Tee &lt;b&gt;');
  });
});
