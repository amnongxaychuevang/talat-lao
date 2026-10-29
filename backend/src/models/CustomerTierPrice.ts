import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, UpdateDateColumn } from "typeorm";
import { User } from "./User";
import { Product } from "./Product";

@Entity()
export class CustomerTierPrice {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => User)
  customer!: User;

  @ManyToOne(() => Product)
  product!: Product;

  @Column({ type: "int" })
  min_qty!: number;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  special_price!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}
