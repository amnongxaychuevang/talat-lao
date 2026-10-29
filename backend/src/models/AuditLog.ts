import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from "typeorm";

@Entity()
export class AuditLog {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  @Index()
  action!: string; // e.g. "UPDATE_PRICE", "DELETE_PRODUCT", "APPROVE_EXPENSE"

  @Column()
  table_name!: string;

  @Column()
  record_id!: string;

  @Column({ type: "json", nullable: true })
  old_value!: any;

  @Column({ type: "json", nullable: true })
  new_value!: any;

  @Column({ nullable: true })
  @Index()
  user_id!: number; // Who performed the action

  @CreateDateColumn()
  created_at!: Date;
}
