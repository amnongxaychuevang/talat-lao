import { describe, expect, it } from 'vitest';
import { liveStartedText, questionAnsweredText, questionVisible, reviewInviteDue, reviewInviteText } from './community';

const day = 86_400_000;
const now = new Date('2026-12-01T12:00:00Z');

describe('questionVisible', () => {
  it('shows answered questions to all, open ones only to the asker, hidden ones to nobody', () => {
    const q = { userId: 7, answer: null as string | null, hiddenAt: null as Date | null };
    expect(questionVisible(q, 7)).toBe(true);
    expect(questionVisible(q, 8)).toBe(false);
    expect(questionVisible(q, null)).toBe(false);
    expect(questionVisible({ ...q, answer: 'ມີ' }, null)).toBe(true);
    expect(questionVisible({ ...q, answer: 'ມີ', hiddenAt: now }, 7)).toBe(false);
  });
});

describe('reviewInviteDue', () => {
  const o = { status: 'shipped', shippedAt: new Date(now.getTime() - 4 * day), reviewInvitedAt: null as Date | null, customerId: 3 };
  it('invites once, a few days after shipping, only signed-in customers', () => {
    expect(reviewInviteDue(o, now)).toBe(true);
    expect(reviewInviteDue({ ...o, shippedAt: new Date(now.getTime() - day) }, now)).toBe(false);
    expect(reviewInviteDue({ ...o, shippedAt: new Date(now.getTime() - 40 * day) }, now)).toBe(false);
    expect(reviewInviteDue({ ...o, reviewInvitedAt: now }, now)).toBe(false);
    expect(reviewInviteDue({ ...o, customerId: null }, now)).toBe(false);
    expect(reviewInviteDue({ ...o, status: 'cancelled' }, now)).toBe(false);
  });
});

describe('texts', () => {
  it('fills the shop, product and bill in the customer language', () => {
    expect(liveStartedText('lo', 'ຮ້ານນ້ອຍ', 'ເສື້ອໃໝ່').title).toBe('ຮ້ານນ້ອຍ ກຳລັງ Live');
    expect(questionAnsweredText('en', 'Mug', 'Yes, in stock').body).toBe('Mug: Yes, in stock');
    const invite = reviewInviteText('en', 'Shop <A>', 'SO1', 'https://x/account/orders');
    expect(invite.push.body).toContain('bill SO1');
    expect(invite.mail.html).toContain('Shop &lt;A&gt;');
  });
});
