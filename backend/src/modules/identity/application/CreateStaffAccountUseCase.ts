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

export class CreateStaffAccountUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly employees: IEmployeeRepository,
  ) {}

  async execute(input: CreateStaffInput) {
    if (await this.users.findByUsername(input.username)) {
      throw fail('Username already exists', 409);
    }

    let profile: { fullName?: string; phone?: string | null; employeeId?: number } = {};
    if (input.employeeId !== undefined) {
      const emp = await this.employees.findById(input.employeeId);
      if (!emp) throw notFound('Employee not found');
      if (emp.user) throw fail('Employee already has a user account', 409);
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
    return this.users.create({
      username: input.username,
      passwordHash,
      role: input.role,
      ...profile,
    } as any);
  }
}
