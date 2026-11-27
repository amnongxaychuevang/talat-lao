import prisma from '../../../infrastructure/database/PrismaClient';
import { activePromoPrice, unitPriceFor } from '../../../domain/pricing';
import { fail } from '../../../domain/errors';

interface HistoryTurn {
  role: 'user' | 'model';
  text: string;
  at: number;
}

const HISTORY_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_TURNS = 8;
const MAX_SESSIONS = 2000;
const sessions = new Map<string, HistoryTurn[]>();
let cachedWorkingModel: { name: string; until: number } | null = null;

function getHistory(key: string): HistoryTurn[] {
  const now = Date.now();
  const list = (sessions.get(key) ?? []).filter((t) => now - t.at < HISTORY_TTL_MS);
  if (!list.length) sessions.delete(key);
  return list;
}

function pushTurn(key: string, role: 'user' | 'model', text: string) {
  if (sessions.size >= MAX_SESSIONS) {
    const firstKey = sessions.keys().next().value;
    if (firstKey) sessions.delete(firstKey);
  }
  const list = getHistory(key);
  list.push({ role, text, at: Date.now() });
  sessions.set(key, list.slice(-MAX_TURNS));
}

export interface GenerateReplyInput {
  shopId: number;
  senderKey: string;
  customerMessage: string;
  channel: 'messenger' | 'comment';
  saveMemory?: boolean;
}

export class GeminiReplyService {
  async generateReply(input: GenerateReplyInput): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw fail('GEMINI_API_KEY is not configured on the server', 503);

    const shop = await prisma.shop.findUnique({
      where: { shopId: input.shopId },
      select: { shopId: true, name: true, slug: true, phone: true, aiPromptNote: true },
    });
    if (!shop) throw fail('Shop not found', 404);

    // Fetch relevant in-stock products (keyword match first, plus top active items)
    const words = input.customerMessage
      .toLowerCase()
      .split(/[\s,?!.]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2)
      .slice(0, 4);

    const [matched, top] = await Promise.all([
      words.length
        ? prisma.product.findMany({
            where: {
              shopId: shop.shopId,
              isActive: true,
              OR: words.flatMap((w) => [
                { name: { contains: w } },
                { nameEn: { contains: w } },
                { brand: { contains: w } },
                { color: { contains: w } },
              ]),
            },
            take: 15,
            orderBy: { stockQty: 'desc' },
          })
        : Promise.resolve([]),
      prisma.product.findMany({
        where: { shopId: shop.shopId, isActive: true },
        take: 15,
        orderBy: [{ stockQty: 'desc' }, { productId: 'desc' }],
      }),
    ]);

    const seen = new Set<number>();
    const catalog = [...matched, ...top].filter((p) => !seen.has(p.productId) && seen.add(p.productId)).slice(0, 22);
    const baseUrl = (process.env.PUBLIC_URL || 'http://localhost:3000').replace(/\/+$/, '');

    const catalogLines = catalog.length
      ? catalog
          .map((p) => {
            const promo = activePromoPrice(p);
            const price = unitPriceFor(Number(p.standardPrice), [], 1, promo, null);
            const variants = [p.color, p.size].filter(Boolean).join('/');
            return `- ${p.name}${variants ? ` (${variants})` : ''}: ${price.toLocaleString()} LAK | Stock: ${p.stockQty > 0 ? p.stockQty : 'Out of stock'} | Link: ${baseUrl}/product/${p.productId}`;
          })
          .join('\n')
      : '(No active products listed yet)';

    const systemInstruction = [
      `You are a friendly, helpful sales assistant for the online shop "${shop.name}" on our marketplace.`,
      `Shop storefront URL: ${baseUrl}/shop/${shop.slug}`,
      shop.phone ? `Shop phone: ${shop.phone}` : '',
      shop.aiPromptNote ? `Shop rules & info:\n${shop.aiPromptNote}` : '',
      `\nAvailable Products:\n${catalogLines}`,
      `\nRules:`,
      `1. Reply naturally and politely in Lao (or English if the customer writes in English).`,
      `2. ONLY state prices, variants, and stock counts from the Available Products list above. Never invent products or prices.`,
      `3. Include the product link or shop storefront URL when recommending products or helping customers order.`,
      `4. ${input.channel === 'comment' ? 'Keep comment replies concise (1-2 sentences) and invite them to check Inbox or click the link.' : 'Keep Messenger replies clear, concise, and helpful.'}`,
      `5. If the customer asks about something NOT provided in the info above (for example: physical storefront/address, branch location, custom orders, etc.), do NOT guess or assume "online only" — politely say you do not have that detail yet and the shop admin will follow up shortly.`,
      `6. Output ONLY the final reply message to the customer. Never include internal thoughts, drafts, or checklists.`,
    ]
      .filter(Boolean)
      .join('\n');

    const history = input.saveMemory !== false ? getHistory(input.senderKey) : [];
    const contents = [
      ...history.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
      { role: 'user', parts: [{ text: input.customerMessage }] },
    ];

    const envModel = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-lite-latest';
    const preferred =
      cachedWorkingModel && cachedWorkingModel.until > Date.now()
        ? cachedWorkingModel.name
        : envModel;

    const payload = JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: { temperature: 0.4 },
    });

    const callModel = async (modelName: string) => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
    };

    const candidateModels = Array.from(
      new Set([
        preferred,
        envModel,
        'gemini-flash-lite-latest',
        'gemini-3.5-flash-lite',
        'gemini-3-flash-preview',
        'gemini-flash-latest',
        'gemini-3.8-flash',
        'gemini-4-hydrogen',
        'gemini-3.7-flash',
        'gemini-3.1-flash-lite',
        'gemma-4-31b-it',
        'gemma-4-26b-a4b-it',
      ]),
    );

    let res: Response | null = null;
    let lastErrBody = '';

    for (const modelName of candidateModels) {
      const attemptRes = await callModel(modelName);
      if (attemptRes.ok) {
        res = attemptRes;
        cachedWorkingModel = { name: modelName, until: Date.now() + 5 * 60_000 };
        break;
      }
      lastErrBody = await attemptRes.text().catch(() => '');
      if (attemptRes.status !== 503 && attemptRes.status !== 429 && attemptRes.status !== 404) {
        res = attemptRes;
        break;
      }
    }

    if (!res || !res.ok) {
      const status = res?.status ?? 502;
      const errBody = lastErrBody || (res ? await res.text().catch(() => '') : '');
      throw fail(`Gemini API error (${status}): ${errBody.slice(0, 200)}`, 502);
    }

    const json = (await res.json()) as any;
    const parts: Array<{ text?: string; thought?: boolean }> = json?.candidates?.[0]?.content?.parts ?? [];
    const reply = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();
    if (!reply) throw fail('Gemini returned an empty reply', 502);

    if (input.saveMemory !== false) {
      pushTurn(input.senderKey, 'user', input.customerMessage);
      pushTurn(input.senderKey, 'model', reply);
    }

    return reply;
  }
}

export default new GeminiReplyService();
