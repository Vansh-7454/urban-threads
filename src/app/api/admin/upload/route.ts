import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { handleApiError, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireApiRole } from "@/lib/auth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/security";
import { ServiceError } from "@/lib/services/errors";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_FOLDERS = new Set(["products", "categories", "brand"]);
const PUBLIC_ROOT = path.resolve(process.cwd(), "public");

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

export async function GET() {
  try {
    await requireApiRole(["admin"]);

    const [
      uploadedProducts,
      uploadedCategories,
      uploadedBrand,
      studioProducts,
      studioCategories,
    ] = await Promise.all([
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
        "Image file must be between 1 byte and 5 MB.",
        400,
      );
    }

    const inputBuffer = Buffer.from(await rawFile.arrayBuffer());

    // Validate real image format & normalize via sharp (rejects SVG/HTML/executables)
    let optimizedBuffer: Buffer;
    try {
      const img = sharp(inputBuffer, { failOn: "error" });
      const meta = await img.metadata();
      if (
        !meta.format ||
        !["jpeg", "png", "webp", "avif"].includes(meta.format)
      ) {
        throw new Error("Unsupported format");
      }

      optimizedBuffer = await img
        .rotate()
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 86 })
        .toBuffer();
    } catch {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "Please upload a valid JPG, PNG, WebP, or AVIF image file.",
        400,
      );
    }

    const baseName =
      slugify(rawFile.name.replace(/\.[^.]+$/, "")).slice(0, 40) || "photo";
    const uniqueSuffix = `${Date.now().toString(36)}-${crypto
      .randomBytes(3)
      .toString("hex")}`;
    const filename = `${baseName}-${uniqueSuffix}.webp`;

    const targetDir = path.join(PUBLIC_ROOT, "uploads", folder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), optimizedBuffer);

    return NextResponse.json(
      {
        success: true,
        data: {
          url: `/uploads/${folder}/${filename}`,
        },
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
