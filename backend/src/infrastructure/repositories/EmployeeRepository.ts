import prisma from '../database/PrismaClient';

const employeeSelect = {
  employeeId: true,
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

class EmployeeRepository {
  list(includeInactive = true) {
    return prisma.employee.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
      select: employeeSelect,
    });
  }

  listAvailable() {
    return prisma.employee.findMany({
      where: { isActive: true, user: null },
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

  create(data: { fullName: string; phone?: string | null; position?: string | null }) {
    return prisma.employee.create({ data, select: employeeSelect });
  }

  update(employeeId: number, data: Partial<{ fullName: string; phone: string | null; position: string | null; isActive: boolean }>) {
    return prisma.employee.update({ where: { employeeId }, data, select: employeeSelect });
  }
}

export default new EmployeeRepository();
