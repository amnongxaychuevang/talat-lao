import { isAdmin } from '../../domain/roles';

// Stock bills show money (cost, value) only to the admin.

// Receiving bills.
export function presentStockImport(row: any, role: string) {
  const admin = isAdmin(role);
  return {
    importId: row.importId,
    importNo: row.importNo,
    status: row.status,
    note: row.note,
    supplier: row.supplier ? { supplierId: row.supplier.supplierId, name: row.supplier.name } : null,
    purchaseOrder: row.purchaseOrder ? { poId: row.purchaseOrder.poId, poNo: row.purchaseOrder.poNo } : null,
    createdBy: row.creator?.username ?? null,
    approvedBy: row.approver?.username ?? null,
    approvedAt: row.approvedAt,
    createdAt: row.createdAt,
    totalQty: row.items.reduce((t: number, i: any) => t + i.qty, 0),
    ...(admin ? { totalCost: Number(row.totalCost) } : {}),
    items: row.items.map((i: any) => ({
      itemId: i.itemId,
      productId: i.productId,
      sku: i.product.sku,
      name: i.product.name,
      qty: i.qty,
      tracksExpiry: !!i.product.tracksExpiry,
      lotNo: i.lotNo ?? null,
      expiryDate: i.expiryDate ? new Date(i.expiryDate).toISOString().slice(0, 10) : null,
      ...(admin ? { costPerUnit: Number(i.costPerUnit), currentCost: Number(i.product.costPrice) } : {}),
    })),
  };
}

// Damaged, lost or miscounted pieces.
export function presentStockAdjustment(row: any, role: string) {
  const admin = isAdmin(role);
  return {
    adjustmentId: row.adjustmentId,
    adjustmentNo: row.adjustmentNo,
    reason: row.reason,
    status: row.status,
    note: row.note,
    createdBy: row.creator?.username ?? null,
    approvedBy: row.approver?.username ?? null,
    approvedAt: row.approvedAt,
    createdAt: row.createdAt,
    ...(admin ? { totalValue: Number(row.totalValue) } : {}),
    items: row.items.map((i: any) => ({
      itemId: i.itemId,
      productId: i.productId,
      sku: i.product.sku,
      name: i.product.name,
      qtyChange: i.qtyChange,
      stockQty: i.product.stockQty,
      ...(admin ? { costPerUnit: Number(row.status === 'approved' ? i.costPerUnit : i.product.costPrice) } : {}),
    })),
  };
}
