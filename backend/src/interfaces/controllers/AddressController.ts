import addressRepository from '../../infrastructure/repositories/AddressRepository';

class AddressController {
  async provinces(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { provinces: await addressRepository.provinces() } });
    } catch (error) {
      next(error);
    }
  }
}

export default new AddressController();
