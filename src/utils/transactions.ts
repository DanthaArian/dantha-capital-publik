import { Transaction } from '../types';

export function isInternalTransfer(transaction: Pick<Transaction, 'category'>): boolean {
  return transaction.category === 'transfer';
}

export function isTransactionLocked(
  transaction: Pick<Transaction, 'bucket_type' | 'is_locked' | 'category'>,
): boolean {
  return isInternalTransfer(transaction) || transaction.is_locked || transaction.bucket_type === 'INVESTMENT';
}
