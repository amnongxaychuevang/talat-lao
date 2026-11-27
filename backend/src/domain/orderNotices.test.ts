import { describe, it, expect } from 'vitest';
import { customerNotice, noticeLang, noticeText } from './orderNotices';

describe('customerNotice', () => {
  it('says nothing about a bill that was just created', () => {
    expect(customerNotice(null, { status: 'pending_payment' })).toBeNull();
  });

  it('tells the customer about payment, confirmation, shipping and cancelling', () => {
    expect(customerNotice({ status: 'pending_payment' }, { status: 'paid' })).toBe('paid');
    expect(customerNotice({ status: 'paid' }, { status: 'confirmed' })).toBe('confirmed');
    expect(customerNotice({ status: 'packed' }, { status: 'shipped' })).toBe('shipped');
    expect(customerNotice({ status: 'pending_payment' }, { status: 'cancelled' })).toBe('cancelled');
  });

  it('stays quiet about packing on the shop floor', () => {
    expect(customerNotice({ status: 'confirmed' }, { status: 'packed' })).toBeNull();
    expect(customerNotice({ status: 'confirmed' }, { status: 'pack_failed' })).toBeNull();
  });

  it('tells about a rejected slip once', () => {
    expect(customerNotice({ status: 'pending_payment', slipStatus: 'pending_review' }, { status: 'pending_payment', slipStatus: 'rejected' })).toBe('slip_rejected');
    expect(customerNotice({ status: 'pending_payment', slipStatus: 'rejected' }, { status: 'pending_payment', slipStatus: 'rejected' })).toBeNull();
  });
});

describe('noticeText', () => {
  it('fills in the bill number and, when shipped, the tracking number', () => {
    expect(noticeText('shipped', 'en', { orderNo: 'SO-1', trackingNo: 'AN123' }).body).toBe('Order SO-1 is on its way, tracking AN123');
    expect(noticeText('shipped', 'lo', { orderNo: 'SO-1' }).body).toBe('ບິນ SO-1: ສົ່ງອອກແລ້ວ');
  });

  it('falls back to Lao for an unknown language', () => {
    expect(noticeLang('th')).toBe('lo');
    expect(noticeLang('en')).toBe('en');
  });
});
