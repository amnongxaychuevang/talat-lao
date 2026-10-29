import { AppDataSource } from "../data-source";
import { User, UserRole, UserStatus } from "../models/User";
import { CustomerProfile } from "../models/CustomerProfile";
import { RegisterDTO, LoginDTO, UserResponseViewModel } from "../viewmodels/AuthViewModel";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "super_secret_key_123";

export class AuthService {
    private userRepository = AppDataSource.getRepository(User);
    private profileRepository = AppDataSource.getRepository(CustomerProfile);

    async register(dto: RegisterDTO): Promise<UserResponseViewModel> {
        // 1. Check if username exists
        const existingUser = await this.userRepository.findOne({ where: { username: dto.username } });
        if (existingUser) {
            throw new Error("Username already exists");
        }

        // 2. Hash Password (if provided, otherwise create a blank hash)
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(dto.password || "", salt);

        // 3. Start a database transaction to save both User and Profile safely
        return await AppDataSource.transaction(async transactionalEntityManager => {
            // Create User
            const user = new User();
            user.username = dto.username;
            user.password_hash = hashedPassword;
            user.role = UserRole.CUSTOMER;
            user.status = UserStatus.ACTIVE;
            const savedUser = await transactionalEntityManager.save(user);

            // Create Profile
            const profile = new CustomerProfile();
            profile.user = savedUser;
            profile.phone = dto.phone;
            profile.address_detail = dto.addressDetail;
            profile.default_province = dto.province;
            profile.default_district = dto.district;
            profile.default_sub_district = dto.subDistrict || "";
            profile.zipcode = dto.zipcode || "";
            await transactionalEntityManager.save(profile);

            return {
                id: savedUser.id,
                username: savedUser.username,
                role: savedUser.role
            };
        });
    }

    async login(dto: LoginDTO): Promise<UserResponseViewModel> {
        // 1. Find User
        const user = await this.userRepository.findOne({ where: { username: dto.username } });
        if (!user) {
            throw new Error("Invalid username or password");
        }

        if (user.status === UserStatus.BANNED) {
            throw new Error("Your account has been banned.");
        }

        // 2. Compare Password
        const isMatch = await bcrypt.compare(dto.password || "", user.password_hash);
        if (!isMatch) {
            throw new Error("Invalid username or password");
        }

        // 3. Generate JWT
        const token = jwt.sign(
            { userId: user.id, role: user.role },
            JWT_SECRET,
            { expiresIn: "7d" }
        );

        return {
            id: user.id,
            username: user.username,
            role: user.role,
            token
        };
    }

    async getProfile(userId: number) {
        const user = await this.userRepository.findOne({
            where: { id: userId },
            relations: { profile: true }
        });
        if (!user) {
            throw new Error("User not found");
        }
        return {
            id: user.id,
            username: user.username,
            role: user.role,
            status: user.status,
            profile: user.profile
        };
    }

    async updateProfile(userId: number, data: any) {
        return await AppDataSource.transaction(async transactionalEntityManager => {
            const user = await transactionalEntityManager.findOne(User, {
                where: { id: userId },
                relations: { profile: true }
            });

            if (!user) {
                throw new Error("User not found");
            }

            if (!user.profile) {
                // If profile doesn't exist for some reason, create it
                user.profile = new CustomerProfile();
                user.profile.user = user;
            }

            // Update profile fields
            if (data.phone !== undefined) user.profile.phone = data.phone;
            if (data.addressDetail !== undefined) user.profile.address_detail = data.addressDetail;
            if (data.province !== undefined) user.profile.default_province = data.province;
            if (data.district !== undefined) user.profile.default_district = data.district;
            if (data.subDistrict !== undefined) user.profile.default_sub_district = data.subDistrict;
            if (data.zipcode !== undefined) user.profile.zipcode = data.zipcode;

            await transactionalEntityManager.save(user.profile);

            return {
                id: user.id,
                username: user.username,
                role: user.role,
                profile: user.profile
            };
        });
    }
}
