export interface EmployeeLinkedUser {
  userId: number;
  username: string;
  role: string;
  isActive: boolean;
}

export interface EmployeeEntity {
  employeeId: number;
  shopId?: number | null;
  fullName: string;
  fullNameEn?: string | null;
  gender?: string | null;
  phone: string | null;
  email?: string | null;
  position: string | null;
  duty?: string | null;
  baseSalary?: number | null;
  hiredAt?: string | null;
  idCardNo?: string | null;
  bankAccount?: string | null;
  province?: string | null;
  district?: string | null;
  village?: string | null;
  address?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date | null;
  user: EmployeeLinkedUser | null;
}

export interface AvailableEmployeeDTO {
  employeeId: number;
  fullName: string;
  phone: string | null;
  position: string | null;
}

export interface CreateEmployeeInput {
  shopId?: number;
  fullName: string;
  fullNameEn?: string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  position?: string | null;
  duty?: string | null;
  baseSalary?: number | null;
  hiredAt?: string | null;
  idCardNo?: string | null;
  bankAccount?: string | null;
  province?: string | null;
  district?: string | null;
  village?: string | null;
  address?: string | null;
}

export interface UpdateEmployeeInput extends Partial<CreateEmployeeInput> {
  isActive?: boolean;
}

export interface IEmployeeRepository {
  list(includeInactive?: boolean, shopId?: number): Promise<EmployeeEntity[]>;
  listAvailable(shopId?: number): Promise<AvailableEmployeeDTO[]>;
  findById(employeeId: number): Promise<EmployeeEntity | null>;
  create(data: CreateEmployeeInput): Promise<EmployeeEntity>;
  update(employeeId: number, data: UpdateEmployeeInput): Promise<EmployeeEntity>;
}
