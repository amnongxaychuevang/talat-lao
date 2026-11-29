// The known starting data of every API test run (see globalSetup.ts).
export const FIXTURE = {
  password: 'Test-pass-123',
  users: {
    t_admin: 'admin',
    t_employee: 'employee',
    t_pack: 'pack_team',
    t_customer: 'customer',
    // Second shop's team: a customer account that owns shop 2, and a sales-desk account working there.
    t_owner2: 'customer',
    t_staff2: 'employee',
  },
  // Shop 1 sells the products below; shop 2 has its own small catalogue (shop2Products).
  shops: [
    { slug: 'test-shop', name: 'ຮ້ານທົດສອບ', members: [['t_employee', 'staff'], ['t_pack', 'pack_team']] },
    { slug: 'second-shop', name: 'ຮ້ານທີສອງ', members: [['t_owner2', 'owner'], ['t_staff2', 'staff']] },
  ],
  shop2Products: [
    { sku: 'S2-MUG', name: 'ຈອກ', nameEn: 'Mug', standardPrice: 40000, costPrice: 15000, stockQty: 200 },
  ],
  products: [
    // Plenty of stock: tests read stock before and after, so they do not depend on each other.
    { sku: 'TEE-BLK-M', name: 'ເສື້ອຢືດ', nameEn: 'T-shirt', color: 'ດຳ', colorEn: 'Black', size: 'M', standardPrice: 100000, costPrice: 60000, stockQty: 500 },
    { sku: 'TEE-WHT-M', name: 'ເສື້ອຢືດ', nameEn: 'T-shirt', color: 'ຂາວ', colorEn: 'White', size: 'M', standardPrice: 120000, costPrice: 70000, stockQty: 500 },
    { sku: 'CAP-01', name: 'ໝວກ', nameEn: 'Cap', standardPrice: 50000, costPrice: 20000, stockQty: 500, barcode: '8850000000001' },
    { sku: 'SOLD-OUT', name: 'ກະເປົາ', nameEn: 'Bag', standardPrice: 300000, costPrice: 150000, stockQty: 0 },
  ],
  shippingRates: [
    { courier: 'anousith', label: 'Anousith Express', baseFee: 25000, extraPerItem: 5000, codEnabled: true, codFee: 10000, isActive: true, sortOrder: 1 },
    { courier: 'hal', label: 'HAL Express', baseFee: 25000, extraPerItem: 0, codEnabled: false, codFee: 0, isActive: true, sortOrder: 2 },
    { courier: 'mixay', label: 'Mixay Express', baseFee: 20000, extraPerItem: 0, isActive: true, sortOrder: 3 },
    { courier: 'pickup', label: 'Pick up at shop', baseFee: 0, extraPerItem: 0, isActive: true, sortOrder: 4 },
  ],
} as const;
