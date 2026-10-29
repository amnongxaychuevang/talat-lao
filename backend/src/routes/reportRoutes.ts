import { Router } from "express";
import {
  getSalesReport,
  getStockReport,
  getExpensesReport,
  getProfitLossReport,
  getTopProductsReport,
  getCustomersReport
} from "../controllers/ReportController";

const router = Router();

// In a real application, you might want to add authentication middleware here:
// import { authMiddleware } from "../middleware/authMiddleware";
// router.use(authMiddleware);

router.get("/sales", getSalesReport);
router.get("/stock", getStockReport);
router.get("/expenses", getExpensesReport);
router.get("/profit-loss", getProfitLossReport);
router.get("/top-products", getTopProductsReport);
router.get("/customers", getCustomersReport);

export default router;
