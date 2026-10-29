// Envelope every endpoint returns: { success, data, message? }.
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

// Paginated list payload, e.g. Paged<'orders', Order> = { orders: Order[]; total; page; limit }.
export type Paged<K extends string, T> = { [P in K]: T[] } & { total: number; page: number; limit: number };

export interface ListParams {
  search?: string;
  page?: number;
  limit?: number;
  [key: string]: string | number | boolean | null | undefined;
}
