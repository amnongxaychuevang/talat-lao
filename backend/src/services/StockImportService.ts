import { AppDataSource } from "../data-source";
import { StockImport, ImportStatus } from "../models/StockImport";
import { Product } from "../models/Product";
import { User, UserRole } from "../models/User";

export interface CreateStockImportDTO {
    productId: number;
    qty: number;
    costPerUnit?: number;
    note?: string;
}

export class StockImportService {
    private importRepository = AppDataSource.getRepository(StockImport);
    private productRepository = AppDataSource.getRepository(Product);
    private userRepository = AppDataSource.getRepository(User);

    async getAllImports(userRole: string) {
        if (userRole !== UserRole.ADMIN && userRole !== UserRole.EMPLOYEE) {
            throw new Error("Unauthorized");
        }
        return await this.importRepository.find({
            relations: {
                product: true,
                created_by: true,
                approved_by: true
            },
            order: { created_at: "DESC" }
        });
    }

    async createImport(dto: CreateStockImportDTO, userId: number, userRole: string) {
        if (userRole !== UserRole.ADMIN && userRole !== UserRole.EMPLOYEE) {
            throw new Error("Unauthorized");
        }

        const product = await this.productRepository.findOne({ where: { id: dto.productId } });
        if (!product) throw new Error("Product not found");

        const user = await this.userRepository.findOne({ where: { id: userId } });
        if (!user) throw new Error("User not found");

        // Use a transaction to ensure data integrity
        return await AppDataSource.transaction(async transactionalEntityManager => {
            const stockImport = new StockImport();
            stockImport.product = product;
            stockImport.qty = dto.qty;
            if (dto.costPerUnit) stockImport.cost_per_unit = dto.costPerUnit;
            stockImport.note = dto.note || "";
            stockImport.created_by = user;
            
            // If admin, auto-approve and update stock
            if (userRole === UserRole.ADMIN) {
                stockImport.status = ImportStatus.APPROVED;
                stockImport.approved_by = user;
                
                // Update product stock immediately
                product.stock_qty += dto.qty;
                // Optionally update cost price if admin provides it
                if (dto.costPerUnit) {
                    product.cost_price = dto.costPerUnit;
                }
                await transactionalEntityManager.save(product);
            } else {
                stockImport.status = ImportStatus.PENDING;
            }

            return await transactionalEntityManager.save(stockImport);
        });
    }

    async approveImport(importId: number, adminId: number, userRole: string) {
        if (userRole !== UserRole.ADMIN) {
            throw new Error("Only administrators can approve stock imports");
        }

        return await AppDataSource.transaction(async transactionalEntityManager => {
            const stockImport = await transactionalEntityManager.findOne(StockImport, {
                where: { id: importId },
                relations: {
                    product: true,
                    created_by: true
                }
            });

            if (!stockImport) throw new Error("Stock import not found");
            if (stockImport.status !== ImportStatus.PENDING) {
                throw new Error("Stock import is not pending");
            }

            const admin = await transactionalEntityManager.findOne(User, { where: { id: adminId } });
            if (!admin) throw new Error("Admin not found");

            stockImport.status = ImportStatus.APPROVED;
            stockImport.approved_by = admin;

            // Update product stock
            stockImport.product.stock_qty += stockImport.qty;
            if (stockImport.cost_per_unit) {
                stockImport.product.cost_price = stockImport.cost_per_unit;
            }
            await transactionalEntityManager.save(stockImport.product);

            return await transactionalEntityManager.save(stockImport);
        });
    }

    async rejectImport(importId: number, adminId: number, userRole: string) {
        if (userRole !== UserRole.ADMIN) {
            throw new Error("Only administrators can reject stock imports");
        }

        const stockImport = await this.importRepository.findOne({ where: { id: importId } });
        if (!stockImport) throw new Error("Stock import not found");
        if (stockImport.status !== ImportStatus.PENDING) {
            throw new Error("Stock import is not pending");
        }

        const admin = await this.userRepository.findOne({ where: { id: adminId } });
        if (!admin) throw new Error("Admin not found");

        stockImport.status = ImportStatus.REJECTED;
        stockImport.approved_by = admin;

        return await this.importRepository.save(stockImport);
    }
}
