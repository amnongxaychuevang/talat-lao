import { Request, Response } from 'express';
import { ExpenseService } from '../services/ExpenseService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export class ExpenseController {
    private expenseService = new ExpenseService();

    async getAll(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const expenses = await this.expenseService.getAllExpenses(role);
            res.status(200).json({ success: true, data: expenses });
        } catch (error: any) {
            res.status(403).json({ success: false, message: error.message });
        }
    }

    async create(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const userId = req.user?.userId;
            if (!userId) throw new Error("User ID not found");

            const expense = await this.expenseService.createExpense(req.body, userId, role);
            res.status(201).json({ success: true, data: expense });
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
            const expense = await this.expenseService.approveExpense(id, userId, role);
            res.status(200).json({ success: true, data: expense });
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
            const expense = await this.expenseService.rejectExpense(id, userId, role);
            res.status(200).json({ success: true, data: expense });
        } catch (error: any) {
            res.status(403).json({ success: false, message: error.message });
        }
    }
}
