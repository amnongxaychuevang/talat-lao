import { Request, Response } from 'express';
import { StockImportService } from '../services/StockImportService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export class StockImportController {
    private importService = new StockImportService();

    async getAll(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const imports = await this.importService.getAllImports(role);
            res.status(200).json({ success: true, data: imports });
        } catch (error: any) {
            res.status(403).json({ success: false, message: error.message });
        }
    }

    async create(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const userId = req.user?.userId;
            if (!userId) throw new Error("User ID not found");

            const result = await this.importService.createImport(req.body, userId, role);
            res.status(201).json({ success: true, data: result });
        } catch (error: any) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async approve(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const userId = req.user?.userId;
            if (!userId) throw new Error("User ID not found");

            const id = parseInt(req.params.id as string);
            const result = await this.importService.approveImport(id, userId, role);
            res.status(200).json({ success: true, data: result });
        } catch (error: any) {
            res.status(403).json({ success: false, message: error.message });
        }
    }

    async reject(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const userId = req.user?.userId;
            if (!userId) throw new Error("User ID not found");

            const id = parseInt(req.params.id as string);
            const result = await this.importService.rejectImport(id, userId, role);
            res.status(200).json({ success: true, data: result });
        } catch (error: any) {
            res.status(403).json({ success: false, message: error.message });
        }
    }
}
