import { UserRole } from "../models/User";

export interface RegisterDTO {
  username: string;
  password?: string;
  phone: string;
  addressDetail: string;
  province: string;
  district: string;
  subDistrict?: string;
  zipcode?: string;
}

export interface LoginDTO {
  username: string;
  password?: string;
}

export interface UserResponseViewModel {
  id: number;
  username: string;
  role: UserRole;
  token?: string;
}
