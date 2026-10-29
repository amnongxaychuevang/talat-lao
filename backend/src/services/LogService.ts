import { AppDataSource } from "../data-source";
import { Order } from "../models/Order";
import { Expense, ExpenseStatus } from "../models/Expense";
import { User } from "../models/User";

export class LogService {
    private orderRepository = AppDataSource.getRepository(Order);
    private expenseRepository = AppDataSource.getRepository(Expense);
    private userRepository = AppDataSource.getRepository(User);

    async getActivityLogs() {
        // Return recent orders as activity, ordered by date
        const orders = await this.orderRepository.find({
            relations: { customer: true },
            order: { created_at: "DESC" },
            take: 50
        });

        return orders.map(o => ({
            id: o.id,
            type: "ORDER",
            action: `ຄຳສັ່ງຊື້ ${o.order_no} — ${o.status}`,
            user: o.customer ? o.customer.username : "Guest",
            userId: o.customer?.id ?? null,
            detail: `ຈຳນວນ ฿${Number(o.total_amount).toLocaleString()}`,
            created_at: o.created_at
        }));
    }

    async getExpenseLogs() {
        const expenses = await this.expenseRepository.find({
            relations: { created_by: true, approved_by: true },
            order: { created_at: "DESC" },
            take: 50
        });

        return expenses.map(e => ({
            id: e.id,
            type: "EXPENSE",
            action: e.status === ExpenseStatus.APPROVED ? "APPROVED" : e.status === ExpenseStatus.REJECTED ? "REJECTED" : "CREATED",
            title: e.title,
            amount: Number(e.amount),
            status: e.status,
            created_by: e.created_by?.username ?? "Unknown",
            approved_by: e.approved_by?.username ?? null,
            created_at: e.created_at
        }));
    }
}
