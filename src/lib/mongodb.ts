import "server-only";
import {
  MongoClient,
  type Collection,
  type Db,
  type Document,
  type MongoClientOptions,
} from "mongodb";
import { type CollectionName } from "@/config/database";
import { getMongoEnv } from "@/config/env";

const MONGO_CLIENT_OPTIONS: MongoClientOptions = {
  maxPoolSize: 10,
  minPoolSize: 1,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

declare global {
  var __urbanThreadsMongoClientPromise: Promise<MongoClient> | undefined;
}

let productionClientPromise: Promise<MongoClient> | undefined;

function createClientPromise(): Promise<MongoClient> {
  const { MONGODB_URI } = getMongoEnv();
  const client = new MongoClient(MONGODB_URI, MONGO_CLIENT_OPTIONS);

  return client.connect().catch((error: unknown) => {
    // Clear cached promise on connection failure so subsequent calls can retry.
    if (process.env.NODE_ENV === "development") {
      globalThis.__urbanThreadsMongoClientPromise = undefined;
    } else {
      productionClientPromise = undefined;
    }

    const message =
      error instanceof Error ? error.message : "Unknown MongoDB error";
    throw new Error(`Failed to connect to MongoDB: ${message}`);
  });
}

/**
 * Returns a shared MongoClient instance, lazily connecting on first use.
 * In development, the promise is cached on globalThis to survive HMR reloads.
 */
export async function getMongoClient(): Promise<MongoClient> {
  if (process.env.NODE_ENV === "development") {
    if (!globalThis.__urbanThreadsMongoClientPromise) {
      globalThis.__urbanThreadsMongoClientPromise = createClientPromise();
    }
    return globalThis.__urbanThreadsMongoClientPromise;
  }

  if (!productionClientPromise) {
    productionClientPromise = createClientPromise();
  }
  return productionClientPromise;
}

/**
 * Returns the configured URBAN THREADS database instance (`urban_threads`).
 */
export async function getDatabase(): Promise<Db> {
  const { MONGODB_DB } = getMongoEnv();
  const client = await getMongoClient();
  return client.db(MONGODB_DB);
}

/**
 * Returns a typed MongoDB collection from the URBAN THREADS database.
 */
export async function getCollection<TSchema extends Document = Document>(
  name: CollectionName,
): Promise<Collection<TSchema>> {
  const db = await getDatabase();
  return db.collection<TSchema>(name);
}

/**
 * Performs a lightweight ping command to verify live MongoDB connectivity.
 */
export async function pingDatabase(): Promise<boolean> {
  const db = await getDatabase();
  const result = await db.command({ ping: 1 });
  return result.ok === 1;
}
