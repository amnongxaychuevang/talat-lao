import infoPageRepository from '../../infrastructure/repositories/InfoPageRepository';
import { INFO_PAGES, isInfoPage, publishedInOrder } from '../../domain/infoPages';
import { notFound } from '../../domain/errors';
import { audit } from './http';
import { ROLES } from '../../domain/roles';

const view = (p: any) => ({
  slug: p.slug, title: p.title, titleEn: p.titleEn, body: p.body, bodyEn: p.bodyEn,
  isPublished: p.isPublished, updatedAt: p.updatedAt,
});

class InfoPageController {
  /** Public: the published pages' titles (footer). Admin with ?all=1: every page, written or not. */
  async list(req: any, res: any, next: any) {
    try {
      const rows = await infoPageRepository.list();
      if (req.user?.role === ROLES.admin && req.query.all === '1') {
        const pages = INFO_PAGES.map((slug) => {
          const row = rows.find((r) => r.slug === slug);
          return row ? view(row) : { slug, title: '', titleEn: null, body: '', bodyEn: null, isPublished: false, updatedAt: null };
        });
        return res.json({ success: true, data: { pages } });
      }
      const pages = publishedInOrder(rows).map((p) => ({ slug: p.slug, title: p.title, titleEn: p.titleEn }));
      res.json({ success: true, data: { pages } });
    } catch (error) {
      next(error);
    }
  }

  /** Public: one published page (the admin can preview a draft). */
  async get(req: any, res: any, next: any) {
    try {
      const slug = String(req.params.slug);
      const page = isInfoPage(slug) ? await infoPageRepository.find(slug) : null;
      if (!page || (!page.isPublished && req.user?.role !== ROLES.admin)) throw notFound('Page not found');
      res.json({ success: true, data: { page: view(page) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const slug = String(req.params.slug);
      if (!isInfoPage(slug)) throw notFound('Page not found');
      const empty = (v?: string | null) => (v && v.trim() ? v : null);
      const page = await infoPageRepository.save(slug, {
        title: req.body.title, titleEn: empty(req.body.titleEn), body: req.body.body, bodyEn: empty(req.body.bodyEn),
        isPublished: !!req.body.isPublished,
      }, req.user.userId);
      audit(req, 'update', 'info_page', null, { slug, isPublished: page.isPublished });
      res.json({ success: true, data: { page: view(page) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new InfoPageController();
