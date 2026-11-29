import prisma from '../../../infrastructure/database/PrismaClient';
import { fail, forbidden, notFound } from '../../../domain/errors';
import { audit, idParam, pageParams } from '../../../interfaces/controllers/http';
import { privatePath, removePrivateImage, savePrivateImage } from '../../../infrastructure/storage/FileStorage';

// Shop identity check (KYC): the shop owner sends a photo of their ID card or passport (both sides,
// optionally a selfie holding it); the platform admin compares and approves before a new shop opens.
// The pictures are private: only the shop's owner and the platform admin can open them.

const IMAGE_FIELDS = { front: 'frontImage', back: 'backImage', selfie: 'selfieImage' } as const;
type ImageKey = keyof typeof IMAGE_FIELDS;

const view = (k: any) => k && ({
  kycId: k.kycId,
  shopId: k.shopId,
  shopName: k.shop?.name ?? null,
  shopSlug: k.shop?.slug ?? null,
  shopActive: k.shop?.isActive ?? null,
  docType: k.docType,
  docNumber: k.docNumber,
  fullName: k.fullName,
  hasBack: !!k.backImage,
  hasSelfie: !!k.selfieImage,
  status: k.status,
  rejectReason: k.rejectReason,
  submittedAt: k.submittedAt,
  reviewedAt: k.reviewedAt,
});

/** The owner of this shop (also while the shop still waits for approval), or the platform admin. */
async function requireOwnerOrPlatform(req: any, shopId: number) {
  const shop = await prisma.shop.findFirst({ where: { shopId, deletedAt: null }, select: { shopId: true } });
  if (!shop) throw notFound('Shop not found');
  if (req.user.role === 'admin') return;
  const owner = await prisma.shopMember.count({ where: { shopId, userId: req.user.userId, role: 'owner', isActive: true } });
  if (!owner) throw forbidden('Only the shop owner can do this');
}

/** Whether a shop has passed the identity check (the platform admin needs it to open a new shop). */
export async function kycApproved(shopId: number) {
  return (await prisma.shopKyc.count({ where: { shopId, status: 'approved' } })) > 0;
}

class KycController {
  async get(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      await requireOwnerOrPlatform(req, shopId);
      const kyc = await prisma.shopKyc.findUnique({ where: { shopId }, include: { shop: { select: { name: true, slug: true, isActive: true } } } });
      res.json({ success: true, data: { kyc: view(kyc) } });
    } catch (error) {
      next(error);
    }
  }

  /** Sent again after a refusal; an approved check is final (the platform admin can reopen it by refusing). */
  async submit(req: any, res: any, next: any) {
    const saved: string[] = [];
    try {
      const shopId = idParam(req.params.id);
      await requireOwnerOrPlatform(req, shopId);
      const before = await prisma.shopKyc.findUnique({ where: { shopId } });
      if (before?.status === 'approved') throw fail('The identity check is already approved', 409);
      const store = async (key: ImageKey) => {
        const file = req.files?.[key]?.[0];
        if (!file) return null;
        const name = await savePrivateImage('kyc', file.buffer, file.mimetype);
        saved.push(name);
        return name;
      };
      const [frontImage, backImage, selfieImage] = [await store('front'), await store('back'), await store('selfie')];
      if (req.body.docType === 'id_card' && !backImage) throw fail('Please add the back of the ID card');
      const data = {
        docType: req.body.docType, docNumber: req.body.docNumber, fullName: req.body.fullName,
        frontImage: frontImage!, backImage, selfieImage,
        status: 'pending' as const, rejectReason: null, submittedBy: req.user.userId, submittedAt: new Date(), reviewedBy: null, reviewedAt: null,
      };
      const kyc = await prisma.shopKyc.upsert({
        where: { shopId }, update: data, create: { shopId, ...data },
        include: { shop: { select: { name: true, slug: true, isActive: true } } },
      });
      // The earlier pictures are replaced, not kept.
      if (before) for (const old of [before.frontImage, before.backImage, before.selfieImage]) await removePrivateImage('kyc', old);
      audit(req, 'create', 'shop_kyc', shopId, { docType: data.docType });
      res.status(201).json({ success: true, data: { kyc: view(kyc) } });
    } catch (error) {
      for (const name of saved) await removePrivateImage('kyc', name);
      next(error);
    }
  }

  async image(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      await requireOwnerOrPlatform(req, shopId);
      const key = String(req.params.which) as ImageKey;
      if (!(key in IMAGE_FIELDS)) throw notFound('Picture not found');
      const kyc = await prisma.shopKyc.findUnique({ where: { shopId } });
      const name = kyc?.[IMAGE_FIELDS[key]];
      if (!name) throw notFound('Picture not found');
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(privatePath('kyc', name), (err: any) => err && next(notFound('Picture not found')));
    } catch (error) {
      next(error);
    }
  }

  // ─── Platform admin ──────────────────────────────────────
  async list(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query, 20);
      const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : undefined;
      const where: any = { ...(status ? { status } : {}) };
      if (search) where.OR = [{ fullName: { contains: search } }, { docNumber: { contains: search } }, { shop: { name: { contains: search } } }];
      const [rows, total, pending] = await Promise.all([
        prisma.shopKyc.findMany({ where, orderBy: { submittedAt: 'desc' }, skip: (page - 1) * limit, take: limit, include: { shop: { select: { name: true, slug: true, isActive: true } } } }),
        prisma.shopKyc.count({ where }),
        prisma.shopKyc.count({ where: { status: 'pending' } }),
      ]);
      res.json({ success: true, data: { items: rows.map(view), total, page, limit, pending } });
    } catch (error) {
      next(error);
    }
  }

  private async decide(req: any, res: any, next: any, status: 'approved' | 'rejected') {
    try {
      const shopId = idParam(req.params.id);
      const reason = status === 'rejected' ? String(req.body?.reason ?? '').trim() : null;
      if (status === 'rejected' && !reason) throw fail('Please give a reason');
      const done = await prisma.shopKyc.updateMany({
        // Approve only what is waiting; refusing also works on an approved check (to ask for a new one).
        where: { shopId, status: status === 'approved' ? 'pending' : { in: ['pending', 'approved'] } },
        data: { status, rejectReason: reason, reviewedBy: req.user.userId, reviewedAt: new Date() },
      });
      if (!done.count) throw fail('Nothing waiting to be checked for this shop', 409);
      audit(req, status === 'approved' ? 'approve' : 'reject', 'shop_kyc', shopId, reason ? { reason } : undefined);
      const kyc = await prisma.shopKyc.findUnique({ where: { shopId }, include: { shop: { select: { name: true, slug: true, isActive: true } } } });
      res.json({ success: true, data: { kyc: view(kyc) } });
    } catch (error) {
      next(error);
    }
  }

  approve = (req: any, res: any, next: any) => this.decide(req, res, next, 'approved');
  reject = (req: any, res: any, next: any) => this.decide(req, res, next, 'rejected');
}

export default new KycController();
