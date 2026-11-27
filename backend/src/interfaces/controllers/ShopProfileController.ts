import shopProfileRepository from '../../infrastructure/repositories/ShopProfileRepository';
import paymentSettingRepository from '../../infrastructure/repositories/PaymentSettingRepository';
import { saveShopImage, removePublicFile } from '../../infrastructure/storage/FileStorage';
import { fail } from '../../domain/errors';
import { audit } from './http';
import { isEmailEnabled, sendEmail } from '../../infrastructure/email/EmailSender';
import readinessRepository from '../../infrastructure/repositories/ReadinessRepository';
import { shopReadiness } from '../../domain/readiness';

// Public: every page shows the shop's name, logo and contact. The WhatsApp number lives with the
// payment settings (it is also the "forgot password" contact) and is shown here too.
const view = (s: any, shopPhone: string | null) => ({
  name: s.name, nameEn: s.nameEn, tagline: s.tagline, taglineEn: s.taglineEn, logoUrl: s.logoUrl,
  email: s.email, address: s.address, addressEn: s.addressEn,
  openingHours: s.openingHours, openingHoursEn: s.openingHoursEn, facebookUrl: s.facebookUrl,
  ga4Id: s.ga4Id ?? null, metaPixelId: s.metaPixelId ?? null,
  shopPhone, updatedAt: s.updatedAt,
  // Whether order e-mails go out (SMTP set on the server).
  emailEnabled: isEmailEnabled(),
});

const respond = async (res: any, profile: any) => {
  const payment = await paymentSettingRepository.get();
  res.json({ success: true, data: { shop: view(profile, payment.shopPhone) } });
};

class ShopProfileController {
  async get(req: any, res: any, next: any) {
    try {
      await respond(res, await shopProfileRepository.get());
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      // Empty text clears a field.
      const data = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, typeof v === 'string' && !v.trim() ? null : v]));
      const profile = await shopProfileRepository.save(data);
      audit(req, 'update', 'shop_profile', 1, data);
      await respond(res, profile);
    } catch (error) {
      next(error);
    }
  }

  /** Admin: what is still missing before the shop opens (required first). */
  async readiness(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { checks: shopReadiness(await readinessRepository.facts()) } });
    } catch (error) {
      next(error);
    }
  }

  /** Admin: send a test e-mail to check the SMTP settings. */
  async testEmail(req: any, res: any, next: any) {
    try {
      if (!isEmailEnabled()) throw fail('E-mail is not set up on the server (SMTP_HOST, MAIL_FROM)');
      const profile = await shopProfileRepository.get();
      const name = profile.name || 'ຂາຍດີ';
      await sendEmail(req.body.to, {
        subject: `${name}: test e-mail`,
        text: 'E-mail from the shop works. / ອີເມວຈາກຮ້ານໃຊ້ງານໄດ້.',
        html: '<p>E-mail from the shop works.</p><p>ອີເມວຈາກຮ້ານໃຊ້ງານໄດ້.</p>',
      }, name);
      audit(req, 'update', 'shop_profile', 1, { testEmailTo: req.body.to });
      res.json({ success: true, data: { sent: true } });
    } catch (error) {
      next(error.code === 'EAUTH' || error.code === 'ECONNECTION' || error.code === 'ESOCKET' ? fail(`E-mail server refused: ${error.message}`, 502) : error);
    }
  }

  async uploadLogo(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      if (!req.file) throw fail('Please choose an image');
      const before = await shopProfileRepository.get();
      saved = await saveShopImage(req.file.buffer, req.file.mimetype, 1, 'branding');
      const profile = await shopProfileRepository.save({ logoUrl: saved });
      await removePublicFile(before.logoUrl);
      audit(req, 'update', 'shop_profile', 1, { logoUrl: saved });
      await respond(res, profile);
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  async removeLogo(req: any, res: any, next: any) {
    try {
      const before = await shopProfileRepository.get();
      const profile = await shopProfileRepository.save({ logoUrl: null });
      await removePublicFile(before.logoUrl);
      audit(req, 'update', 'shop_profile', 1, { logoUrl: null });
      await respond(res, profile);
    } catch (error) {
      next(error);
    }
  }
}

export default new ShopProfileController();
