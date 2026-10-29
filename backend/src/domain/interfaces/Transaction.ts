/**
 * An open database transaction, passed back into repository calls so they all
 * commit or roll back together. The domain only hands it around; what it is
 * (a Prisma transaction client) is the infrastructure's business.
 */
export type Tx = unknown;

export interface ITransactional {
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}
