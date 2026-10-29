import crypto from 'crypto';
import prisma from '../database/PrismaClient';
import { fail, notFound } from '../../domain/errors';

const include = {
  creator: { select: { userId: true, username: true } },
  approver: { select: { userId: true, username: true } },
} as const;

const toView = (e: any) => ({ ...e, amount: Number(e.amount) });

class ExpenseRepository {
  private generateExpenseNo() {
    const stamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(2, 14);
    return `EX${stamp}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  async list({ search = '', status, category, page = 1, limit = 20 }: { search?: string; status?: string; category?: string; page?: number; limit?: number } = {}) {
    const where: any = {};
    if (status) where.status = status;
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { expenseNo: { contains: search } },
        { title: { contains: search } },
        { note: { contains: search } },
      ];
    }
    const [rows, total] = await Promise.all([
      prisma.expense.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' }, include }),
      prisma.expense.count({ where }),
    ]);
    return { expenses: rows.map(toView), total, page, limit };
  }

  // Admin's own expenses are approved at once; employee expenses wait for an admin.
  async create(data: { title: string; amount: number; category: string; note?: string }, createdBy: number, autoApprove: boolean) {
    const row = await prisma.expense.create({
      data: {
        expenseNo: this.generateExpenseNo(),
        title: data.title,
        amount: data.amount,
        category: data.category as any,
        note: data.note || null,
        createdBy,
        ...(autoApprove ? { status: 'approved', approvedBy: createdBy, approvedAt: new Date() } : {}),
      },
      include,
    });
    return toView(row);
  }

  async decide(expenseId: number, status: 'approved' | 'rejected', adminId: number) {
    const res = await prisma.expense.updateMany({
      where: { expenseId, status: 'pending' },
      data: { status, approvedBy: adminId, approvedAt: new Date() },
    });
    if (res.count === 0) {
      const exists = await prisma.expense.count({ where: { expenseId } });
      throw exists ? fail('Expense is not pending', 409) : notFound('Expense not found');
    }
    return toView(await prisma.expense.findUniqueOrThrow({ where: { expenseId }, include }));
  }
}

export default new ExpenseRepository();
