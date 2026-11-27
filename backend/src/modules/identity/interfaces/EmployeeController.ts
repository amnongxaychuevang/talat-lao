import employeeRepo from '../infrastructure/PrismaEmployeeRepository';
import { CreateEmployeeUseCase } from '../application/CreateEmployeeUseCase';
import { UpdateEmployeeUseCase } from '../application/UpdateEmployeeUseCase';
import { notFound } from '../../../domain/errors';
import { audit, idParam, requireShopId, shopIdOf } from '../../../interfaces/controllers/http';

const createEmployee = new CreateEmployeeUseCase(employeeRepo);
const updateEmployee = new UpdateEmployeeUseCase(employeeRepo);

export class EmployeeController {
  async list(req: any, res: any, next: any) {
    try {
      const includeInactive = req.query.all !== '0';
      const employees = await employeeRepo.list(includeInactive, shopIdOf(req));
      res.json({ success: true, data: { employees } });
    } catch (error) {
      next(error);
    }
  }

  async listAvailable(req: any, res: any, next: any) {
    try {
      const employees = await employeeRepo.listAvailable(shopIdOf(req));
      res.json({ success: true, data: { employees } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const employee = await createEmployee.execute({ ...req.body, shopId: requireShopId(req) });
      audit(req, 'create', 'employee', employee.employeeId, { fullName: employee.fullName, position: employee.position });
      res.status(201).json({ success: true, data: { employee } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const employeeId = idParam(req.params.id);
      const before = await employeeRepo.findById(employeeId);
      const sid = shopIdOf(req);
      if (!before || (sid && before.shopId !== sid)) throw notFound('Employee not found');
      const employee = await updateEmployee.execute(employeeId, req.body);
      audit(req, 'update', 'employee', employeeId, req.body);
      res.json({ success: true, data: { employee } });
    } catch (error) {
      next(error);
    }
  }
}

export default new EmployeeController();
