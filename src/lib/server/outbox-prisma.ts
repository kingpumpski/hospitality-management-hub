import "server-only";
import { PrismaClient } from "@prisma/client";

export class OutboxWorkerConfigurationError extends Error {
  constructor() {
    super("OUTBOX_DATABASE_URL must point to a dedicated non-superuser outbox worker role.");
    this.name = "OutboxWorkerConfigurationError";
  }
}

const globalForOutbox = globalThis as unknown as { outboxPrisma?: PrismaClient };

/**
 * Separate connection pool for the background worker. Never fall back to the
 * web application's DATABASE_URL: worker privileges must be independently
 * provisioned and auditable.
 */
export function getOutboxPrisma(): PrismaClient {
  const url = process.env.OUTBOX_DATABASE_URL;
  if (!url) throw new OutboxWorkerConfigurationError();

  if (!globalForOutbox.outboxPrisma) {
    globalForOutbox.outboxPrisma = new PrismaClient({
      datasources: { db: { url } },
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
  }
  return globalForOutbox.outboxPrisma;
}

export async function disconnectOutboxPrisma(): Promise<void> {
  if (globalForOutbox.outboxPrisma) {
    await globalForOutbox.outboxPrisma.$disconnect();
    delete globalForOutbox.outboxPrisma;
  }
}
