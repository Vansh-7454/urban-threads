import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

/**
 * Promotes an existing registered account in MongoDB to `role: "admin"` or `role: "super_admin"`.
 *
 * Usage:
 *   npm run db:promote-admin -- you@example.in
 *   npm run db:promote-admin -- you@example.in --super-admin
 *   npm run db:promote-admin -- you@example.in --store=atelier-jaipur
 */
function loadEnvFile() {
  const candidates = [".env.local", ".env"];
  for (const filename of candidates) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;

    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIndex = line.indexOf("=");
      if (eqIndex <= 0) continue;
      const key = line.slice(0, eqIndex).trim();
      let value = line.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
    break;
  }
}

async function main() {
  loadEnvFile();

  const args = process.argv.slice(2);
  const emailArg = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();
  const isSuperAdmin = args.includes("--super-admin");
  const storeFlag = args.find((a) => a.startsWith("--store="));
  const storeSlug = storeFlag ? storeFlag.slice("--store=".length).trim().toLowerCase() : null;

  if (!emailArg) {
    console.error(
      "Usage: npm run db:promote-admin -- <registered-email> [--super-admin] [--store=<storeSlug>]",
    );
    process.exit(1);
  }

  const mongoUri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB?.trim() || "urban_threads";

  if (!mongoUri) {
    console.error("MONGODB_URI is not set in .env.local or environment.");
    process.exit(1);
  }

  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const db = client.db(dbName);
    let targetStoreId = null;

    if (storeSlug && !isSuperAdmin) {
      const storeDoc = await db.collection("stores").findOne({ slug: storeSlug });
      if (!storeDoc) {
        console.error(`Store with slug "${storeSlug}" not found.`);
        process.exit(1);
      }
      targetStoreId = storeDoc._id;
    }

    const users = db.collection("users");
    const updateSet = {
      role: isSuperAdmin ? "super_admin" : "admin",
      updatedAt: new Date(),
      ...(targetStoreId ? { storeId: targetStoreId } : {}),
    };

    const res = await users.findOneAndUpdate(
      { email: emailArg },
      { $set: updateSet },
      { returnDocument: "after" },
    );

    if (!res) {
      console.error(
        `No registered user found with email "${emailArg}". Register the account on /register first.`,
      );
      process.exit(1);
    }

    console.log(
      `Promoted ${res.fullName} (${res.email}) to role="${updateSet.role}" in ${dbName}${storeSlug ? ` (store: ${storeSlug})` : ""}.`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Failed to promote admin:", err instanceof Error ? err.message : err);
  process.exit(1);
});
