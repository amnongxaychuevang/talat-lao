import { afterEach, describe, it, expect, vi } from 'vitest';
import { prisma, shopId } from './helpers';
import fbGraph from '../../src/modules/facebook/application/FacebookGraphService';
import geminiReply from '../../src/modules/facebook/application/GeminiReplyService';
import { answerComment, pollPageComments } from '../../src/modules/facebook/application/FacebookCommentHandler';

const PAGE = '9990001';

async function connectTestShop() {
  const id = await shopId('test-shop');
  await prisma.shop.update({ where: { shopId: id }, data: { fbPageId: PAGE, fbAccessToken: 'test-token', aiAutoReply: true } });
  return id;
}

afterEach(async () => {
  vi.restoreAllMocks();
  await prisma.shop.updateMany({ where: { fbPageId: PAGE }, data: { fbPageId: null, fbAccessToken: null, aiAutoReply: false } });
});

describe('Facebook comment poller', () => {
  it('answers a CF comment once: makes the bill, replies under it and in the inbox', async () => {
    const id = await connectTestShop();
    const now = new Date();
    const comment = { id: `${PAGE}_post_c1`, message: 'CF TEE-BLK-M 02055556666', createdTime: new Date(now.getTime() - 60_000).toISOString(), fromId: 'cust-1', fromName: 'ລູກຄ້າ ທົດສອບ' };
    vi.spyOn(fbGraph, 'recentComments').mockResolvedValue([
      comment,
      { id: `${PAGE}_post_own`, message: 'ຂອບໃຈ', createdTime: comment.createdTime, fromId: PAGE, fromName: 'Page' },
      { id: `${PAGE}_post_old`, message: 'CF TEE-BLK-M', createdTime: new Date(now.getTime() - 3600_000).toISOString(), fromId: 'cust-2', fromName: null },
    ]);
    const replied = vi.spyOn(fbGraph, 'replyToComment').mockResolvedValue(undefined);
    const inbox = vi.spyOn(fbGraph, 'sendPrivateReply').mockResolvedValue(undefined);
    const before = await prisma.order.count({ where: { shopId: id, source: 'facebook_cf' } });

    expect(await pollPageComments(now)).toBe(1);
    // Second run, and the webhook arriving late with the same comment: nothing more.
    expect(await pollPageComments(now)).toBe(0);
    expect(await answerComment({ shopId: id, fbPageId: PAGE, fbAccessToken: 'test-token' }, { commentId: comment.id, message: comment.message, fromId: 'cust-1', fromName: null }, 'webhook')).toBe(false);

    expect(await prisma.order.count({ where: { shopId: id, source: 'facebook_cf' } })).toBe(before + 1);
    expect(replied).toHaveBeenCalledTimes(1);
    expect(replied.mock.calls[0]![1]).toBe(comment.id);
    expect(inbox).toHaveBeenCalledTimes(1);
    expect((await prisma.fbHandledComment.findUnique({ where: { commentId: comment.id } }))?.source).toBe('poll');
  });

  it('lets the AI answer other questions, and skips pages whose read fails', async () => {
    await connectTestShop();
    const now = new Date();
    vi.spyOn(fbGraph, 'recentComments').mockResolvedValue([{ id: `${PAGE}_post_q1`, message: 'ມີໄຊ L ບໍ່?', createdTime: now.toISOString(), fromId: 'cust-3', fromName: null }]);
    vi.spyOn(geminiReply, 'generateReply').mockResolvedValue('ມີຄົບທຸກໄຊ');
    const replied = vi.spyOn(fbGraph, 'replyToComment').mockResolvedValue(undefined);
    vi.spyOn(fbGraph, 'sendPrivateReply').mockResolvedValue(undefined);
    expect(await pollPageComments(now)).toBe(1);
    expect(replied).toHaveBeenCalledWith('test-token', `${PAGE}_post_q1`, 'ມີຄົບທຸກໄຊ');

    vi.spyOn(fbGraph, 'recentComments').mockRejectedValue(new Error('token expired'));
    await expect(pollPageComments(now)).resolves.toBe(0);
  });
});
