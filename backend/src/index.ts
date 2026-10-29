import express from "express";
import cors from "cors";
import { AppDataSource } from "./data-source";
import * as dotenv from "dotenv";
import authRoutes from "./routes/authRoutes";
import productRoutes from "./routes/productRoutes";
import orderRoutes from "./routes/orderRoutes";
import pricingRoutes from "./routes/pricingRoutes";
import stockRoutes from "./routes/stockRoutes";
import expenseRoutes from "./routes/expenseRoutes";
import stockImportRoutes from "./routes/stockImportRoutes";
import customerRoutes from "./routes/customerRoutes";
import dashboardRoutes from "./routes/dashboardRoutes";
import logRoutes from "./routes/logRoutes";
import reportRoutes from "./routes/reportRoutes";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());


AppDataSource.initialize()
  .then(() => {
    console.log("Data Source has been initialized!");

    // Example Route
    app.get("/", (req, res) => {
      res.send("Super Ecommerce API is running with Clean Architecture & MVVM");
    });

    app.use("/api/auth", authRoutes);
    app.use("/api/products", productRoutes);
    app.use("/api/orders", orderRoutes);
    app.use("/api/pricing", pricingRoutes);
    app.use("/api/stock", stockRoutes);
    app.use("/api/stock-imports", stockImportRoutes);
    app.use("/api/customers", customerRoutes);
    app.use("/api/expenses", expenseRoutes);
    app.use("/api/dashboard", dashboardRoutes);
    app.use("/api/logs", logRoutes);
    app.use("/api/reports", reportRoutes);

    const PORT = process.env.PORT || 4000;
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Error during Data Source initialization", err);
  });
