import bannerRepository from '../../infrastructure/repositories/BannerRepository';
import { saveBannerImage, removePublicFile } from '../../infrastructure/storage/FileStorage';
import { isShowing } from '../../domain/banners';
import { fail, notFound } from '../../domain/errors';
import { audit, idParam } from './http';

const view = (b: any) => ({
  bannerId: b.bannerId, imageUrl: b.imageUrl, title: b.title, titleEn: b.titleEn, linkUrl: b.linkUrl,
  sortOrder: b.sortOrder, isActive: b.isActive, startsAt: b.startsAt, endsAt: b.endsAt,
});

// Banner fields arrive as form fields with the picture (multipart) or as JSON.
const fields = (body: any) => {
  const out: any = {};
  for (const k of ['title', 'titleEn', 'linkUrl']) if (body[k] !== undefined) out[k] = String(body[k]).trim() || null;
  if (body.sortOrder !== undefined) out.sortOrder = Number(body.sortOrder) || 0;
  if (body.isActive !== undefined) out.isActive = body.isActive === true || body.isActive === 'true';
  for (const k of ['startsAt', 'endsAt']) if (body[k] !== undefined) out[k] = body[k] ? new Date(body[k]) : null;
  if (out.startsAt && out.endsAt && out.endsAt <= out.startsAt) throw fail('The end must be after the start');
  return out;
};

class BannerController {
  /** Public: the banners showing now, in order. */
  async showing(req: any, res: any, next: any) {
    try {
      const now = new Date();
      res.set('Cache-Control', 'public, max-age=60');
      res.json({ success: true, data: { banners: (await bannerRepository.list()).filter((b) => isShowing(b, now)).map(view) } });
    } catch (error) {
      next(error);
    }
  }

  /** Admin: every banner. */
  async list(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { banners: (await bannerRepository.list()).map(view) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      if (!req.file) throw fail('Please choose a picture');
      const data = fields(req.body);
      saved = await saveBannerImage(req.file.buffer);
      const banner = await bannerRepository.create(saved, data);
      audit(req, 'create', 'banner', banner.bannerId, data);
      res.status(201).json({ success: true, data: { banner: view(banner) } });
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  /** Change the words, link, order, dates; a new picture replaces the old one. */
  async update(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      const bannerId = idParam(req.params.id);
      const before = await bannerRepository.find(bannerId);
      if (!before) throw notFound('Banner not found');
      const data = fields(req.body);
      if (req.file) saved = await saveBannerImage(req.file.buffer);
      const banner = await bannerRepository.update(bannerId, { ...data, ...(saved ? { imageUrl: saved } : {}) });
      if (saved) await removePublicFile(before.imageUrl);
      audit(req, 'update', 'banner', bannerId, { ...data, ...(saved ? { imageUrl: saved } : {}) });
      res.json({ success: true, data: { banner: view(banner) } });
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      const bannerId = idParam(req.params.id);
      const before = await bannerRepository.find(bannerId);
      if (!before) throw notFound('Banner not found');
      await bannerRepository.remove(bannerId);
      await removePublicFile(before.imageUrl);
      audit(req, 'delete', 'banner', bannerId, null);
      res.json({ success: true, data: null });
    } catch (error) {
      next(error);
    }
  }
}

export default new BannerController();
