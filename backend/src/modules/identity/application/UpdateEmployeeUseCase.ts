import { notFound } from '../../../domain/errors';
import type { IEmployeeRepository, UpdateEmployeeInput } from '../domain/IEmployeeRepository';

export class UpdateEmployeeUseCase {
  constructor(private readonly employees: IEmployeeRepository) {}

  async execute(employeeId: number, input: UpdateEmployeeInput) {
    const existing = await this.employees.findById(employeeId);
    if (!existing) throw notFound('Employee not found');

    return this.employees.update(employeeId, {
      ...(input.fullName !== undefined ? { fullName: input.fullName.trim() } : {}),
      ...(input.phone !== undefined ? { phone: input.phone?.trim() || null } : {}),
      ...(input.position !== undefined ? { position: input.position?.trim() || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });
  }
}
