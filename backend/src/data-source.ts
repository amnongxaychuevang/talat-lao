import "reflect-metadata";
import { DataSource } from "typeorm";
import { User } from "./models/User";
import { CustomerProfile } from "./models/CustomerProfile";
import { Product } from "./models/Product";
import { CustomerTierPrice } from "./models/CustomerTierPrice";
import { Order } from "./models/Order";
import { OrderItem } from "./models/OrderItem";
import { StockImport } from "./models/StockImport";
import { Expense } from "./models/Expense";
import { AuditLog } from "./models/AuditLog";
import { ActivityLog } from "./models/ActivityLog";
import { AuditSubscriber } from "./models/AuditSubscriber";
import * as dotenv from "dotenv";

dotenv.config();

export const AppDataSource = new DataSource({
  type: "mysql",
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "3306"),
  username: process.env.DB_USERNAME || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_DATABASE || "super_ecommerce",
  synchronize: true, // Auto-create tables (dev only)
  logging: false,
  entities: [
    User,
    CustomerProfile,
    Product,
    CustomerTierPrice,
    Order,
    OrderItem,
    StockImport,
    Expense,
    AuditLog,
    ActivityLog
  ],
  migrations: [],
  subscribers: [AuditSubscriber],
});
