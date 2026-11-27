/** Who the shop buys from. */
export interface Supplier {
  supplierId: number;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  note: string | null;
  isActive: boolean;
  /** How many purchase orders / receiving bills (list only). */
  purchaseOrders?: number;
  stockImports?: number;
}

export type SupplierInput = Partial<Omit<Supplier, 'supplierId' | 'purchaseOrders' | 'stockImports'>> & { name?: string };

export type PurchaseOrderStatus = 'draft' | 'sent' | 'received' | 'cancelled';
export const PO_STATUSES: PurchaseOrderStatus[] = ['draft', 'sent', 'received', 'cancelled'];

/** Same rules as the server (domain/purchaseOrders.ts). */
export const poEditable = (s: PurchaseOrderStatus) => s === 'draft';
export const poMaySend = (s: PurchaseOrderStatus) => s === 'draft';
export const poMayReceive = (s: PurchaseOrderStatus) => s === 'draft' || s === 'sent';
export const poMayCancel = (s: PurchaseOrderStatus) => s === 'draft' || s === 'sent';

export interface PurchaseOrderItem {
  itemId: number;
  productId: number;
  sku: string;
  name: string;
  color: string | null;
  size: string | null;
  qty: number;
  /** Admin only. */
  costPerUnit?: number;
}

export interface PurchaseOrder {
  poId: number;
  poNo: string;
  status: PurchaseOrderStatus;
  expectedAt: string | null;
  note: string | null;
  supplier: { supplierId: number; name: string; phone: string | null; contactName: string | null; address: string | null };
  sentAt: string | null;
  receivedAt: string | null;
  createdAt: string;
  totalCost?: number;
  totalQty: number;
  items: PurchaseOrderItem[];
  stockImports: { importId: number; importNo: string; status: string }[];
}

export interface PurchaseOrderInput {
  supplierId: number;
  items: { productId: number; qty: number; costPerUnit?: number }[];
  expectedAt?: string | null;
  note?: string;
}
