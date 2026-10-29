import { Request, Response } from 'express';
import { LogService } from '../services/LogService';

export class LogController {
    private logService = new LogService();

    async getActivityLogs(req: Request, res: Response) {
        try {
            const logs = await this.logService.getActivityLogs();
            res.status(200).json({ success: true, data: logs });
        } catch (error: any) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getExpenseLogs(req: Request, res: Response) {
        try {
            const logs = await this.logService.getExpenseLogs();
            res.status(200).json({ success: true, data: logs });
        } catch (error: any) {
            res.status(500).json({ success: false, message: error.message });
        }
    }
}
