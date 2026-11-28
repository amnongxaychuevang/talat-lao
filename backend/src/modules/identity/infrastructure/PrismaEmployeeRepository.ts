import { Prisma } from '@prisma/client';
import prisma from '../../../infrastructure/database/PrismaClient';
import type { CreateEmployeeInput, EmployeeEntity, IEmployeeRepository, UpdateEmployeeInput } from '../domain/IEmployeeRepository';

const mapRow = (r: any): EmployeeEntity => ({
  employeeId: Number(r.employeeId),
  shopId: r.shopId !== null && r.shopId !== undefined ? Number(r.shopId) : null,
  fullName: r.fullName,
  fullNameEn: r.fullNameEn ?? null,
  gender: r.gender ?? null,
  phone: r.phone ?? null,
  email: r.email ?? null,
  position: r.position ?? null,
  duty: r.duty ?? null,
  baseSalary: r.baseSalary !== null && r.baseSalary !== undefined ? Number(r.baseSalary) : null,
  hiredAt: r.hiredAt ? new Date(r.hiredAt).toISOString().slice(0, 10) : null,
  idCardNo: r.idCardNo ?? null,
  bankAccount: r.bankAccount ?? null,
  province: r.province ?? null,
  district: r.district ?? null,
  village: r.village ?? null,
  address: r.address ?? null,
  isActive: Boolean(r.isActive),
  createdAt: new Date(r.createdAt),
  updatedAt: r.updatedAt ? new Date(r.updatedAt) : null,
  user: r.userId
    ? {
        userId: Number(r.userId),
        username: r.username,
        role: r.userRole,
        isActive: Boolean(r.userActive),
      }
    : null,
});

export class PrismaEmployeeRepository implements IEmployeeRepository {
  async list(includeInactive = true, shopId?: number): Promise<EmployeeEntity[]> {
    const rows = await prisma.$queryRaw<any[]>`
      SELECT
        e.employee_id AS employeeId,
        e.shop_id AS shopId,
        e.full_name AS fullName,
        e.full_name_en AS fullNameEn,
        e.gender,
        e.phone,
        e.email,
        e.position,
        e.duty,
        e.base_salary AS baseSalary,
        e.hired_at AS hiredAt,
        e.id_card_no AS idCardNo,
        e.bank_account AS bankAccount,
        e.province,
        e.district,
        e.village,
        e.address,
        e.is_active AS isActive,
        e.created_at AS createdAt,
        e.updated_at AS updatedAt,
        u.user_id AS userId,
        u.username,
        u.role AS userRole,
        u.is_active AS userActive
      FROM employees e
      LEFT JOIN users u ON u.employee_id = e.employee_id
      WHERE 1=1
        ${includeInactive ? Prisma.empty : Prisma.sql`AND e.is_active = 1`}
        ${shopId ? Prisma.sql`AND e.shop_id = ${shopId}` : Prisma.empty}
      ORDER BY e.is_active DESC, e.full_name ASC
    `;
    return rows.map(mapRow);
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

  async findById(employeeId: number): Promise<EmployeeEntity | null> {
    const rows = await prisma.$queryRaw<any[]>`
      SELECT
        e.employee_id AS employeeId,
        e.shop_id AS shopId,
        e.full_name AS fullName,
        e.full_name_en AS fullNameEn,
        e.gender,
        e.phone,
        e.email,
        e.position,
        e.duty,
        e.base_salary AS baseSalary,
        e.hired_at AS hiredAt,
        e.id_card_no AS idCardNo,
        e.bank_account AS bankAccount,
        e.province,
        e.district,
        e.village,
        e.address,
        e.is_active AS isActive,
        e.created_at AS createdAt,
        e.updated_at AS updatedAt,
        u.user_id AS userId,
        u.username,
        u.role AS userRole,
        u.is_active AS userActive
      FROM employees e
      LEFT JOIN users u ON u.employee_id = e.employee_id
      WHERE e.employee_id = ${employeeId}
      LIMIT 1
    `;
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async create(data: CreateEmployeeInput): Promise<EmployeeEntity> {
    const created = await prisma.employee.create({
      data: {
        fullName: data.fullName,
        phone: data.phone || null,
        position: data.position || null,
        shopId: data.shopId ?? null,
      },
      select: { employeeId: true },
    });
    await prisma.$executeRaw`
      UPDATE employees
      SET
        full_name_en = ${data.fullNameEn || null},
        gender = ${data.gender || null},
        email = ${data.email || null},
        duty = ${data.duty || null},
        base_salary = ${data.baseSalary ?? null},
        hired_at = ${data.hiredAt ? new Date(`${data.hiredAt}T00:00:00Z`) : null},
        id_card_no = ${data.idCardNo || null},
        bank_account = ${data.bankAccount || null},
        province = ${data.province || null},
        district = ${data.district || null},
        village = ${data.village || null},
        address = ${data.address || null}
      WHERE employee_id = ${created.employeeId}
    `;
    return (await this.findById(created.employeeId))!;
  }

  async update(employeeId: number, data: UpdateEmployeeInput): Promise<EmployeeEntity> {
    const cur = await this.findById(employeeId);
    if (!cur) throw new Error('Employee not found');
    const next = {
      fullName: data.fullName !== undefined ? data.fullName : cur.fullName,
      fullNameEn: data.fullNameEn !== undefined ? data.fullNameEn || null : cur.fullNameEn,
      gender: data.gender !== undefined ? data.gender || null : cur.gender,
      phone: data.phone !== undefined ? data.phone || null : cur.phone,
      email: data.email !== undefined ? data.email || null : cur.email,
      position: data.position !== undefined ? data.position || null : cur.position,
      duty: data.duty !== undefined ? data.duty || null : cur.duty,
      baseSalary: data.baseSalary !== undefined ? data.baseSalary : cur.baseSalary,
      hiredAt: data.hiredAt !== undefined ? data.hiredAt || null : cur.hiredAt,
      idCardNo: data.idCardNo !== undefined ? data.idCardNo || null : cur.idCardNo,
      bankAccount: data.bankAccount !== undefined ? data.bankAccount || null : cur.bankAccount,
      province: data.province !== undefined ? data.province || null : cur.province,
      district: data.district !== undefined ? data.district || null : cur.district,
      village: data.village !== undefined ? data.village || null : cur.village,
      address: data.address !== undefined ? data.address || null : cur.address,
      isActive: data.isActive !== undefined ? data.isActive : cur.isActive,
    };
    await prisma.$executeRaw`
      UPDATE employees
      SET
        full_name = ${next.fullName},
        full_name_en = ${next.fullNameEn},
        gender = ${next.gender},
        phone = ${next.phone},
        email = ${next.email},
        position = ${next.position},
        duty = ${next.duty},
        base_salary = ${next.baseSalary ?? null},
        hired_at = ${next.hiredAt ? new Date(`${next.hiredAt}T00:00:00Z`) : null},
        id_card_no = ${next.idCardNo},
        bank_account = ${next.bankAccount},
        province = ${next.province},
        district = ${next.district},
        village = ${next.village},
        address = ${next.address},
        is_active = ${next.isActive},
        updated_at = NOW()
      WHERE employee_id = ${employeeId}
    `;
    return (await this.findById(employeeId))!;
  }
}

export default new PrismaEmployeeRepository();
