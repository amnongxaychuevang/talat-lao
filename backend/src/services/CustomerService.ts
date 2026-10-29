import { AppDataSource } from "../data-source";
import { User, UserRole } from "../models/User";
import { CustomerProfile } from "../models/CustomerProfile";
import { Order } from "../models/Order";
import * as bcrypt from "bcrypt";

export interface UpdateCustomerDTO {
    username?: string;
    phone?: string;
    address_detail?: string;
    default_province?: string;
    default_district?: string;
    default_sub_district?: string;
    zipcode?: string;
    password?: string;
}

export class CustomerService {
    private userRepository = AppDataSource.getRepository(User);
    private profileRepository = AppDataSource.getRepository(CustomerProfile);
    private orderRepository = AppDataSource.getRepository(Order);

    async getAllCustomers() {
        const customers = await this.userRepository.find({
            where: { role: UserRole.CUSTOMER },
            select: { id: true, username: true, role: true, status: true, created_at: true },
            relations: { profile: true },
            order: { created_at: "DESC" }
        });

        // Add total spent and orders count
        const customersWithStats = await Promise.all(customers.map(async (c) => {
            const orders = await this.orderRepository.find({ where: { customer: { id: c.id } } });
            const totalSpent = orders.reduce((sum, order) => sum + Number(order.total_amount), 0);
            return {
                id: c.id,
                username: c.username,
                status: c.status,
                created_at: c.created_at,
                phone: c.profile?.phone ?? null,
                address_detail: c.profile?.address_detail ?? null,
                default_province: c.profile?.default_province ?? null,
                totalOrders: orders.length,
                totalSpent: totalSpent
            };
        }));

        return customersWithStats;
    }

    async updateCustomer(id: number, dto: UpdateCustomerDTO) {
        const customer = await this.userRepository.findOne({
            where: { id, role: UserRole.CUSTOMER },
            relations: { profile: true }
        });
        if (!customer) throw new Error("Customer not found");

        // Update User fields
        if (dto.username) customer.username = dto.username;

        if (dto.password) {
            const salt = await bcrypt.genSalt(10);
            customer.password_hash = await bcrypt.hash(dto.password, salt);
        }

        await this.userRepository.save(customer);

        // Update CustomerProfile fields
        let profile = customer.profile;
        if (!profile) {
            profile = this.profileRepository.create({ user: customer });
        }

        if (dto.phone !== undefined) profile.phone = dto.phone;
        if (dto.address_detail !== undefined) profile.address_detail = dto.address_detail;
        if (dto.default_province !== undefined) profile.default_province = dto.default_province;
        if (dto.default_district !== undefined) profile.default_district = dto.default_district;
        if (dto.default_sub_district !== undefined) profile.default_sub_district = dto.default_sub_district;
        if (dto.zipcode !== undefined) profile.zipcode = dto.zipcode;

        await this.profileRepository.save(profile);

        return {
            id: customer.id,
            username: customer.username,
            status: customer.status,
            phone: profile.phone,
            address_detail: profile.address_detail,
            default_province: profile.default_province,
            default_district: profile.default_district,
            default_sub_district: profile.default_sub_district,
            zipcode: profile.zipcode,
        };
    }

    async deleteCustomer(id: number) {
        const customer = await this.userRepository.findOne({
            where: { id, role: UserRole.CUSTOMER },
            relations: { profile: true }
        });
        if (!customer) throw new Error("Customer not found");

        // Delete profile first (FK constraint)
        if (customer.profile) {
            await this.profileRepository.remove(customer.profile);
        }

        await this.userRepository.remove(customer);
        return { message: "Customer deleted successfully" };
    }
}
