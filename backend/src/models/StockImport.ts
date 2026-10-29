import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne } from "typeorm";
import { Product } from "./Product";
import { User } from "./User";

export enum ImportStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected"
}

@Entity()
export class StockImport {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Product)
  product!: Product;

  @Column({ type: "int" })
  qty!: number;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true })
  cost_per_unit!: number;

  @Column({
    type: "enum",
    enum: ImportStatus,
    default: ImportStatus.PENDING
  })
  status!: ImportStatus;

  @ManyToOne(() => User)
  created_by!: User;

  @ManyToOne(() => User, { nullable: true })
  approved_by!: User;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @Column({ type: "text", nullable: true })
  note!: string;
}
