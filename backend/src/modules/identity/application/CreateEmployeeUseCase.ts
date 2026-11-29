import type { CreateEmployeeInput, IEmployeeRepository } from '../domain/IEmployeeRepository';

export class CreateEmployeeUseCase {
  constructor(private readonly employees: IEmployeeRepository) {}

  // Keeps every profile field and the shop the employee works for (it used to drop both).
  execute(input: CreateEmployeeInput) {
    return this.employees.create({
      ...input,
      shopId: input.shopId,
      fullName: input.fullName.trim(),
      phone: input.phone?.trim() || null,
      position: input.position?.trim() || null,
    });
  }
}
