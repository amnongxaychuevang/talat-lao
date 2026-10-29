import { Request, Response } from 'express';
import { OrderService } from '../services/OrderService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export class OrderController {
    private orderService = new OrderService();

    async create(req: AuthenticatedRequest, res: Response) {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                return res.status(401).json({ success: false, message: "Unauthorized" });
            }
            const order = await this.orderService.createOrder(userId, req.body);
            res.status(201).json({ success: true, data: order });
        } catch (error: any) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async createPOS(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const order = await this.orderService.createPOSOrder(role, req.body);
            res.status(201).json({ success: true, data: order });
        } catch (error: any) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async getMyOrders(req: AuthenticatedRequest, res: Response) {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                return res.status(401).json({ success: false, message: "Unauthorized" });
            }
            const orders = await this.orderService.getMyOrders(userId);
            res.status(200).json({ success: true, data: orders });
        } catch (error: any) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getAllOrders(req: AuthenticatedRequest, res: Response) {
        try {
            if (!req.user) {
                return res.status(401).json({ success: false, message: 'Unauthorized' });
            }
            const role = req.user.role;
            const orders = await this.orderService.getAllOrders(role);
            res.status(200).json({ success: true, data: orders });
        } catch (error: any) {
            const status = error.message.includes('Unauthorized') ? 403 : 500;
            res.status(status).json({ success: false, message: error.message });
        }
    }

    async getOrderById(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const userId = req.user?.userId;
            const orderId = parseInt(String(req.params.id));

            if (!userId) {
                return res.status(401).json({ success: false, message: "Unauthorized" });
            }

            const order = await this.orderService.getOrderById(orderId, role, userId);
            res.status(200).json({ success: true, data: order });
        } catch (error: any) {
            res.status(404).json({ success: false, message: error.message });
        }
    }

    async updateOrderStatus(req: AuthenticatedRequest, res: Response) {
        try {
            const orderId = parseInt(String(req.params.id));
            const { status, trackingNo } = req.body;
            
            const order = await this.orderService.updateOrderStatus(orderId, status, trackingNo);
            res.status(200).json({ success: true, data: order });
        } catch (error: any) {
            res.status(400).json({ success: false, message: error.message });
        }
    }
}
