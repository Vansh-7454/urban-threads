import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { Binary, ObjectId } from "mongodb";
import sharp from "sharp";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import { getCollection } from "@/lib/mongodb";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import { ServiceError } from "@/lib/services/errors";
import { slugify } from "@/lib/utils";
import type { MediaAssetDocument } from "@/app/api/media/[id]/route";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB safety ceiling (client auto-resizes any size first)
const ALLOWED_FOLDERS = new Set(["products", "categories", "brand"]);
const PUBLIC_ROOT = path.resolve(process.cwd(), "public");
const CATALOG_TARGET_WIDTH = 1200;
const CATALOG_TARGET_HEIGHT = 1600; // Uniform 3:4 portrait catalog frame

async function listImagesInDir(
  dirPath: string,
  urlPrefix: string,
): Promise<Array<{ url: string; label: string; group: string }>> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const results: Array<{ url: string; label: string; group: string }> = [];
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (!/\.(jpe?g|png|webp|avif)$/i.test(entry.name)) continue;
      results.push({
        url: `${urlPrefix}/${entry.name}`,
        label: entry.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
        group: urlPrefix.replace(/^\//, ""),
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function listMongoMediaAssets(): Promise<
  Array<{ url: string; label: string; group: string }>
> {
  if (!isMongoConfigured()) return [];
  try {
    const col = await getCollection<MediaAssetDocument>(
      COLLECTIONS.MEDIA_ASSETS,
    );
    const docs = await col
      .find({}, { projection: { _id: 1, label: 1, folder: 1 } })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    return docs.map((doc) => ({
      url: `/api/media/${doc._id.toHexString()}`,
      label: doc.label || "Uploaded photo",
      group: `uploads/${doc.folder || "products"}`,
    }));
  } catch {
    return [];
  }
}

export async function GET() {
  try {
    await requireApiRole(["admin"]);

    const [
      mongoAssets,
      uploadedProducts,
      uploadedCategories,
      uploadedBrand,
      studioProducts,
      studioCategories,
    ] = await Promise.all([
      listMongoMediaAssets(),
      listImagesInDir(
        path.join(PUBLIC_ROOT, "uploads", "products"),
        "/uploads/products",
      ),
      listImagesInDir(
        path.join(PUBLIC_ROOT, "uploads", "categories"),
        "/uploads/categories",
      ),
      listImagesInDir(
        path.join(PUBLIC_ROOT, "uploads", "brand"),
        "/uploads/brand",
      ),
      listImagesInDir(
        path.join(PUBLIC_ROOT, "images", "products"),
        "/images/products",
      ),
      listImagesInDir(
        path.join(PUBLIC_ROOT, "images", "categories"),
        "/images/categories",
      ),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: {
          images: [
            ...mongoAssets,
            ...uploadedProducts.reverse(),
            ...uploadedCategories.reverse(),
            ...uploadedBrand.reverse(),
            ...studioProducts,
            ...studioCategories,
          ],
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiRole(["admin"]);
    enforceRateLimit(
      `admin-upload:${admin.id}:${getClientIp(request)}`,
      60,
      10 * 60 * 1000,
    );

    const formData = await request.formData();
    const rawFile = formData.get("file");
    const rawFolder = String(formData.get("folder") ?? "products").trim();
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : "products";

    if (!(rawFile instanceof File)) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "Please select an image file to upload.",
        400,
      );
    }

    if (rawFile.size <= 0 || rawFile.size > MAX_UPLOAD_BYTES) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "Unable to process this image file. Please try another photo.",
        400,
      );
    }

    const inputBuffer = Buffer.from(await rawFile.arrayBuffer());

    // Validate real image format & normalize to uniform 3:4 catalog frame (1200x1600) for products/categories
    let optimizedBuffer: Buffer;
    try {
      const img = sharp(inputBuffer, { failOn: "error" });
      const meta = await img.metadata();
      if (
        !meta.format ||
        !["jpeg", "png", "webp", "avif", "gif", "tiff"].includes(meta.format)
      ) {
        throw new Error("Unsupported format");
      }

      const pipeline = img.rotate();
      if (folder === "products" || folder === "categories") {
        pipeline.resize(CATALOG_TARGET_WIDTH, CATALOG_TARGET_HEIGHT, {
          fit: "cover",
          position: "attention",
        });
      } else {
        pipeline.resize({ width: 1200, withoutEnlargement: true });
      }

      optimizedBuffer = await pipeline.webp({ quality: 84 }).toBuffer();
    } catch {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "Please upload a valid image file (JPG, PNG, WebP, or AVIF).",
        400,
      );
    }

    const rawBase = rawFile.name.replace(/\.[^.]+$/, "");
    const baseName = slugify(rawBase).slice(0, 40) || "photo";
    const label = rawBase.replace(/[-_]+/g, " ").trim().slice(0, 60) || "Uploaded photo";
    const uniqueSuffix = `${Date.now().toString(36)}-${crypto
      .randomBytes(3)
      .toString("hex")}`;
    const filename = `${baseName}-${uniqueSuffix}.webp`;

    if (isMongoConfigured()) {
      const col = await getCollection<MediaAssetDocument>(
        COLLECTIONS.MEDIA_ASSETS,
      );
      const assetId = new ObjectId();
      await col.insertOne({
        _id: assetId,
        folder,
        filename,
        label,
        mimeType: "image/webp",
        sizeBytes: optimizedBuffer.byteLength,
        data: new Binary(optimizedBuffer),
        uploadedBy: admin.email,
        createdAt: new Date(),
      });

      return NextResponse.json(
        {
          success: true,
          data: {
            url: `/api/media/${assetId.toHexString()}`,
            storage: "mongodb",
          },
        },
        { status: 201, headers: NO_STORE_HEADERS },
      );
    }

    // Fallback to local filesystem only when MongoDB is not configured
    const targetDir = path.join(PUBLIC_ROOT, "uploads", folder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), optimizedBuffer);

    return NextResponse.json(
      {
        success: true,
        data: {
          url: `/uploads/${folder}/${filename}`,
          storage: "local",
        },
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
