const API_BASE_URL = 'http://localhost:4000/api/dashboard';

const getHeaders = () => {
  const token = useCookie('auth_token').value;
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};

export interface DashboardStats {
  totalCustomers: number;
  newCustomers: number;
  totalOrders: number;
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  grossMargin: number;
  totalExpenses: number;
  netProfit: number;
  stockValue: number;
  stockAlerts: {
    id: number;
    name: string;
    sku: string;
    color: string;
    size: string;
    stock_qty: number;
    status: 'out_of_stock' | 'low_stock';
  }[];
  topProducts: {
    rank: number;
    id: number;
    name: string;
    sku: string;
    totalQty: number;
    totalRevenue: number;
  }[];
}

export const getDashboardStats = async (): Promise<DashboardStats> => {
  const res = await fetch(`${API_BASE_URL}/stats`, { headers: getHeaders() });
  const data = await res.json();
  if (!data.success) throw new Error(data.message);
  return data.data;
};
