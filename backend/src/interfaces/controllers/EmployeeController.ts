import employeeRepository from '../../infrastructure/repositories/EmployeeRepository';
import { notFound } from '../../domain/errors';
import { audit, idParam } from './http';

class EmployeeController {
  async list(req: any, res: any, next: any) {
    try {
      const includeInactive = req.query.all !== '0';
      const employees = await employeeRepository.list(includeInactive);
      res.json({ success: true, data: { employees } });
    } catch (error) {
      next(error);
    }
  }

  async listAvailable(_req: any, res: any, next: any) {
    try {
      const employees = await employeeRepository.listAvailable();
      res.json({ success: true, data: { employees } });
    } catch (error) {
      next(error);
    }
  }

  async create(req: any, res: any, next: any) {
    try {
      const employee = await employeeRepository.create(req.body);
      audit(req, 'create', 'employee', employee.employeeId, { fullName: employee.fullName, position: employee.position });
      res.status(201).json({ success: true, data: { employee } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const employeeId = idParam(req.params.id);
      if (!(await employeeRepository.findById(employeeId))) throw notFound('Employee not found');
      const employee = await employeeRepository.update(employeeId, req.body);
      audit(req, 'update', 'employee', employeeId, req.body);
      res.json({ success: true, data: { employee } });
    } catch (error) {
      next(error);
    }
  }
}

export default new EmployeeController();
