import { User } from "../../domain/entities/User";

export class UserViewModel {
  id!: number;
  username!: string;
  role!: string;
  status!: string;

  static fromDomain(user: User): UserViewModel {
    const vm = new UserViewModel();
    vm.id = user.id!;
    vm.username = user.username;
    vm.role = user.role;
    vm.status = user.status;
    return vm;
  }
}
