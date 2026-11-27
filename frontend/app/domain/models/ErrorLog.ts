/** One kind of error and how often it happened (server failures and browser crashes). */
export interface ErrorLog {
  errorId: number;
  source: 'server' | 'browser';
  message: string;
  stack: string | null;
  path: string | null;
  method: string | null;
  statusCode: number | null;
  userId: number | null;
  userAgent: string | null;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  /** Marked fixed; it opens again if it comes back. */
  resolvedAt: string | null;
}

export type ErrorStatusFilter = 'open' | 'resolved' | 'all';
