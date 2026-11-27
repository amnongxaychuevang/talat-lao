import paymentSettingRepository from '../../infrastructure/repositories/PaymentSettingRepository';
import { saveShopImage, removePublicFile } from '../../infrastructure/storage/FileStorage';
import { fail } from '../../domain/errors';
import { audit, idParam, requireShopId } from './http';

const view = (s: any) => ({
  bankName: s.bankName, accountName: s.accountName, accountNo: s.accountNo,
  qrImageUrl: s.qrImageUrl, instructions: s.instructions,
  // Public too: the shop's contact number, and how long a customer has to pay before the bill is cancelled.
  shopPhone: s.shopPhone, unpaidCancelHours: s.unpaidCancelHours, updatedAt: s.updatedAt,
});

// Public: customers and guests need to know where to transfer. Shop admins edit their own shop's QR.
class PaymentSettingController {
  async get(req: any, res: any, next: any) {
    try {
      const shopId = req.query.shopId ? idParam(req.query.shopId) : (req.user?.shopId ?? 1);
      const own = req.query.own === '1';
      res.json({ success: true, data: { payment: view(await paymentSettingRepository.get(shopId, !own)) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      // Empty text clears a field.
      const data = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, typeof v === 'string' && !v.trim() ? null : v]));
      const payment = await paymentSettingRepository.save(data, shopId);
      audit(req, 'update', 'payment_setting', shopId, data);
      res.json({ success: true, data: { payment: view(payment) } });
    } catch (error) {
      next(error);
    }
  }

  async uploadQr(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      if (!req.file) throw fail('Please choose an image');
      const shopId = requireShopId(req);
      const before = await paymentSettingRepository.get(shopId, false);
      saved = await saveShopImage(req.file.buffer, req.file.mimetype, shopId, 'payment');
      const payment = await paymentSettingRepository.save({ qrImageUrl: saved }, shopId);
      await removePublicFile(before.qrImageUrl);
      audit(req, 'update', 'payment_setting', shopId, { qrImageUrl: saved });
      res.json({ success: true, data: { payment: view(payment) } });
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  async removeQr(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const before = await paymentSettingRepository.get(shopId, false);
      const payment = await paymentSettingRepository.save({ qrImageUrl: null }, shopId);
      await removePublicFile(before.qrImageUrl);
      audit(req, 'update', 'payment_setting', shopId, { qrImageUrl: null });
      res.json({ success: true, data: { payment: view(payment) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new PaymentSettingController();
