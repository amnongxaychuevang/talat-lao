import { Request, Response } from 'express';
import { StockService } from '../services/StockService';

export class StockController {
    private service = new StockService();
    async placeholder(req: Request, res: Response) {
        res.json(await this.service.placeholder());
    }
}
