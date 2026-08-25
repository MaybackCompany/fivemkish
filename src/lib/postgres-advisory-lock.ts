import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

const TRANSACTION_OPTIONS = { maxWait: 15_000, timeout: 120_000 } as const;

export async function acquirePostgresAdvisoryTransactionLock(
  tx: Prisma.TransactionClient,
  lockKey: string,
): Promise<void> {
  await tx.$queryRaw`
    SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0::bigint))
  `;
}

export async function withPostgresAdvisoryTransactionLock<T>(
  lockKey: string,
  work: () => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    await acquirePostgresAdvisoryTransactionLock(tx, lockKey);
    return work();
  }, TRANSACTION_OPTIONS);
}
