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
  phone: string | null;
  position: string | null;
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
  phone?: string | null;
  position?: string | null;
}

export interface UpdateEmployeeInput {
  fullName?: string;
  phone?: string | null;
  position?: string | null;
  isActive?: boolean;
}

export interface IEmployeeRepository {
  list(includeInactive?: boolean, shopId?: number): Promise<EmployeeEntity[]>;
  listAvailable(shopId?: number): Promise<AvailableEmployeeDTO[]>;
  findById(employeeId: number): Promise<EmployeeEntity | null>;
  create(data: CreateEmployeeInput): Promise<EmployeeEntity>;
  update(employeeId: number, data: UpdateEmployeeInput): Promise<EmployeeEntity>;
}
