import prisma from '../../../infrastructure/database/PrismaClient';
import type { CreateEmployeeInput, IEmployeeRepository, UpdateEmployeeInput } from '../domain/IEmployeeRepository';

const employeeSelect = {
  employeeId: true,
  shopId: true,
  fullName: true,
  phone: true,
  position: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      userId: true,
      username: true,
      role: true,
      isActive: true,
    },
  },
} as const;

export class PrismaEmployeeRepository implements IEmployeeRepository {
  list(includeInactive = true, shopId?: number) {
    return prisma.employee.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(shopId ? { shopId } : {}),
      },
      orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
      select: employeeSelect,
    });
  }

  listAvailable(shopId?: number) {
    return prisma.employee.findMany({
      where: { isActive: true, user: null, ...(shopId ? { shopId } : {}) },
      orderBy: { fullName: 'asc' },
      select: {
        employeeId: true,
        fullName: true,
        phone: true,
        position: true,
      },
    });
  }

  findById(employeeId: number) {
    return prisma.employee.findUnique({
      where: { employeeId },
      select: employeeSelect,
    });
  }

  create(data: CreateEmployeeInput) {
    return prisma.employee.create({ data, select: employeeSelect });
  }

  update(employeeId: number, data: UpdateEmployeeInput) {
    return prisma.employee.update({ where: { employeeId }, data, select: employeeSelect });
  }
}

export default new PrismaEmployeeRepository();
