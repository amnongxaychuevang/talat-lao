import { Request, Response } from 'express';
import { CustomerService } from '../services/CustomerService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { UserRole } from '../models/User';

export class CustomerController {
    private customerService = new CustomerService();

    async getAll(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role;
            if (role !== UserRole.ADMIN && role !== UserRole.EMPLOYEE) {
                return res.status(403).json({ success: false, message: "Unauthorized" });
            }
            const customers = await this.customerService.getAllCustomers();
            res.status(200).json({ success: true, data: customers });
        } catch (error: any) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async update(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role;
            if (role !== UserRole.ADMIN && role !== UserRole.EMPLOYEE) {
                return res.status(403).json({ success: false, message: "Unauthorized" });
            }
            const id = parseInt(req.params.id as string);
            const customer = await this.customerService.updateCustomer(id, req.body);
            res.status(200).json({ success: true, data: customer });
        } catch (error: any) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async delete(req: AuthenticatedRequest, res: Response) {
        try {
            const role = req.user?.role;
            if (role !== UserRole.ADMIN) { // Only admin can delete
                return res.status(403).json({ success: false, message: "Only administrators can delete customers" });
            }
            const id = parseInt(req.params.id as string);
            await this.customerService.deleteCustomer(id);
            res.status(200).json({ success: true, message: "Customer deleted successfully" });
        } catch (error: any) {
            res.status(400).json({ success: false, message: error.message });
        }
    }
}
