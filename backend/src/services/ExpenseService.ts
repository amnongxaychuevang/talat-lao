import { AppDataSource } from "../data-source";
import { Expense, ExpenseStatus } from "../models/Expense";
import { User, UserRole } from "../models/User";

export interface CreateExpenseDTO {
    title: string;
    amount: number;
    note?: string;
}

export class ExpenseService {
    private expenseRepository = AppDataSource.getRepository(Expense);
    private userRepository = AppDataSource.getRepository(User);

    async getAllExpenses(userRole: string) {
        if (userRole !== UserRole.ADMIN && userRole !== UserRole.EMPLOYEE) {
            throw new Error("Unauthorized");
        }
        return await this.expenseRepository.find({
            relations: { created_by: true, approved_by: true },
            order: { created_at: "DESC" }
        });
    }

    async createExpense(dto: CreateExpenseDTO, userId: number, userRole: string) {
        if (userRole !== UserRole.ADMIN && userRole !== UserRole.EMPLOYEE) {
            throw new Error("Unauthorized");
        }

        const user = await this.userRepository.findOne({ where: { id: userId } });
        if (!user) throw new Error("User not found");

        const expense = new Expense();
        expense.title = dto.title;
        expense.amount = dto.amount;
        expense.note = dto.note || "";
        expense.created_by = user;

        if (userRole === UserRole.ADMIN) {
            expense.status = ExpenseStatus.APPROVED;
            expense.approved_by = user;
        } else {
            expense.status = ExpenseStatus.PENDING;
        }

        return await this.expenseRepository.save(expense);
    }

    async approveExpense(expenseId: number, adminId: number, userRole: string) {
        if (userRole !== UserRole.ADMIN) {
            throw new Error("Only administrators can approve expenses");
        }

        const expense = await this.expenseRepository.findOne({ where: { id: expenseId } });
        if (!expense) throw new Error("Expense not found");

        if (expense.status !== ExpenseStatus.PENDING) {
            throw new Error("Expense is not pending");
        }

        const admin = await this.userRepository.findOne({ where: { id: adminId } });
        if (!admin) throw new Error("Admin not found");

        expense.status = ExpenseStatus.APPROVED;
        expense.approved_by = admin;

        return await this.expenseRepository.save(expense);
    }

    async rejectExpense(expenseId: number, adminId: number, userRole: string) {
        if (userRole !== UserRole.ADMIN) {
            throw new Error("Only administrators can reject expenses");
        }

        const expense = await this.expenseRepository.findOne({ where: { id: expenseId } });
        if (!expense) throw new Error("Expense not found");

        if (expense.status !== ExpenseStatus.PENDING) {
            throw new Error("Expense is not pending");
        }

        const admin = await this.userRepository.findOne({ where: { id: adminId } });
        if (!admin) throw new Error("Admin not found");

        expense.status = ExpenseStatus.REJECTED;
        expense.approved_by = admin;

        return await this.expenseRepository.save(expense);
    }
}
