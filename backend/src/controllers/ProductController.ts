import { Request, Response } from 'express';
import { ProductService } from '../services/ProductService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export class ProductController {
    private productService = new ProductService();

    async getAll(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const products = await this.productService.getAll(role);
            res.status(200).json({ success: true, data: products });
        } catch (error: any) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async create(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const product = await this.productService.create(req.body, role);
            res.status(201).json({ success: true, data: product });
        } catch (error: any) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async update(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const id = parseInt(req.params.id as string);
            const product = await this.productService.updateProduct(id, req.body, role);
            res.status(200).json({ success: true, data: product });
        } catch (error: any) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async delete(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role || 'customer';
            const id = parseInt(req.params.id as string);
            await this.productService.delete(id, role);
            res.status(200).json({ success: true, message: "Product deleted successfully" });
        } catch (error: any) {
            res.status(403).json({ success: false, message: error.message });
        }
    }
}
