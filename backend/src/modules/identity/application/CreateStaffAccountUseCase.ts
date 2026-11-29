import bcrypt from 'bcryptjs';
import { fail, notFound } from '../../../domain/errors';
import type { IUserRepository } from '../../../domain/interfaces/IUserRepository';
import type { IEmployeeRepository } from '../domain/IEmployeeRepository';

export interface CreateStaffInput {
  username: string;
  password: string;
  role: 'admin' | 'employee' | 'pack_team';
  employeeId?: number;
  fullName?: string;
  phone?: string;
}

/** Adds the new account to a shop's team (back-office rights come only from a shop membership). */
export interface IShopMembershipWriter {
  addMember(shopId: number, userId: number, role: 'staff' | 'pack_team'): Promise<unknown>;
}

export class CreateStaffAccountUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly employees: IEmployeeRepository,
    private readonly memberships?: IShopMembershipWriter,
  ) {}

  async execute(input: CreateStaffInput) {
    if (await this.users.findByUsername(input.username)) {
      throw fail('Username already exists', 409);
    }

    let profile: { fullName?: string; phone?: string | null; employeeId?: number } = {};
    let employeeShopId: number | null = null;
    if (input.employeeId !== undefined) {
      const emp = await this.employees.findById(input.employeeId);
      if (!emp) throw notFound('Employee not found');
      if (emp.user) throw fail('Employee already has a user account', 409);
      employeeShopId = emp.shopId ?? null;
      profile = {
        employeeId: emp.employeeId,
        fullName: input.fullName || emp.fullName,
        phone: input.phone ?? emp.phone ?? undefined,
      };
    } else {
      profile = {
        fullName: input.fullName,
        phone: input.phone,
      };
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await this.users.create({
      username: input.username,
      passwordHash,
      role: input.role,
      ...profile,
    } as any);
    // A sales-desk or packing account works in its employee's shop.
    if (employeeShopId && this.memberships && (input.role === 'employee' || input.role === 'pack_team')) {
      await this.memberships.addMember(employeeShopId, user.userId, input.role === 'pack_team' ? 'pack_team' : 'staff');
    }
    return user;
  }
}
