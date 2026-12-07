import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { after, before, describe, it } from "node:test";

const require = createRequire(path.join(process.cwd(), "package.json"));
const bcrypt = require("bcryptjs");
const { MongoClient, ObjectId } = require("mongodb");

const WORKSPACE = process.cwd();
const PORT = 3099;
const BASE_URL = process.env.E2E_BASE_URL || `http://127.0.0.1:${PORT}`;
const TEST_DOMAIN = "ut-phase14-test.invalid";
const BUILD_DIR = process.env.NEXT_BUILD_DIR || ".next-build";

function loadEnvLocal() {
  const envPath = path.join(WORKSPACE, ".env.local");
  const raw = fs.readFileSync(envPath, "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function extractSessionCookie(setCookieHeader) {
  if (!setCookieHeader) return null;
  const parts = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const p of parts) {
    const m = p.match(/ut_session=([^;]+)/);
    if (m) return `ut_session=${m[1]}`;
  }
  return null;
}

async function api(urlPath, { method = "GET", cookie, body } = {}) {
  const headers = {
    Origin: BASE_URL,
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(cookie ? { Cookie: cookie } : {}),
  };
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers,
    ...(body !== undefined
      ? { body: typeof body === "string" ? body : JSON.stringify(body) }
      : {}),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  const rawSetCookie = res.headers.getSetCookie
    ? res.headers.getSetCookie()
    : res.headers.get("set-cookie");
  return { status: res.status, json, text, setCookie: rawSetCookie };
}

async function waitForServerReady(proc) {
  for (let i = 0; i < 60; i++) {
    if (proc && proc.exitCode !== null) {
      throw new Error(`next start exited early with code ${proc.exitCode}`);
    }
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.status === 200 || res.status === 503) return;
    } catch {
      // Wait for readiness
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Timed out waiting for Next.js production server");
}

describe("Phase 14 Multi-Tenant SaaS & Onboarding E2E Suite", { timeout: 120000 }, () => {
  let client;
  let db;
  let serverProc = null;

  const runSuffix = Date.now().toString(36);
  const superAdminEmail = `super-${runSuffix}@${TEST_DOMAIN}`;
  const customerEmail = `customer-${runSuffix}@${TEST_DOMAIN}`;
  const password = "TestPassword!2026";

  const storeAlphaSlug = `alpha-${runSuffix}`;
  const storeBetaSlug = `beta-${runSuffix}`;
  const storeRevokedSlug = `revoked-${runSuffix}`;
  const alphaOwnerEmail = `alpha-owner-${runSuffix}@${TEST_DOMAIN}`;
  const betaOwnerEmail = `beta-owner-${runSuffix}@${TEST_DOMAIN}`;
  const revokedOwnerEmail = `revoked-owner-${runSuffix}@${TEST_DOMAIN}`;

  const createdStoreIds = [];
  const createdUserIds = [];
  const createdErrorIds = [];

  let superAdminCookie = "";
  let alphaCookie = "";
  let betaCookie = "";
  let customerCookie = "";
  let alphaStoreId = "";
  let betaStoreId = "";
  let alphaInviteToken = "";
  let betaInviteToken = "";
  let alphaCategoryId = "";
  let alphaProductId = "";
  let alphaProductSlug = "";
  let alphaOrderNumber = "";
  let customerAddressId = "";

  before(async () => {
    const envVars = loadEnvLocal();
    client = new MongoClient(envVars.MONGODB_URI);
    await client.connect();
    db = client.db(envVars.MONGODB_DB || "urban_threads");

    if (!process.env.E2E_BASE_URL) {
      const nextBin = path.join(WORKSPACE, "node_modules", "next", "dist", "bin", "next");
      serverProc = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], {
        cwd: WORKSPACE,
        env: {
          ...process.env,
          ...envVars,
          NODE_ENV: "production",
          NEXT_BUILD_DIR: BUILD_DIR,
          NEXT_PUBLIC_APP_URL: BASE_URL,
          PORT: String(PORT),
        },
        stdio: ["ignore", "pipe", "pipe"],
      });
      await waitForServerReady(serverProc);
    }

    // Seed ephemeral super_admin directly via DB helper
    const now = new Date();
    const superAdminId = new ObjectId();
    createdUserIds.push(superAdminId);
    const hash = await bcrypt.hash(password, 10);
    await db.collection("users").insertOne({
      _id: superAdminId,
      firstName: "Platform",
      lastName: "SuperAdmin",
      fullName: "Platform SuperAdmin",
      email: superAdminEmail,
      phone: "+91 98200 00001",
      passwordHash: hash,
      role: "super_admin",
      isActive: true,
      isEmailVerified: true,
      isPhoneVerified: true,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    });

    const loginRes = await api("/api/admin/auth/login", {
      method: "POST",
      body: { email: superAdminEmail, password, rememberMe: false },
    });
    assert.equal(loginRes.status, 200, "Super Admin must sign in cleanly");
    superAdminCookie = extractSessionCookie(loginRes.setCookie);
    assert.ok(superAdminCookie, "Session cookie required for Super Admin");
  });

  after(async () => {
    try {
      if (db) {
        const domainRegex = new RegExp(TEST_DOMAIN.replace(".", "\\."), "i");
        await Promise.all([
          db.collection("users").deleteMany({
            $or: [{ _id: { $in: createdUserIds } }, { email: domainRegex }],
          }),
          db.collection("sessions").deleteMany({ userId: { $in: createdUserIds } }),
          db.collection("stores").deleteMany({ _id: { $in: createdStoreIds } }),
          db.collection("storeSettings").deleteMany({ storeId: { $in: createdStoreIds } }),
          db.collection("onboardingInvites").deleteMany({ storeId: { $in: createdStoreIds } }),
          db.collection("categories").deleteMany({ storeId: { $in: createdStoreIds } }),
          db.collection("products").deleteMany({ storeId: { $in: createdStoreIds } }),
          db.collection("orders").deleteMany({ storeId: { $in: createdStoreIds } }),
          db.collection("inventoryLogs").deleteMany({ storeId: { $in: createdStoreIds } }),
          db.collection("carts").deleteMany({
            $or: [{ storeId: { $in: createdStoreIds } }, { userId: { $in: createdUserIds } }],
          }),
          db.collection("addresses").deleteMany({ userId: { $in: createdUserIds } }),
          db.collection("auditlogs").deleteMany({ storeId: { $in: createdStoreIds } }),
          db.collection("auditlogs").deleteMany({ actorEmail: domainRegex }),
          db.collection("emailLogs").deleteMany({ recipientEmail: domainRegex }),
          db.collection("platformErrors").deleteMany({ _id: { $in: createdErrorIds } }),
          db.collection("customerNotifications").deleteMany({ userId: { $in: createdUserIds } }),
        ]);
      }
    } finally {
      if (serverProc && serverProc.exitCode === null) {
        serverProc.kill("SIGTERM");
      }
      if (client) {
        await client.close();
      }
    }
  });

  it("enforces authentication and role boundaries on negative requests", async () => {
    const unauthPlatform = await api("/api/platform/overview");
    assert.equal(unauthPlatform.status, 401);

    const unauthHealthDetailed = await api("/api/health/detailed");
    assert.equal(unauthHealthDetailed.status, 401);

    const unauthAudit = await api("/api/admin/audit-logs");
    assert.equal(unauthAudit.status, 401);

    const badInvite = await api("/api/onboarding/not-a-real-token-value");
    assert.equal(badInvite.status, 404);
  });

  it("completes onboarding invitation lifecycle, revocation, and self-setup", async () => {
    // 1. Invite Store Alpha
    const invA = await api("/api/platform/invitations", {
      method: "POST",
      cookie: superAdminCookie,
      body: {
        storeName: "Atelier Alpha",
        storeSlug: storeAlphaSlug,
        ownerName: "Asha Alpha",
        ownerEmail: alphaOwnerEmail,
        planCode: "GROWTH",
        expiresInHours: 48,
      },
    });
    assert.equal(invA.status, 201);
    alphaStoreId = invA.json.data.store.id;
    createdStoreIds.push(new ObjectId(alphaStoreId));
    alphaInviteToken = invA.json.data.onboardingUrl.split("/onboarding/")[1];
    assert.ok(alphaInviteToken.length >= 20);

    // 2. Invite Store Beta
    const invB = await api("/api/platform/invitations", {
      method: "POST",
      cookie: superAdminCookie,
      body: {
        storeName: "Studio Beta",
        storeSlug: storeBetaSlug,
        ownerName: "Bina Beta",
        ownerEmail: betaOwnerEmail,
        planCode: "STARTER",
        expiresInHours: 48,
      },
    });
    assert.equal(invB.status, 201);
    betaStoreId = invB.json.data.store.id;
    createdStoreIds.push(new ObjectId(betaStoreId));
    betaInviteToken = invB.json.data.onboardingUrl.split("/onboarding/")[1];

    // 3. Invite & revoke third invite (negative expiry/revocation check)
    const invRev = await api("/api/platform/invitations", {
      method: "POST",
      cookie: superAdminCookie,
      body: {
        storeName: "Revoked Store",
        storeSlug: storeRevokedSlug,
        ownerName: "Rita Revoked",
        ownerEmail: revokedOwnerEmail,
        planCode: "STARTER",
        expiresInHours: 24,
      },
    });
    assert.equal(invRev.status, 201);
    createdStoreIds.push(new ObjectId(invRev.json.data.store.id));
    const revToken = invRev.json.data.onboardingUrl.split("/onboarding/")[1];

    const delRev = await api(`/api/platform/invitations/${invRev.json.data.invite.id}`, {
      method: "DELETE",
      cookie: superAdminCookie,
    });
    assert.equal(delRev.status, 200);
    const getRevoked = await api(`/api/onboarding/${revToken}`);
    assert.equal(getRevoked.status, 403);

    // 4. Complete onboarding for Alpha & Beta
    const completePayload = (firstName, lastName, sName, color) => ({
      ownerFirstName: firstName,
      ownerLastName: lastName,
      ownerPhone: "+91 98200 11223",
      password,
      storeName: sName,
      tagline: `${sName} Handcrafted Tailoring`,
      logoUrl: "/images/banners/hero-showroom-rack.jpg",
      primaryColor: color,
      accentColor: "#B8734B",
      contactEmail: `support-${runSuffix}@${TEST_DOMAIN}`,
      contactPhone: "+91 22 4000 5000",
      storeAddress: "Studio 10, Design Street, Jaipur 302001",
      shippingCharge: 99,
      freeShippingThreshold: 1499,
      announcementText: `Welcome to ${sName}`,
      returnPolicy: "Returns accepted within 7 days for unworn apparel with original tags.",
      shippingPolicy: "Orders ship within 24 hours across India with verified tracking.",
      privacyPolicy: "Shopper addresses and contacts are used strictly for order delivery.",
      termsPolicy: "Standard retail terms apply.",
    });

    const compA = await api(`/api/onboarding/${alphaInviteToken}`, {
      method: "POST",
      body: completePayload("Asha", "Alpha", "Atelier Alpha", "#3D1F47"),
    });
    assert.equal(compA.status, 201);
    alphaCookie = extractSessionCookie(compA.setCookie);
    assert.ok(alphaCookie);

    // Single-use token replay must be rejected cleanly
    const replayA = await api(`/api/onboarding/${alphaInviteToken}`, {
      method: "POST",
      body: completePayload("Asha", "Alpha", "Atelier Alpha", "#3D1F47"),
    });
    assert.equal(replayA.status, 409);

    const compB = await api(`/api/onboarding/${betaInviteToken}`, {
      method: "POST",
      body: completePayload("Bina", "Beta", "Studio Beta", "#1F4E5B"),
    });
    assert.equal(compB.status, 201);
    betaCookie = extractSessionCookie(compB.setCookie);
    assert.ok(betaCookie);
  });

  it("blocks incomplete store launch and approves once all 6 requirements pass", async () => {
    // Store Alpha has no categories or products yet -> approval MUST fail
    const prematureApprove = await api(`/api/platform/stores/${alphaStoreId}`, {
      method: "PATCH",
      cookie: superAdminCookie,
      body: { action: "APPROVE_LAUNCH" },
    });
    assert.equal(prematureApprove.status, 400);

    // Store Alpha Admin creates category + product
    const catRes = await api("/api/admin/categories", {
      method: "POST",
      cookie: alphaCookie,
      body: {
        name: "Alpha Linen",
        slug: `linen-${runSuffix}`,
        description: "Breathable handcrafted linen garments",
        image: "/images/banners/hero-showroom-rack.jpg",
        isActive: true,
        displayOrder: 1,
      },
    });
    assert.equal(catRes.status, 201);
    alphaCategoryId = catRes.json.data.category.id;

    alphaProductSlug = `alpha-kurta-${runSuffix}`;
    const prodRes = await api("/api/admin/products", {
      method: "POST",
      cookie: alphaCookie,
      body: {
        name: "Alpha Linen Kurta",
        slug: alphaProductSlug,
        shortDescription: "Minimal handcrafted linen kurta",
        description: "Tailored from breathable European flax linen.",
        sku: `ALPHA-SKU-${runSuffix.toUpperCase()}`,
        categoryId: alphaCategoryId,
        price: 2200,
        compareAtPrice: 2800,
        images: [{ url: "/images/banners/hero-showroom-rack.jpg", alt: "Alpha Kurta" }],
        sizes: ["M", "L"],
        colors: [{ name: "Ivory", hex: "#FFF8EF" }],
        material: "100% Flax Linen",
        brand: "Atelier Alpha",
        tags: ["linen"],
        isFeatured: true,
        isNewArrival: true,
        isActive: true,
        stock: 8,
      },
    });
    assert.equal(prodRes.status, 201);
    alphaProductId = prodRes.json.data.product.id;

    // Submit launch review & verify readiness === true
    const readinessRes = await api("/api/admin/store-readiness", {
      cookie: alphaCookie,
    });
    assert.equal(readinessRes.status, 200);
    assert.equal(readinessRes.json.data.readiness.ready, true);

    const submitRes = await api("/api/admin/store-readiness/submit", {
      method: "POST",
      cookie: alphaCookie,
    });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.json.data.store.launchStatus, "PENDING_REVIEW");

    // Super admin approves launch
    const approveRes = await api(`/api/platform/stores/${alphaStoreId}`, {
      method: "PATCH",
      cookie: superAdminCookie,
      body: { action: "APPROVE_LAUNCH", reviewNotes: "Verified ready to launch" },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.json.data.store.status, "ACTIVE");
    assert.equal(approveRes.json.data.store.launchStatus, "LIVE");
  });

  it("enforces SaaS plan feature limits and suspension controls", async () => {
    // Set maxProducts: 1 on Store Beta
    const limitRes = await api(`/api/platform/stores/${betaStoreId}`, {
      method: "PATCH",
      cookie: superAdminCookie,
      body: { featureLimitsOverride: { maxProducts: 1 } },
    });
    assert.equal(limitRes.status, 200);

    const catB = await api("/api/admin/categories", {
      method: "POST",
      cookie: betaCookie,
      body: {
        name: "Beta Essentials",
        slug: `beta-cat-${runSuffix}`,
        description: "Core collection",
        image: "/images/banners/hero-showroom-rack.jpg",
        isActive: true,
        displayOrder: 1,
      },
    });
    assert.equal(catB.status, 201);

    const p1 = await api("/api/admin/products", {
      method: "POST",
      cookie: betaCookie,
      body: {
        name: "Beta Shirt One",
        slug: `beta-shirt-1-${runSuffix}`,
        shortDescription: "Crisp cotton shirt",
        description: "Tailored cotton shirt.",
        sku: `BETA-1-${runSuffix.toUpperCase()}`,
        categoryId: catB.json.data.category.id,
        price: 1800,
        images: [{ url: "/images/banners/hero-showroom-rack.jpg", alt: "Beta 1" }],
        sizes: ["M"],
        colors: [{ name: "Slate", hex: "#445566" }],
        material: "Organic Cotton",
        brand: "Studio Beta",
        tags: [],
        isActive: true,
        stock: 5,
      },
    });
    assert.equal(p1.status, 201);

    const p2Blocked = await api("/api/admin/products", {
      method: "POST",
      cookie: betaCookie,
      body: {
        name: "Beta Shirt Two",
        slug: `beta-shirt-2-${runSuffix}`,
        shortDescription: "Exceeds cap",
        description: "Should fail plan limit.",
        sku: `BETA-2-${runSuffix.toUpperCase()}`,
        categoryId: catB.json.data.category.id,
        price: 1900,
        images: [{ url: "/images/banners/hero-showroom-rack.jpg", alt: "Beta 2" }],
        sizes: ["M"],
        colors: [{ name: "Slate", hex: "#445566" }],
        material: "Organic Cotton",
        brand: "Studio Beta",
        tags: [],
        isActive: true,
        stock: 5,
      },
    });
    assert.equal(p2Blocked.status, 403);

    // Suspend & reactivate Store Beta
    const suspendRes = await api(`/api/platform/stores/${betaStoreId}`, {
      method: "PATCH",
      cookie: superAdminCookie,
      body: { action: "SUSPEND_STORE", reason: "Compliance test" },
    });
    assert.equal(suspendRes.status, 200);
    const suspendedApi = await api(`/api/storefront/${storeBetaSlug}`);
    assert.equal(suspendedApi.status, 403);

    const reactivateRes = await api(`/api/platform/stores/${betaStoreId}`, {
      method: "PATCH",
      cookie: superAdminCookie,
      body: { action: "REACTIVATE_STORE" },
    });
    assert.equal(reactivateRes.status, 200);
  });

  it("supports customer registration, storefront browse, checkout, fulfillment & strict tenant isolation", async () => {
    // 1. Negative invalid registration + Customer registers & logs in
    const badRegRes = await api("/api/auth/register", {
      method: "POST",
      body: {
        firstName: "Kiran",
        lastName: "Shopper",
        email: customerEmail,
        phone: "9811122334",
        password,
        confirmPassword: password,
        acceptTerms: false,
      },
    });
    assert.equal(badRegRes.status, 400);

    const regRes = await api("/api/auth/register", {
      method: "POST",
      body: {
        firstName: "Kiran",
        lastName: "Shopper",
        email: customerEmail,
        phone: "9811122334",
        password,
        confirmPassword: password,
        acceptTerms: true,
      },
    });
    assert.equal(regRes.status, 201);
    const custUser = await db.collection("users").findOne({ email: customerEmail });
    if (custUser) createdUserIds.push(custUser._id);

    const loginRes = await api("/api/auth/login", {
      method: "POST",
      body: { email: customerEmail, password, rememberMe: false },
    });
    assert.equal(loginRes.status, 200);
    customerCookie = extractSessionCookie(loginRes.setCookie);
    assert.ok(customerCookie);

    // Customer cannot access admin or platform endpoints
    assert.equal((await api("/api/platform/overview", { cookie: customerCookie })).status, 403);
    assert.equal((await api("/api/admin/products", { cookie: customerCookie })).status, 403);

    // Store Alpha Admin cannot access platform endpoints
    assert.equal((await api("/api/platform/overview", { cookie: alphaCookie })).status, 403);

    // 2. Customer browses Store Alpha isolated storefront & API
    const storefrontApi = await api(`/api/storefront/${storeAlphaSlug}`);
    assert.equal(storefrontApi.status, 200);
    assert.equal(storefrontApi.json.data.products.length, 1);

    const ssrRes = await api(`/s/${storeAlphaSlug}`);
    assert.equal(ssrRes.status, 200);

    // 3. Add to Store Alpha cart & checkout
    const addCartRes = await api(`/api/cart?store=${storeAlphaSlug}`, {
      method: "POST",
      cookie: customerCookie,
      body: {
        productId: alphaProductId,
        productSlug: alphaProductSlug,
        selectedSize: "M",
        selectedColor: "Ivory",
        quantity: 1,
        store: storeAlphaSlug,
      },
    });
    assert.equal(addCartRes.status, 200);
    assert.equal(addCartRes.json.data.cart.items.length, 1);

    const addrRes = await api("/api/addresses", {
      method: "POST",
      cookie: customerCookie,
      body: {
        fullName: "Kiran Shopper",
        phoneNumber: "9811122334",
        pincode: "302001",
        state: "Rajasthan",
        city: "Jaipur",
        locality: "MI Road",
        houseNumberOrBuilding: "Plot 12",
        addressType: "Home",
        isDefault: true,
      },
    });
    assert.equal(addrRes.status, 201);
    customerAddressId = addrRes.json.data.address.id;

    const placeOrderRes = await api(`/api/orders?store=${storeAlphaSlug}`, {
      method: "POST",
      cookie: customerCookie,
      body: {
        addressId: customerAddressId,
        paymentMethod: "COD",
        idempotencyKey: `p14-ord-${runSuffix}`,
        store: storeAlphaSlug,
      },
    });
    assert.equal(placeOrderRes.status, 201);
    alphaOrderNumber = placeOrderRes.json.data.order.orderNumber;

    // 4. Store Alpha Admin fulfills order & prints invoice
    const statusRes = await api(`/api/admin/orders/${alphaOrderNumber}/status`, {
      method: "PATCH",
      cookie: alphaCookie,
      body: { orderStatus: "CONFIRMED", note: "Confirmed by Atelier Alpha" },
    });
    assert.equal(statusRes.status, 200);

    const shipRes = await api(`/api/admin/orders/${alphaOrderNumber}/shipping`, {
      method: "PATCH",
      cookie: alphaCookie,
      body: { courierName: "Delhivery", trackingNumber: "DLV-998877" },
    });
    assert.equal(shipRes.status, 200);

    const invoiceRes = await api(`/api/orders/${alphaOrderNumber}/invoice`, {
      cookie: customerCookie,
    });
    assert.equal(invoiceRes.status, 200);
    assert.ok(invoiceRes.text.includes(alphaOrderNumber));

    // 5. Cross-tenant isolation verification (Store Beta Admin blocked from Store Alpha data)
    assert.equal(
      (await api(`/api/admin/products/${alphaProductId}`, { cookie: betaCookie })).status,
      404,
    );
    assert.equal(
      (
        await api(`/api/admin/products/${alphaProductId}`, {
          method: "PATCH",
          cookie: betaCookie,
          body: { price: 1 },
        })
      ).status,
      404,
    );
    assert.equal(
      (await api(`/api/admin/orders/${alphaOrderNumber}`, { cookie: betaCookie })).status,
      404,
    );

    const betaOrders = await api("/api/admin/orders", { cookie: betaCookie });
    assert.equal(betaOrders.status, 200);
    assert.equal(betaOrders.json.data.orders.length, 0);

    const betaAudit = await api("/api/admin/audit-logs", { cookie: betaCookie });
    assert.equal(betaAudit.status, 200);
    assert.equal(
      betaAudit.json.data.logs.some((l) => l.resourceId === alphaOrderNumber),
      false,
    );
  });

  it("verifies audit logs, health checks, and centralized error retry", async () => {
    const healthRes = await api("/api/health");
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.json.data.database.connected, true);

    const detailedRes = await api("/api/health/detailed", { cookie: superAdminCookie });
    assert.equal(detailedRes.status, 200);

    const platformLogs = await api(`/api/platform/audit-logs?storeId=${alphaStoreId}`, {
      cookie: superAdminCookie,
    });
    assert.equal(platformLogs.status, 200);
    const actions = platformLogs.json.data.logs.map((l) => l.action);
    assert.ok(actions.includes("PRODUCT_CREATED"));
    assert.ok(actions.includes("ORDER_STATUS_UPDATED"));
    assert.ok(actions.includes("STORE_LAUNCH_APPROVED"));

    // Verify no plaintext secrets in stored audit logs
    const serializedAudit = JSON.stringify(platformLogs.json.data.logs);
    assert.equal(serializedAudit.includes(password), false);

    // Insert ephemeral retryable platform error & resolve via safe retry API
    const errId = new ObjectId();
    createdErrorIds.push(errId);
    await db.collection("platformErrors").insertOne({
      _id: errId,
      storeId: new ObjectId(alphaStoreId),
      source: "system",
      severity: "warn",
      operation: "TEST_TRANSIENT_JOB",
      errorCode: "INTERNAL_ERROR",
      message: "Transient test failure",
      requestPath: "/api/test",
      retryable: true,
      retryKey: `test-err-${runSuffix}`,
      retryPayload: null,
      retryStatus: "OPEN",
      attempts: 1,
      lastError: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      resolvedAt: null,
    });

    const retryRes = await api("/api/platform/reliability/retry", {
      method: "POST",
      cookie: superAdminCookie,
      body: { kind: "platform_error", id: errId.toHexString() },
    });
    assert.equal(retryRes.status, 200);
    assert.equal(retryRes.json.data.status, "RETRIED");

    // Duplicate retry must be prevented cleanly (409)
    const duplicateRetryRes = await api("/api/platform/reliability/retry", {
      method: "POST",
      cookie: superAdminCookie,
      body: { kind: "platform_error", id: errId.toHexString() },
    });
    assert.equal(duplicateRetryRes.status, 409);
  });
});
