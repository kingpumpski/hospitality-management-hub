import "server-only";

import { PrismaClient } from "@prisma/client";

export class OutboxWorkerConfigurationError extends Error {
  constructor() {
    super("OUTBOX_DATABASE_URL must be configured for the isolated outbox worker.");
    this.name = "OutboxWorkerConfigurationError";
  }
}

let client: PrismaClient | undefined;

/**
 * The worker must use a dedicated, least-privilege database login.
 * Deliberately never fall back to DATABASE_URL.
 */
export function getOutboxPrisma(): PrismaClient {
  if (client) return client;
  const url = process.env.OUTBOX_DATABASE_URL;
  if (!url) throw new OutboxWorkerConfigurationError();
  client = new PrismaClient({ datasources: { db: { url } } });
  return client;
}

export async function disconnectOutboxPrisma(): Promise<void> {
  if (!client) return;
  const current = client;
  client = undefined;
  await current.$disconnect();
}
