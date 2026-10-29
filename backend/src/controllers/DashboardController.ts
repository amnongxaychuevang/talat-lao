import { Request, Response } from 'express';
import { DashboardService } from '../services/DashboardService';

export class DashboardController {
    private dashboardService = new DashboardService();

    async getStats(req: Request, res: Response) {
        try {
            const stats = await this.dashboardService.getStats();
            res.status(200).json({ success: true, data: stats });
        } catch (error: any) {
            res.status(500).json({ success: false, message: error.message });
        }
    }
}
