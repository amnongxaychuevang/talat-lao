import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from "typeorm";

@Entity()
export class Product {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  sku!: string;

  @Column()
  name!: string;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  standard_price!: number;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  cost_price!: number;

  @Column({ type: "int", default: 0 })
  stock_qty!: number;

  @Column({ nullable: true })
  category!: string;

  @Column({ nullable: true })
  color!: string;

  @Column({ nullable: true })
  size!: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}
