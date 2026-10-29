import addressRepository from '../../infrastructure/repositories/AddressRepository';
import { idParam } from './http';

class AddressController {
  async provinces(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { provinces: await addressRepository.provinces() } });
    } catch (error) {
      next(error);
    }
  }

  async districts(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { districts: await addressRepository.districts(idParam(req.params.id)) } });
    } catch (error) {
      next(error);
    }
  }

  async subDistricts(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { subDistricts: await addressRepository.subDistricts(idParam(req.params.id)) } });
    } catch (error) {
      next(error);
    }
  }
}

export default new AddressController();
