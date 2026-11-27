import customerAddressRepository from '../../infrastructure/repositories/CustomerAddressRepository';
import { MAX_SAVED_ADDRESSES } from '../../domain/address';
import { fail, notFound } from '../../domain/errors';
import { idParam } from './http';

const view = (a: any) => ({
  addressId: a.addressId, label: a.label, recipientName: a.recipientName, phone: a.phone,
  detail: a.detail ?? '', village: a.village ?? '', district: a.district, province: a.province,
});

// A customer's own extra addresses (no audit entry: their own data, like the profile).
class CustomerAddressController {
  async list(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { addresses: (await customerAddressRepository.list(req.user.userId)).map(view) } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      if ((await customerAddressRepository.count(req.user.userId)) >= MAX_SAVED_ADDRESSES) {
        throw fail(`You can keep up to ${MAX_SAVED_ADDRESSES} addresses; delete one first`, 409);
      }
      const address = await customerAddressRepository.create(req.user.userId, req.body);
      res.status(201).json({ success: true, data: { address: view(address) } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const address = await customerAddressRepository.update(req.user.userId, idParam(req.params.id), req.body);
      if (!address) throw notFound('Address not found');
      res.json({ success: true, data: { address: view(address) } });
    } catch (error) {
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      if (!(await customerAddressRepository.remove(req.user.userId, idParam(req.params.id)))) throw notFound('Address not found');
      res.json({ success: true, data: null });
    } catch (error) {
      next(error);
    }
  }
}

export default new CustomerAddressController();
