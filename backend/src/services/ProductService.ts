import { AppDataSource } from "../data-source";
import { Product } from "../models/Product";
import { UserRole } from "../models/User";
import { CreateProductDTO, UpdateProductNameDTO, UpdateProductPriceDTO, ProductResponseViewModel } from "../viewmodels/ProductViewModel";

export class ProductService {
    private productRepository = AppDataSource.getRepository(Product);

    private mapToViewModel(product: Product, userRole: string): ProductResponseViewModel {
        const isAdmin = userRole === UserRole.ADMIN;
        return {
            id: product.id,
            sku: product.sku,
            name: product.name,
            standardPrice: product.standard_price,
            costPrice: isAdmin ? product.cost_price : undefined,
            stockQty: product.stock_qty,
            category: product.category || "",
            color: product.color || "",
            size: product.size || ""
        };
    }

    async getAll(userRole: string): Promise<ProductResponseViewModel[]> {
        const products = await this.productRepository.find({ order: { created_at: 'DESC' } });
        return products.map(p => this.mapToViewModel(p, userRole));
    }

    async create(dto: CreateProductDTO, userRole: string): Promise<ProductResponseViewModel> {
        const existing = await this.productRepository.findOne({ where: { sku: dto.sku } });
        if (existing) {
            throw new Error("SKU already exists");
        }

        const product = new Product();
        product.sku = dto.sku;
        product.name = dto.name;
        product.standard_price = dto.standardPrice;
        product.cost_price = dto.costPrice;
        product.stock_qty = dto.stockQty || 0;
        product.category = dto.category || "";
        product.color = dto.color || "";
        product.size = dto.size || "";

        const saved = await this.productRepository.save(product);
        return this.mapToViewModel(saved, userRole);
    }

    async updateProduct(id: number, dto: Partial<CreateProductDTO>, userRole: string): Promise<ProductResponseViewModel> {
        if (userRole !== UserRole.ADMIN && userRole !== UserRole.EMPLOYEE) {
            throw new Error("Only administrators or employees can update products");
        }

        const product = await this.productRepository.findOne({ where: { id } });
        if (!product) throw new Error("Product not found");

        if (dto.sku !== undefined) product.sku = dto.sku;
        if (dto.name !== undefined) product.name = dto.name;
        if (dto.standardPrice !== undefined) product.standard_price = dto.standardPrice;
        if (dto.costPrice !== undefined && userRole === UserRole.ADMIN) {
            product.cost_price = dto.costPrice;
        }
        if (dto.category !== undefined) product.category = dto.category;
        if (dto.color !== undefined) product.color = dto.color;
        if (dto.size !== undefined) product.size = dto.size;

        const saved = await this.productRepository.save(product);
        return this.mapToViewModel(saved, userRole);
    }

    async delete(id: number, userRole: string): Promise<void> {
        if (userRole !== UserRole.ADMIN) {
            throw new Error("Only administrators can delete products");
        }

        const product = await this.productRepository.findOne({ where: { id } });
        if (!product) throw new Error("Product not found");

        await this.productRepository.remove(product);
    }
}
