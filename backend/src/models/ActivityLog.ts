import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from "typeorm";

export enum ActivityAction {
  LOGIN_SUCCESS = "LOGIN_SUCCESS",
  LOGIN_FAILED = "LOGIN_FAILED",
  LOGOUT = "LOGOUT",
}

@Entity()
export class ActivityLog {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "enum", enum: ActivityAction })
  @Index()
  action!: ActivityAction;

  @Column({ nullable: true })
  @Index()
  user_id!: number;

  @Column({ nullable: true })
  username_attempt!: string; // Useful for failed logins

  @Column({ nullable: true })
  ip_address!: string;

  @CreateDateColumn()
  timestamp!: Date;
}
