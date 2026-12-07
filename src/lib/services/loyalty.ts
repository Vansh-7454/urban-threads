import "server-only";
import { MongoServerError, ObjectId, type ClientSession } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { ensurePhase11Indexes } from "@/lib/db/indexes";
import { getCollection } from "@/lib/mongodb";
import { emitCustomerNotification } from "@/lib/notifications/customer-notifications";
import { ServiceError } from "@/lib/services/errors";
import {
  computeLoyaltyTier,
  serializeLoyaltyTransaction,
  type LoyaltyAccountDocument,
  type LoyaltyTransactionDocument,
  type SerializedLoyaltyAccount,
} from "@/types/phase11";

export const LOYALTY_EARN_RUPEES_PER_POINT = 100;
export const LOYALTY_MIN_REDEEM_POINTS = 50;
export const LOYALTY_MAX_REDEEM_PERCENT = 20;

async function ensureAccountDoc(
  userId: ObjectId,
  session?: ClientSession,
): Promise<LoyaltyAccountDocument> {
  await ensurePhase11Indexes();
  const accountsCol = await getCollection<LoyaltyAccountDocument>(
    COLLECTIONS.LOYALTY_ACCOUNTS,
  );
  const now = new Date();
  const doc = await accountsCol.findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        userId,
        pointsBalance: 0,
        lifetimeEarned: 0,
        lifetimeRedeemed: 0,
        tier: "BRONZE",
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true, returnDocument: "after", session },
  );
  if (!doc) {
    throw new ServiceError(
      "INTERNAL_ERROR",
      "Unable to initialize loyalty account.",
      500,
    );
  }
  return doc;
}

export async function getCustomerLoyaltySummary(
  userIdHex: string,
): Promise<SerializedLoyaltyAccount> {
  if (!isMongoConfigured() || !ObjectId.isValid(userIdHex)) {
    return {
      pointsBalance: 0,
      lifetimeEarned: 0,
      lifetimeRedeemed: 0,
      tier: "BRONZE",
      nextTier: "SILVER",
      pointsToNextTier: 300,
      minRedeemPoints: LOYALTY_MIN_REDEEM_POINTS,
      maxRedeemPercentOfSubtotal: LOYALTY_MAX_REDEEM_PERCENT,
      transactions: [],
    };
  }

  const userId = new ObjectId(userIdHex);
  const account = await ensureAccountDoc(userId);
  const txCol = await getCollection<LoyaltyTransactionDocument>(
    COLLECTIONS.LOYALTY_TRANSACTIONS,
  );
  const txs = await txCol
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(25)
    .toArray();

  const tierInfo = computeLoyaltyTier(account.lifetimeEarned);

  return {
    pointsBalance: account.pointsBalance,
    lifetimeEarned: account.lifetimeEarned,
    lifetimeRedeemed: account.lifetimeRedeemed,
    tier: tierInfo.tier,
    nextTier: tierInfo.nextTier,
    pointsToNextTier: tierInfo.pointsToNextTier,
    minRedeemPoints: LOYALTY_MIN_REDEEM_POINTS,
    maxRedeemPercentOfSubtotal: LOYALTY_MAX_REDEEM_PERCENT,
    transactions: txs.map(serializeLoyaltyTransaction),
  };
}

export async function evaluateLoyaltyRedemption(params: {
  userIdHex: string;
  eligibleSubtotalInr: number;
  requestedPoints: number;
}): Promise<{
  pointsApplied: number;
  discountAmountInr: number;
  availableBalance: number;
  maxRedeemablePoints: number;
}> {
  if (
    !isMongoConfigured() ||
    !ObjectId.isValid(params.userIdHex) ||
    params.eligibleSubtotalInr <= 0
  ) {
    return {
      pointsApplied: 0,
      discountAmountInr: 0,
      availableBalance: 0,
      maxRedeemablePoints: 0,
    };
  }

  const userId = new ObjectId(params.userIdHex);
  const account = await ensureAccountDoc(userId);
  const capByPercent = Math.floor(
    (params.eligibleSubtotalInr * LOYALTY_MAX_REDEEM_PERCENT) / 100,
  );
  const maxRedeemablePoints = Math.min(account.pointsBalance, capByPercent);

  if (params.requestedPoints <= 0) {
    return {
      pointsApplied: 0,
      discountAmountInr: 0,
      availableBalance: account.pointsBalance,
      maxRedeemablePoints,
    };
  }

  if (params.requestedPoints < LOYALTY_MIN_REDEEM_POINTS) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      `Minimum ${LOYALTY_MIN_REDEEM_POINTS} loyalty points are required to redeem.`,
      400,
    );
  }

  if (params.requestedPoints > account.pointsBalance) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      `You only have ${account.pointsBalance} loyalty points available.`,
      400,
    );
  }

  if (maxRedeemablePoints < LOYALTY_MIN_REDEEM_POINTS) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      `Order subtotal is too small to redeem loyalty points (up to ${LOYALTY_MAX_REDEEM_PERCENT}% of merchandise subtotal).`,
      400,
    );
  }

  const pointsApplied = Math.min(params.requestedPoints, maxRedeemablePoints);
  return {
    pointsApplied,
    discountAmountInr: pointsApplied, // 1 Point = ₹1
    availableBalance: account.pointsBalance,
    maxRedeemablePoints,
  };
}

export async function redeemLoyaltyPointsForOrder(params: {
  userId: ObjectId;
  orderNumber: string;
  pointsToRedeem: number;
  session?: ClientSession;
}): Promise<boolean> {
  if (!isMongoConfigured() || params.pointsToRedeem <= 0) return true;
  await ensurePhase11Indexes();
  const accountsCol = await getCollection<LoyaltyAccountDocument>(
    COLLECTIONS.LOYALTY_ACCOUNTS,
  );
  const txCol = await getCollection<LoyaltyTransactionDocument>(
    COLLECTIONS.LOYALTY_TRANSACTIONS,
  );

  const dedupeKey = `redeem:${params.orderNumber}`;
  const existingTx = await txCol.findOne(
    { dedupeKey },
    { session: params.session },
  );
  if (existingTx) return true;

  const now = new Date();
  const updated = await accountsCol.findOneAndUpdate(
    {
      userId: params.userId,
      pointsBalance: { $gte: params.pointsToRedeem },
    },
    {
      $inc: {
        pointsBalance: -params.pointsToRedeem,
        lifetimeRedeemed: params.pointsToRedeem,
      },
      $set: { updatedAt: now },
    },
    { returnDocument: "after", session: params.session },
  );

  if (!updated) return false;

  try {
    await txCol.insertOne(
      {
        _id: new ObjectId(),
        userId: params.userId,
        type: "REDEEM_ORDER",
        pointsDelta: -params.pointsToRedeem,
        balanceAfter: updated.pointsBalance,
        orderNumber: params.orderNumber,
        dedupeKey,
        description: `Redeemed ₹${params.pointsToRedeem} loyalty discount on order ${params.orderNumber}`,
        createdAt: now,
      },
      { session: params.session },
    );
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) {
      return true;
    }
    throw err;
  }

  return true;
}

export async function reverseRedeemedLoyaltyPoints(params: {
  userId: ObjectId;
  orderNumber: string;
  pointsRedeemed: number;
  session?: ClientSession;
}): Promise<void> {
  if (!isMongoConfigured() || params.pointsRedeemed <= 0) return;
  await ensurePhase11Indexes();
  const accountsCol = await getCollection<LoyaltyAccountDocument>(
    COLLECTIONS.LOYALTY_ACCOUNTS,
  );
  const txCol = await getCollection<LoyaltyTransactionDocument>(
    COLLECTIONS.LOYALTY_TRANSACTIONS,
  );

  const dedupeKey = `reverse:${params.orderNumber}`;
  const existingTx = await txCol.findOne(
    { dedupeKey },
    { session: params.session },
  );
  if (existingTx) return;

  await ensureAccountDoc(params.userId, params.session);
  const now = new Date();
  const updated = await accountsCol.findOneAndUpdate(
    { userId: params.userId },
    {
      $inc: {
        pointsBalance: params.pointsRedeemed,
        lifetimeRedeemed: -params.pointsRedeemed,
      },
      $set: { updatedAt: now },
    },
    { returnDocument: "after", session: params.session },
  );

  try {
    await txCol.insertOne(
      {
        _id: new ObjectId(),
        userId: params.userId,
        type: "REFUND_REVERSAL",
        pointsDelta: params.pointsRedeemed,
        balanceAfter: updated?.pointsBalance ?? params.pointsRedeemed,
        orderNumber: params.orderNumber,
        dedupeKey,
        description: `Restored ${params.pointsRedeemed} points after order ${params.orderNumber} cancellation`,
        createdAt: now,
      },
      { session: params.session },
    );
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) return;
    throw err;
  }
}

export async function awardLoyaltyPointsForDeliveredOrder(params: {
  userId: ObjectId;
  orderNumber: string;
  eligibleAmountInr: number;
}): Promise<number> {
  if (!isMongoConfigured()) return 0;
  const pointsToAward = Math.floor(
    Math.max(0, params.eligibleAmountInr) / LOYALTY_EARN_RUPEES_PER_POINT,
  );
  if (pointsToAward <= 0) return 0;

  await ensurePhase11Indexes();
  const accountsCol = await getCollection<LoyaltyAccountDocument>(
    COLLECTIONS.LOYALTY_ACCOUNTS,
  );
  const txCol = await getCollection<LoyaltyTransactionDocument>(
    COLLECTIONS.LOYALTY_TRANSACTIONS,
  );

  const dedupeKey = `earn:${params.orderNumber}`;
  const existingTx = await txCol.findOne({ dedupeKey });
  if (existingTx) return 0;

  const account = await ensureAccountDoc(params.userId);
  const nextLifetimeEarned = account.lifetimeEarned + pointsToAward;
  const nextTier = computeLoyaltyTier(nextLifetimeEarned).tier;
  const now = new Date();

  const updated = await accountsCol.findOneAndUpdate(
    { userId: params.userId },
    {
      $inc: {
        pointsBalance: pointsToAward,
        lifetimeEarned: pointsToAward,
      },
      $set: {
        tier: nextTier,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  try {
    await txCol.insertOne({
      _id: new ObjectId(),
      userId: params.userId,
      type: "EARN_ORDER",
      pointsDelta: pointsToAward,
      balanceAfter: updated?.pointsBalance ?? account.pointsBalance + pointsToAward,
      orderNumber: params.orderNumber,
      dedupeKey,
      description: `Earned ${pointsToAward} loyalty points from delivered order ${params.orderNumber}`,
      createdAt: now,
    });
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) {
      return 0;
    }
    throw err;
  }

  void emitCustomerNotification({
    userIdHex: params.userId.toHexString(),
    type: "LOYALTY_EARNED",
    title: `+${pointsToAward} Loyalty Points Credited`,
    message: `You earned ${pointsToAward} Urban Threads reward points on delivered order ${params.orderNumber}.`,
    href: "/account/loyalty",
    orderNumber: params.orderNumber,
    dedupeKey: `customer-loyalty-earn:${params.orderNumber}`,
  });

  return pointsToAward;
}
