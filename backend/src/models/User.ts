import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToOne } from "typeorm";
import { CustomerProfile } from "./CustomerProfile";

export enum UserRole {
  ADMIN = "admin",
  EMPLOYEE = "employee",
  PACK_TEAM = "pack_team",
  CUSTOMER = "customer"
}

export enum UserStatus {
  ACTIVE = "active",
  BANNED = "banned"
}

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  username!: string;

  @Column()
  password_hash!: string;

  @Column({
    type: "enum",
    enum: UserRole,
    default: UserRole.CUSTOMER
  })
  role!: UserRole;

  @Column({
    type: "enum",
    enum: UserStatus,
    default: UserStatus.ACTIVE
  })
  status!: UserStatus;

  @OneToOne(() => CustomerProfile, profile => profile.user)
  profile!: CustomerProfile;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}
