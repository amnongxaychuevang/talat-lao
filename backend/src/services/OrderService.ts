import { AppDataSource } from "../data-source";
import { Order, OrderStatus, Courier } from "../models/Order";
import { OrderItem } from "../models/OrderItem";
import { Product } from "../models/Product";
import { User, UserRole } from "../models/User";
import { CreateOrderDTO, OrderResponseViewModel, CreatePOSOrderDTO } from "../viewmodels/OrderViewModel";
import crypto from "crypto";

export class OrderService {
    private orderRepository = AppDataSource.getRepository(Order);
    private orderItemRepository = AppDataSource.getRepository(OrderItem);
    private productRepository = AppDataSource.getRepository(Product);
    private userRepository = AppDataSource.getRepository(User);

    private generateOrderNo(): string {
        const dateStr = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(0, 14);
        const randomStr = crypto.randomBytes(3).toString('hex').toUpperCase();
        return `ORD-${dateStr}-${randomStr}`;
    }

    private mapToViewModel(order: Order): OrderResponseViewModel {
        return {
            id: order.id,
            orderNo: order.order_no,
            status: order.status,
            shippingAddress: order.shipping_address,
            courier: order.courier,
            trackingNo: order.tracking_no,
            shippingCost: Number(order.shipping_cost),
            totalAmount: Number(order.total_amount),
            discount: Number(order.discount),
            note: order.note,
            slipVerified: order.slip_verified,
            createdAt: order.created_at,
            customer: order.customer ? {
                id: order.customer.id,
                username: order.customer.username
            } : undefined,
            items: (order.items || []).map(item => ({
                id: item.id,
                productId: item.product.id,
                productName: item.product.name,
                productSku: item.product.sku,
                qty: item.qty,
                unitPrice: Number(item.unit_price),
                status: item.status
            }))
        };
    }

    async createOrder(userId: number, dto: CreateOrderDTO): Promise<OrderResponseViewModel> {
        if (!dto.items || dto.items.length === 0) {
            throw new Error("Order must contain at least one item");
        }

        const user = await this.userRepository.findOne({ where: { id: userId } });
        if (!user) throw new Error("User not found");

        // Transaction to ensure stock deduction and order creation happen together safely
        return await AppDataSource.transaction(async transactionalEntityManager => {
            let totalAmount = 0;
            const orderItemsToSave: OrderItem[] = [];

            // Pre-fetch all products
            for (const itemDto of dto.items) {
                const product = await transactionalEntityManager.findOne(Product, { 
                    where: { id: itemDto.productId },
                    lock: { mode: "pessimistic_write" } // Lock the row to prevent race conditions during checkout
                });

                if (!product) {
                    throw new Error(`Product ID ${itemDto.productId} not found`);
                }

                if (product.stock_qty < itemDto.qty) {
                    throw new Error(`Insufficient stock for product: ${product.name}`);
                }

                // Deduct stock
                product.stock_qty -= itemDto.qty;
                await transactionalEntityManager.save(product);

                // Create OrderItem
                const orderItem = new OrderItem();
                orderItem.product = product;
                orderItem.qty = itemDto.qty;
                orderItem.unit_price = product.standard_price;
                orderItemsToSave.push(orderItem);

                totalAmount += Number(product.standard_price) * itemDto.qty;
            }

            // Create Order
            const order = new Order();
            order.order_no = this.generateOrderNo();
            order.customer = user;
            order.shipping_address = dto.shippingAddress;
            order.courier = dto.courier;
            order.total_amount = totalAmount;
            order.status = OrderStatus.PENDING_PAYMENT;
            order.note = dto.note || "";

            const savedOrder = await transactionalEntityManager.save(order);

            // Save all items with the order reference
            for (const orderItem of orderItemsToSave) {
                orderItem.order = savedOrder;
                await transactionalEntityManager.save(orderItem);
            }

            // Fetch the fully populated order to return
            const populatedOrder = await transactionalEntityManager.findOne(Order, {
                where: { id: savedOrder.id },
                relations: { customer: true, items: { product: true } }
            });

            return this.mapToViewModel(populatedOrder!);
        });
    }

    async createPOSOrder(userRole: string, dto: CreatePOSOrderDTO): Promise<OrderResponseViewModel> {
        if (userRole !== UserRole.ADMIN && userRole !== UserRole.EMPLOYEE) {
            throw new Error("Unauthorized");
        }

        if (!dto.items || dto.items.length === 0) {
            throw new Error("Order must contain at least one item");
        }

        let customer = null;
        if (dto.customerId) {
            customer = await this.userRepository.findOne({ where: { id: dto.customerId } });
            if (!customer) throw new Error("Customer not found");
        }

        return await AppDataSource.transaction(async transactionalEntityManager => {
            let totalAmount = 0;
            const orderItemsToSave: OrderItem[] = [];

            // Pre-fetch all products
            for (const itemDto of dto.items) {
                const product = await transactionalEntityManager.findOne(Product, { 
                    where: { id: itemDto.productId },
                    lock: { mode: "pessimistic_write" }
                });

                if (!product) {
                    throw new Error(`Product ID ${itemDto.productId} not found`);
                }

                if (product.stock_qty < itemDto.qty) {
                    throw new Error(`Insufficient stock for product: ${product.name}`);
                }

                // Deduct stock
                product.stock_qty -= itemDto.qty;
                await transactionalEntityManager.save(product);

                // Create OrderItem
                const orderItem = new OrderItem();
                orderItem.product = product;
                orderItem.qty = itemDto.qty;
                orderItem.unit_price = product.standard_price;
                orderItemsToSave.push(orderItem);

                totalAmount += Number(product.standard_price) * itemDto.qty;
            }

            const discount = dto.discount || 0;
            totalAmount = totalAmount - discount;
            if (totalAmount < 0) totalAmount = 0;

            // Create Order
            const order = new Order();
            order.order_no = this.generateOrderNo();
            if (customer) order.customer = customer;
            order.shipping_address = "POS (Store)";
            order.courier = Courier.JT; // Dummy value, maybe should make courier optional in Order?
            order.total_amount = totalAmount;
            order.discount = discount;
            order.status = OrderStatus.PAID; // Completed immediately
            order.note = dto.note || "";
            order.slip_verified = true; // Auto verify

            const savedOrder = await transactionalEntityManager.save(order);

            // Save all items
            for (const orderItem of orderItemsToSave) {
                orderItem.order = savedOrder;
                await transactionalEntityManager.save(orderItem);
            }

            const populatedOrder = await transactionalEntityManager.findOne(Order, {
                where: { id: savedOrder.id },
                relations: { customer: true, items: { product: true } }
            });

            return this.mapToViewModel(populatedOrder!);
        });
    }

    async getMyOrders(userId: number): Promise<OrderResponseViewModel[]> {
        const orders = await this.orderRepository.find({
            where: { customer: { id: userId } },
            relations: { customer: true, items: { product: true } },
            order: { created_at: "DESC" }
        });
        return orders.map(o => this.mapToViewModel(o));
    }

    async getAllOrders(userRole: string): Promise<OrderResponseViewModel[]> {
        if (userRole === UserRole.CUSTOMER) {
            throw new Error("Unauthorized to view all orders");
        }

        const orders = await this.orderRepository.find({
            relations: { customer: true, items: { product: true } },
            order: { created_at: "DESC" }
        });
        return orders.map(o => this.mapToViewModel(o));
    }

    async getOrderById(id: number, userRole: string, userId: number): Promise<OrderResponseViewModel> {
        const order = await this.orderRepository.findOne({
            where: { id },
            relations: { customer: true, items: { product: true } }
        });

        if (!order) {
            throw new Error("Order not found");
        }

        if (userRole === UserRole.CUSTOMER && order.customer?.id !== userId) {
            throw new Error("Unauthorized to view this order");
        }

        return this.mapToViewModel(order);
    }

    async updateOrderStatus(id: number, status: OrderStatus, trackingNo?: string): Promise<OrderResponseViewModel> {
        const order = await this.orderRepository.findOne({
            where: { id },
            relations: { customer: true, items: { product: true } }
        });

        if (!order) {
            throw new Error("Order not found");
        }

        order.status = status;
        
        if (status === OrderStatus.PAID) {
            order.slip_verified = true;
        }

        if (trackingNo && status === OrderStatus.SHIPPED) {
            order.tracking_no = trackingNo;
        }

        const savedOrder = await this.orderRepository.save(order);
        return this.mapToViewModel(savedOrder);
    }
}
