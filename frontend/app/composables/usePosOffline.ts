import type { Courier, Product, ShippingRate } from '../domain/models/Catalog';

export interface PosDraftState {
  lines: { product: Product; qty: number }[];
  form: {
    courier: Courier;
    recipientName: string;
    contactPhone: string;
    shippingAddress: string;
    destinationBranch: string;
    discount: number;
    staffNote: string;
    paid: boolean;
    cod: boolean;
  };
  updatedAt: number;
}

export interface OfflinePosOrderPayload {
  customerId?: number;
  items: { productId: number; qty: number }[];
  courier: Courier;
  recipientName?: string;
  contactPhone?: string;
  shippingAddress?: string;
  destinationBranch?: string;
  discount: number;
  staffNote?: string;
  paid: boolean;
  paymentMethod: 'cod' | 'transfer';
}

export interface OfflinePosOrder {
  id: string;
  createdAt: string;
  total: number;
  pieces: number;
  recipientName?: string;
  payload: OfflinePosOrderPayload;
}

const DB_NAME = 'khaidee_pos_offline';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_PRODUCTS = 'products';
const STORE_QUEUE = 'queue';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openPosDb(): Promise<IDBDatabase | null> {
  if (!import.meta.client || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META);
        }
        if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
          db.createObjectStore(STORE_PRODUCTS, { keyPath: 'productId' });
        }
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function getMeta<T>(key: string): Promise<T | null> {
  const db = await openPosDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function setMeta<T>(key: string, value: T): Promise<void> {
  const db = await openPosDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put(JSON.parse(JSON.stringify(value)), key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteMeta(key: string): Promise<void> {
  const db = await openPosDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function savePosDraft(draft: PosDraftState): Promise<void> {
  await setMeta('draft', draft);
}

export async function loadPosDraft(): Promise<PosDraftState | null> {
  return getMeta<PosDraftState>('draft');
}

export async function clearPosDraft(): Promise<void> {
  await deleteMeta('draft');
}

export async function cachePosRates(rates: ShippingRate[]): Promise<void> {
  await setMeta('rates', rates);
}

export async function loadCachedPosRates(): Promise<ShippingRate[]> {
  return (await getMeta<ShippingRate[]>('rates')) ?? [];
}

export async function cachePosProducts(products: Product[]): Promise<void> {
  const db = await openPosDb();
  if (!db || !products.length) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
      const store = tx.objectStore(STORE_PRODUCTS);
      const plain = JSON.parse(JSON.stringify(products)) as Product[];
      for (const p of plain) {
        if (p && typeof p.productId === 'number') {
          store.put(p);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getAllCachedPosProducts(): Promise<Product[]> {
  const db = await openPosDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PRODUCTS, 'readonly');
      const req = tx.objectStore(STORE_PRODUCTS).getAll();
      req.onsuccess = () => resolve((req.result as Product[]) ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function searchCachedPosProducts(query: string, limit = 15): Promise<Product[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const all = await getAllCachedPosProducts();
  return all
    .filter(
      (p) =>
        p.sku?.toLowerCase().includes(q) ||
        p.name?.toLowerCase().includes(q) ||
        p.nameEn?.toLowerCase().includes(q) ||
        p.barcode?.toLowerCase() === q,
    )
    .slice(0, limit);
}

export async function lookupCachedPosProduct(code: string): Promise<Product | null> {
  const q = code.trim().toLowerCase();
  if (!q) return null;
  const all = await getAllCachedPosProducts();
  return (
    all.find((p) => p.barcode?.toLowerCase() === q || p.sku?.toLowerCase() === q) ?? null
  );
}

export async function enqueueOfflinePosOrder(order: OfflinePosOrder): Promise<void> {
  const db = await openPosDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).put(JSON.parse(JSON.stringify(order)));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listOfflinePosOrders(): Promise<OfflinePosOrder[]> {
  const db = await openPosDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => {
        const list = ((req.result as OfflinePosOrder[]) ?? []).sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt),
        );
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function removeOfflinePosOrder(id: string): Promise<void> {
  const db = await openPosDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
