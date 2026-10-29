import { AppDataSource } from "../data-source";
import { Order, OrderStatus } from "../models/Order";
import { OrderItem } from "../models/OrderItem";
import { Product } from "../models/Product";
import { User, UserRole } from "../models/User";
import { Expense } from "../models/Expense";

export class DashboardService {
    private orderRepository = AppDataSource.getRepository(Order);
    private orderItemRepository = AppDataSource.getRepository(OrderItem);
    private productRepository = AppDataSource.getRepository(Product);
    private userRepository = AppDataSource.getRepository(User);
    private expenseRepository = AppDataSource.getRepository(Expense);

    async getStats() {
        // Total customers
        const totalCustomers = await this.userRepository.count({
            where: { role: UserRole.CUSTOMER }
        });

        // New customers this month
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const newCustomers = await this.userRepository
            .createQueryBuilder("u")
            .where("u.role = :role", { role: UserRole.CUSTOMER })
            .andWhere("u.created_at >= :start", { start: startOfMonth })
            .getCount();

        // Total orders
        const totalOrders = await this.orderRepository.count();

        // Revenue & cost from paid/confirmed/packed/shipped orders
        const paidStatuses = [
            OrderStatus.PAID,
            OrderStatus.CONFIRMED,
            OrderStatus.PACKED,
            OrderStatus.SHIPPED
        ];

        const orders = await this.orderRepository
            .createQueryBuilder("o")
            .where("o.status IN (:...statuses)", { statuses: paidStatuses })
            .select(["o.total_amount", "o.discount"])
            .getMany();

        const totalRevenue = orders.reduce((sum, o) => sum + Number(o.total_amount), 0);

        // Cost = sum of (cost_price * qty) for each order item in paid orders
        const paidOrderItems = await this.orderItemRepository
            .createQueryBuilder("oi")
            .innerJoin("oi.order", "o")
            .innerJoinAndSelect("oi.product", "p")
            .where("o.status IN (:...statuses)", { statuses: paidStatuses })
            .select(["oi.qty", "p.cost_price"])
            .getRawMany();

        const totalCost = paidOrderItems.reduce((sum: number, row: any) => {
            return sum + Number(row.p_cost_price) * Number(row.oi_qty);
        }, 0);

        const grossProfit = totalRevenue - totalCost;
        const grossMargin = totalRevenue > 0 ? ((grossProfit / totalRevenue) * 100).toFixed(1) : "0.0";

        // Total expenses this month
        const expenses = await this.expenseRepository
            .createQueryBuilder("e")
            .where("e.created_at >= :start", { start: startOfMonth })
            .select("SUM(e.amount)", "total")
            .getRawOne();
        const totalExpenses = Number(expenses?.total || 0);

        const netProfit = grossProfit - totalExpenses;

        // Stock value
        const products = await this.productRepository.find({
            select: { stock_qty: true, cost_price: true }
        });
        const stockValue = products.reduce((sum, p) => sum + Number(p.cost_price) * p.stock_qty, 0);

        // Low stock alerts (qty <= 5)
        const lowStockProducts = await this.productRepository
            .createQueryBuilder("p")
            .where("p.stock_qty <= 5")
            .orderBy("p.stock_qty", "ASC")
            .limit(10)
            .getMany();

        const stockAlerts = lowStockProducts.map(p => ({
            id: p.id,
            name: p.name,
            sku: p.sku,
            color: p.color,
            size: p.size,
            stock_qty: p.stock_qty,
            status: p.stock_qty === 0 ? "out_of_stock" : "low_stock"
        }));

        // Top selling products (by qty sold)
        const topProductsRaw = await this.orderItemRepository
            .createQueryBuilder("oi")
            .innerJoin("oi.order", "o")
            .innerJoinAndSelect("oi.product", "p")
            .where("o.status IN (:...statuses)", { statuses: paidStatuses })
            .select("p.id", "productId")
            .addSelect("p.name", "productName")
            .addSelect("p.sku", "sku")
            .addSelect("SUM(oi.qty)", "totalQty")
            .addSelect("SUM(oi.qty * oi.unit_price)", "totalRevenue")
            .groupBy("p.id")
            .addGroupBy("p.name")
            .addGroupBy("p.sku")
            .orderBy("SUM(oi.qty)", "DESC")
            .limit(5)
            .getRawMany();

        const topProducts = topProductsRaw.map((row: any, i: number) => ({
            rank: i + 1,
            id: row.productId,
            name: row.productName,
            sku: row.sku,
            totalQty: Number(row.totalQty),
            totalRevenue: Number(row.totalRevenue)
        }));

        return {
            totalCustomers,
            newCustomers,
            totalOrders,
            totalRevenue,
            totalCost,
            grossProfit,
            grossMargin: Number(grossMargin),
            totalExpenses,
            netProfit,
            stockValue,
            stockAlerts,
            topProducts
        };
    }
}
