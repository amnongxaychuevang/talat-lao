import { Request, Response } from 'express';
import { PricingService } from '../services/PricingService';

export class PricingController {
    private service = new PricingService();
    async placeholder(req: Request, res: Response) {
        res.json(await this.service.placeholder());
    }
}
