import { NextResponse } from "next/server";
import { Binary, ObjectId } from "mongodb";
import { COLLECTIONS } from "@/config/database";
import { isMongoConfigured } from "@/config/env";
import { getCollection } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export interface MediaAssetDocument {
  _id: ObjectId;
  folder: string;
  filename: string;
  label: string;
  mimeType: string;
  sizeBytes: number;
  data: Binary | Buffer;
  uploadedBy: string;
  createdAt: Date;
}

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const cleaned = id.trim();
    if (!ObjectId.isValid(cleaned) || !isMongoConfigured()) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const col = await getCollection<MediaAssetDocument>(
      COLLECTIONS.MEDIA_ASSETS,
    );
    const asset = await col.findOne(
      { _id: new ObjectId(cleaned) },
      { projection: { data: 1, mimeType: 1 } },
    );

    if (!asset || !asset.data) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const rawBytes =
      asset.data instanceof Binary
        ? asset.data.buffer
        : Buffer.isBuffer(asset.data)
          ? asset.data
          : Buffer.from(asset.data);

    const body = new Uint8Array(rawBytes);

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType || "image/webp",
        "Content-Length": String(body.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Error loading media", { status: 500 });
  }
}
