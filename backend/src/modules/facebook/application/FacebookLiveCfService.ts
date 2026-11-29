import prisma from '../../../infrastructure/database/PrismaClient';
import orderRepository from '../../../infrastructure/repositories/OrderRepository';
import { orderChanged } from '../../../infrastructure/realtime/orderNotifier';
import { activePromoPrice, unitPriceFor } from '../../../domain/pricing';
import { billTotals } from '../../../domain/orderRules';
import { shopTakesOrders } from '../../../domain/shopPlans';

export interface ParsedCfCommand {
  code: string;
  qty: number;
  phone: string | null;
}

export interface CfHandleInput {
  shopId: number;
  message: string;
  senderId: string;
  senderName?: string | null;
  channel: 'messenger' | 'comment';
}

export interface CfHandleResult {
  matched: boolean;
  orderNo?: string;
  orderId?: number;
  commentReply?: string;
  inboxReply?: string;
}

/**
 * Extracts a Lao phone number (e.g. 020xxxxxxxx, 030xxxxxxx, 20xxxxxxxx, +85620xxxxxxxx)
 * from a comment/chat string if the customer included one.
 */
export function extractLaoPhone(text: string): { phone: string | null; cleanedText: string } {
  const phoneRegex = /(?:\+?856\s*|0)?(20[\s-]?\d{4}[\s-]?\d{4}|30[\s-]?\d{3}[\s-]?\d{4})\b/;
  const match = text.match(phoneRegex);
  if (!match) return { phone: null, cleanedText: text };
  const digits = match[1].replace(/\D/g, '');
  const normalized = `0${digits}`;
  const cleanedText = text.replace(match[0], ' ').replace(/\s+/g, ' ').trim();
  return { phone: normalized, cleanedText };
}

/**
 * Parses a Facebook Live / Comment CF message such as:
 * - "CF A1"
 * - "cf A1 x2"
 * - "CF A1 * 3 02055556666"
 * - "CF SKU-001 2 02099998888"
 * - "ສັ່ງ A1 x2"
 */
export function parseCfCommand(rawMessage: string): ParsedCfCommand | null {
  const trimmed = String(rawMessage || '').trim();
  if (!trimmed || trimmed.length > 160) return null;

  const { phone, cleanedText } = extractLaoPhone(trimmed);

  // Must start with CF, ຈອງ, ຫຼື ສັ່ງ followed by SKU/code and optional quantity
  const cfMatch = cleanedText.match(
    /^(?:cf|ຈອງ|ສັ່ງ)\s*[:#-]?\s*([A-Za-z0-9][A-Za-z0-9_-]{0,39})(?:\s*(?:[xX*×]|ຈຳນວນ)?\s*(\d{1,3})\s*(?:ອັນ|ໂຕ|ຜືນ|ຊິ້ນ|ກ່ອງ)?)?$/i,
  );
  if (!cfMatch) return null;

  const code = cfMatch[1].trim().toUpperCase();
  const rawQty = cfMatch[2] ? parseInt(cfMatch[2], 10) : 1;
  const qty = Number.isInteger(rawQty) && rawQty >= 1 && rawQty <= 99 ? rawQty : 1;

  return { code, qty, phone };
}

/**
 * Generates a deterministic numeric guest verification phone token when a Facebook user
 * comments "CF A1" without typing their phone number, so `/track?orderNo=...&phone=...` works immediately.
 */
function fallbackPhoneToken(senderId: string): string {
  const digits = senderId.replace(/\D/g, '');
  if (digits.length >= 6) return digits.slice(-8);
  let hash = 0;
  for (let i = 0; i < senderId.length; i++) {
    hash = (hash * 31 + senderId.charCodeAt(i)) >>> 0;
  }
  return String(10000000 + (hash % 90000000));
}

export class FacebookLiveCfService {
  /**
   * Checks if the incoming Facebook comment or Messenger text is a CF command for a product
   * in the shop. If it matches, atomically reserves stock, creates the order, notifies live POS/Admin,
   * and returns the ready-to-send comment & Messenger replies with the 1-click payment link.
   */
  async tryHandleCf(input: CfHandleInput): Promise<CfHandleResult> {
    const parsed = parseCfCommand(input.message);
    if (!parsed) return { matched: false };

    const shop = await prisma.shop.findUnique({
      where: { shopId: input.shopId },
      select: { shopId: true, name: true, slug: true, isActive: true, deletedAt: true, planEndsAt: true },
    });
    if (!shop) return { matched: false };
    // A shop outside its trial or package takes no orders, from the shop front or from Facebook.
    if (!shopTakesOrders({ isActive: shop.isActive, deleted: !!shop.deletedAt, planEndsAt: shop.planEndsAt })) {
      const closed = `🙏 ຂໍອະໄພ ຮ້ານ ${shop.name} ປິດຮັບອໍເດີຊົ່ວຄາວ.`;
      return { matched: true, commentReply: closed, inboxReply: closed };
    }

    // During a Live, the Live's own codes (A1, A2…) and Live prices come first.
    const live = await prisma.liveSession.findFirst({
      where: { shopId: shop.shopId, status: 'live' },
      orderBy: { startsAt: 'desc' },
      include: { items: { where: { code: parsed.code }, include: { product: true } } },
    });
    const liveItem = live?.items[0]?.product.isActive ? live.items[0] : null;

    // Otherwise match a product in this shop by SKU or Barcode (case-insensitive via exact or uppercase/lowercase match)
    const candidates = liveItem ? [] : await prisma.product.findMany({
      where: {
        shopId: shop.shopId,
        isActive: true,
        OR: [
          { sku: parsed.code },
          { sku: parsed.code.toLowerCase() },
          { barcode: parsed.code },
        ],
      },
      orderBy: { productId: 'asc' },
      take: 5,
    });

    const product = liveItem?.product ||
      candidates.find((p) => p.sku.toUpperCase() === parsed.code) ||
      candidates.find((p) => p.barcode?.toUpperCase() === parsed.code) ||
      candidates[0];

    if (!product) {
      // Customer explicitly typed CF <CODE>, tell them the code wasn't found
      const baseUrl = (process.env.PUBLIC_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const notFoundMsg = `🙏 ບໍ່ພົບລະຫັດສິນຄ້າ "${parsed.code}" ໃນຮ້ານ ${shop.name}. ກະລຸນາກວດລະຫັດອີກຄັ້ງ ຫຼື ເລືອກເບິ່ງສິນຄ້າໄດ້ທີ່: ${baseUrl}/shop/${shop.slug}`;
      return {
        matched: true,
        commentReply: notFoundMsg,
        inboxReply: notFoundMsg,
      };
    }

    const baseUrl = (process.env.PUBLIC_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const variantLabel = [product.color, product.size].filter(Boolean).join('/');
    const displayName = `${product.name}${variantLabel ? ` (${variantLabel})` : ''}`;

    if (product.stockQty < parsed.qty) {
      const outMsg =
        product.stockQty <= 0
          ? `🙏 ຂໍອະໄພ ສິນຄ້າ ${displayName} (${product.sku}) ໝົດສະຕັອກແລ້ວເດີ້. ເບິ່ງລາຍການອື່ນໄດ້ທີ່: ${baseUrl}/shop/${shop.slug}`
          : `🙏 ຂໍອະໄພ ສິນຄ້າ ${displayName} (${product.sku}) ເຫຼືອພຽງ ${product.stockQty} ຊິ້ນ (ທ່ານສັ່ງ ${parsed.qty} ຊິ້ນ). ກະລຸນາພິມ CF ${product.sku} x${product.stockQty}`;
      return {
        matched: true,
        commentReply: outMsg,
        inboxReply: outMsg,
      };
    }

    const contactPhone = parsed.phone || fallbackPhoneToken(input.senderId);
    const recipientName = (input.senderName || '').trim() || `ລູກຄ້າ Facebook CF (${contactPhone})`;

    // Create Order and deduct stock atomically
    const order = await orderRepository.transaction(async (tx) => {
      const orderNo = orderRepository.generateOrderNo();
      const promo = activePromoPrice(product);
      // The Live price when set (only while that Live is on), else the usual price or promotion.
      const unitPrice = liveItem?.livePrice != null
        ? Number(liveItem.livePrice)
        : unitPriceFor(Number(product.standardPrice), [], parsed.qty, promo, null);
      const costPrice = Number(product.costPrice) || 0;

      await orderRepository.moveStock(new Map([[product.productId, parsed.qty]]), tx, {
        reason: 'sale',
        docNo: orderNo,
        userId: null,
      });

      const lines = [
        {
          productId: product.productId,
          qty: parsed.qty,
          unitPrice,
          costPrice,
          status: 'normal' as const,
        },
      ];
      const totals = billTotals(lines, 0, 0);

      return orderRepository.create(
        {
          orderNo,
          shopId: shop.shopId,
          customerId: null,
          channel: 'online',
          recipientName,
          contactPhone,
          shippingAddress: 'ສັ່ງຜ່ານ Facebook Live / CF (ລໍຖ້າແຈ້ງບ່ອນຈັດສົ່ງ)',
          courier: 'pickup',
          paymentMethod: 'transfer',
          note: `Facebook CF (${input.channel}): "${input.message.trim()}"`,
          // For the dashboard: CF bills, and which Live they came from.
          source: 'facebook_cf',
          liveId: live?.liveId ?? null,
          ...totals,
        },
        lines,
        tx,
      );
    });

    // Notify live POS & Admin Orders dashboard in real time
    orderChanged(null, order as any);

    const trackUrl = `${baseUrl}/track?orderNo=${encodeURIComponent(order.orderNo)}&phone=${encodeURIComponent(contactPhone)}`;
    const totalFormatted = Number(order.totalAmount).toLocaleString();

    const commentReply = `🎉 ຮັບອໍເດີ CF ແລ້ວເດີ້! ບິນ #${order.orderNo} (${displayName} x${parsed.qty}) ກະລຸນາກວດເບິ່ງລິ້ງຊຳລະເງິນໃນ Inbox ໄດ້ເລີຍ 🙏`;
    const inboxReply = [
      `🎉 ຢືນຢັນການສັ່ງຊື້ (CF) ຈາກຮ້ານ ${shop.name} ສຳເລັດ!`,
      `🧾 ເລກບິນ: #${order.orderNo}`,
      `📦 ສິນຄ້າ: ${displayName} (${product.sku}) x${parsed.qty}`,
      `💰 ຍອດຊຳລະ: ${totalFormatted} LAK`,
      ``,
      `👉 ກົດລິ້ງນີ້ເພື່ອເບິ່ງ QR ໂອນເງິນ ແລະ ອັບໂຫຼດສະລິບຢືນຢັນ:`,
      trackUrl,
    ].join('\n');

    return {
      matched: true,
      orderNo: order.orderNo,
      orderId: order.orderId,
      commentReply,
      inboxReply,
    };
  }
}

export default new FacebookLiveCfService();
