import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn } from "typeorm";
import { User } from "./User";

@Entity()
export class CustomerProfile {
  @PrimaryGeneratedColumn()
  id!: number;

  @OneToOne(() => User, user => user.profile)
  @JoinColumn()
  user!: User;

  @Column({ nullable: true })
  phone!: string;

  @Column({ type: "text", nullable: true })
  address_detail!: string;

  @Column({ nullable: true })
  default_province!: string;

  @Column({ nullable: true })
  default_district!: string;

  @Column({ nullable: true })
  default_sub_district!: string;

  @Column({ nullable: true })
  zipcode!: string;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  total_purchase_volume!: number;
}
