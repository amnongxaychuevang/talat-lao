import { Request, Response } from "express";

export const getSalesReport = async (req: Request, res: Response) => {
  try {
    // In the future, this will run actual aggregation queries on the Orders table
    res.status(200).json({
      success: true,
      data: {
        totalRevenue: "145,200",
        totalOrders: "342",
        avgOrderValue: "424"
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStockReport = async (req: Request, res: Response) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        totalValue: "320,500",
        totalItems: "4,231",
        lowStockAlerts: "12"
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getExpensesReport = async (req: Request, res: Response) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        totalExpenses: "45,200",
        highestCategory: "Utilities"
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getProfitLossReport = async (req: Request, res: Response) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        grossRevenue: "145,200",
        totalCosts: "98,500",
        netProfit: "46,700"
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getTopProductsReport = async (req: Request, res: Response) => {
  try {
    res.status(200).json({
      success: true,
      data: [] // mock empty array for top products
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getCustomersReport = async (req: Request, res: Response) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        newCustomers: "45",
        totalCustomers: "1,204"
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
