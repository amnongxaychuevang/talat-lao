import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany } from "typeorm";
import { User } from "./User";
import { OrderItem } from "./OrderItem";

export enum OrderStatus {
  PENDING_PAYMENT = "pending_payment",
  PAID = "paid",
  CONFIRMED = "confirmed",
  PACKED = "packed",
  SHIPPED = "shipped",
  PACK_FAILED = "pack_failed",
  CANCELLED = "cancelled"
}

export enum Courier {
  JT = "jt",
  FLASH = "flash",
  KERRY = "kerry"
}

@Entity()
export class Order {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  order_no!: string;

  // Can be null if guest checkout
  @ManyToOne(() => User, { nullable: true })
  customer!: User;

  @Column({
    type: "enum",
    enum: OrderStatus,
    default: OrderStatus.PENDING_PAYMENT
  })
  status!: OrderStatus;

  @Column()
  shipping_address!: string;

  @Column({
    type: "enum",
    enum: Courier
  })
  courier!: Courier;

  @Column({ nullable: true })
  tracking_no!: string;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  shipping_cost!: number;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  total_amount!: number;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  discount!: number;

  @Column({ type: "text", nullable: true })
  note!: string;

  @Column({ nullable: true })
  slip_image_url!: string;

  @Column({ default: false })
  slip_verified!: boolean;

  @Column({ nullable: true })
  payment_reference!: string;

  @OneToMany(() => OrderItem, item => item.order)
  items!: OrderItem[];

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}
