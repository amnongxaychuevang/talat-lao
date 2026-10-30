import paymentSettingRepository from '../../infrastructure/repositories/PaymentSettingRepository';
import { saveShopImage, removePublicFile } from '../../infrastructure/storage/FileStorage';
import { fail } from '../../domain/errors';
import { audit } from './http';

const view = (s: any) => ({
  bankName: s.bankName, accountName: s.accountName, accountNo: s.accountNo,
  promptPayId: s.promptPayId, qrImageUrl: s.qrImageUrl, instructions: s.instructions,
  // Public too: the shop's contact number, and how long a customer has to pay before the bill is cancelled.
  shopPhone: s.shopPhone, unpaidCancelHours: s.unpaidCancelHours, updatedAt: s.updatedAt,
});

// Public: customers and guests need to know where to transfer. Admin edits it.
class PaymentSettingController {
  async get(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { payment: view(await paymentSettingRepository.get()) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      // Empty text clears a field.
      const data = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, typeof v === 'string' && !v.trim() ? null : v]));
      const payment = await paymentSettingRepository.save(data);
      audit(req, 'update', 'payment_setting', 1, data);
      res.json({ success: true, data: { payment: view(payment) } });
    } catch (error) {
      next(error);
    }
  }

  async uploadQr(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      if (!req.file) throw fail('Please choose an image');
      const before = await paymentSettingRepository.get();
      saved = await saveShopImage(req.file.buffer, req.file.mimetype);
      const payment = await paymentSettingRepository.save({ qrImageUrl: saved });
      await removePublicFile(before.qrImageUrl);
      audit(req, 'update', 'payment_setting', 1, { qrImageUrl: saved });
      res.json({ success: true, data: { payment: view(payment) } });
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  async removeQr(req: any, res: any, next: any) {
    try {
      const before = await paymentSettingRepository.get();
      const payment = await paymentSettingRepository.save({ qrImageUrl: null });
      await removePublicFile(before.qrImageUrl);
      audit(req, 'update', 'payment_setting', 1, { qrImageUrl: null });
      res.json({ success: true, data: { payment: view(payment) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new PaymentSettingController();
