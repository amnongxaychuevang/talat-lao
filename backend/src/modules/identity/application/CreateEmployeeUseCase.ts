import type { CreateEmployeeInput, IEmployeeRepository } from '../domain/IEmployeeRepository';

export class CreateEmployeeUseCase {
  constructor(private readonly employees: IEmployeeRepository) {}

  execute(input: CreateEmployeeInput) {
    return this.employees.create({
      fullName: input.fullName.trim(),
      phone: input.phone?.trim() || null,
      position: input.position?.trim() || null,
    });
  }
}
