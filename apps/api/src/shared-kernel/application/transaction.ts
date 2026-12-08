export const TRANSACTION = Symbol('TransactionRunner');

export interface TransactionRunner {
  /** Runs fn in a database transaction; nested calls join the outer one. */
  run<T>(fn: () => Promise<T>): Promise<T>;
}
