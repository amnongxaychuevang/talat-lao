import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from "typeorm";
import { Order } from "./Order";
import { Product } from "./Product";

export enum OrderItemStatus {
  NORMAL = "normal",
  FREEBIE = "freebie",
  CLAIM = "claim"
}

@Entity()
export class OrderItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Order, order => order.items)
  order!: Order;

  @ManyToOne(() => Product)
  product!: Product;

  @Column({ type: "int" })
  qty!: number;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  unit_price!: number;

  @Column({
    type: "enum",
    enum: OrderItemStatus,
    default: OrderItemStatus.NORMAL
  })
  status!: OrderItemStatus;
}
