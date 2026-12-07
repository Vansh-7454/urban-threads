import { ObjectId } from "mongodb";
import { z } from "zod";
import { objectIdSchema } from "@/lib/validation";

export const slugParamSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Slug is required")
  .max(120, "Slug is too long")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug format");

export const productSortSchema = z.enum([
  "featured",
  "newest",
  "price-low",
  "price-high",
  "price-asc",
  "price-desc",
  "popular",
  "rating",
]);

export type ProductApiSort = z.infer<typeof productSortSchema>;

const optionalBooleanParam = z
  .enum(["true", "false"])
  .optional()
  .transform((val) => (val === undefined ? undefined : val === "true"));

export const productQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
    search: z.string().trim().max(100).optional(),
    category: slugParamSchema.optional(),
    gender: z.enum(["men", "women"]).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    size: z.string().trim().max(60).optional(),
    color: z.string().trim().max(80).optional(),
    featured: optionalBooleanParam,
    newArrival: optionalBooleanParam,
    sort: productSortSchema.default("featured"),
    ids: z.string().trim().max(1000).optional(),
    store: z.string().trim().max(64).optional(),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      path: ["maxPrice"],
      message: "maxPrice must be greater than or equal to minPrice",
    },
  );

export type ProductQueryInput = z.infer<typeof productQuerySchema>;

const productImageSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1)
    .refine(
      (val) => val.startsWith("/") || val.startsWith("https://"),
      "Image URL must be a relative path or HTTPS URL",
    ),
  alt: z.string().trim().min(1).max(200),
  key: z.string().trim().max(300).optional(),
  isPrimary: z.boolean().optional(),
});

const productColorSchema = z.object({
  name: z.string().trim().min(1).max(40),
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color hex must be a 6-digit hex"),
});

const productVariantSchema = z.object({
  sku: z.string().trim().min(2).max(60),
  size: z.string().trim().min(1).max(20),
  color: z.string().trim().min(1).max(40),
  stock: z.number().int().min(0),
});

export const createProductSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: slugParamSchema,
    description: z.string().trim().min(10).max(4000),
    shortDescription: z.string().trim().min(4).max(240),
    sku: z.string().trim().min(3).max(60).toUpperCase(),
    categoryId: objectIdSchema,
    price: z.number().positive("Price must be a positive number"),
    compareAtPrice: z.number().positive().nullable().optional(),
    images: z.array(productImageSchema).min(1, "At least one image is required"),
    thumbnail: z.string().trim().min(1).optional(),
    sizes: z.array(z.string().trim().min(1).max(20)).min(1),
    colors: z.array(productColorSchema).min(1),
    material: z.string().trim().min(2).max(200),
    brand: z.string().trim().min(1).max(80).default("URBAN THREADS"),
    tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).default([]),
    fit: z.string().trim().max(200).optional(),
    care: z.array(z.string().trim().min(1).max(200)).optional(),
    details: z.array(z.string().trim().min(1).max(240)).optional(),
    rating: z.number().min(0).max(5).default(0),
    reviewCount: z.number().int().min(0).default(0),
    isFeatured: z.boolean().default(false),
    isNewArrival: z.boolean().default(false),
    isActive: z.boolean().default(true),
    stock: z.number().int().min(0, "Stock must be a non-negative integer"),
    variants: z.array(productVariantSchema).optional(),
  })
  .refine(
    (data) =>
      !data.compareAtPrice || data.compareAtPrice > data.price,
    {
      path: ["compareAtPrice"],
      message: "compareAtPrice must be greater than price",
    },
  );

export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    slug: slugParamSchema.optional(),
    description: z.string().trim().min(10).max(4000).optional(),
    shortDescription: z.string().trim().min(4).max(240).optional(),
    sku: z.string().trim().min(3).max(60).toUpperCase().optional(),
    categoryId: objectIdSchema.optional(),
    price: z.number().positive().optional(),
    compareAtPrice: z.number().positive().nullable().optional(),
    images: z.array(productImageSchema).min(1).optional(),
    thumbnail: z.string().trim().min(1).optional(),
    sizes: z.array(z.string().trim().min(1).max(20)).min(1).optional(),
    colors: z.array(productColorSchema).min(1).optional(),
    material: z.string().trim().min(2).max(200).optional(),
    brand: z.string().trim().min(1).max(80).optional(),
    tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).optional(),
    fit: z.string().trim().max(200).optional(),
    care: z.array(z.string().trim().min(1).max(200)).optional(),
    details: z.array(z.string().trim().min(1).max(240)).optional(),
    isFeatured: z.boolean().optional(),
    isNewArrival: z.boolean().optional(),
    isActive: z.boolean().optional(),
    stock: z.number().int().min(0).optional(),
    variants: z.array(productVariantSchema).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugParamSchema,
  description: z.string().trim().min(4).max(500),
  image: z.string().trim().min(1),
  parentId: objectIdSchema.nullable().optional(),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().min(0).default(0),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export function parseObjectId(value: string): ObjectId | null {
  if (!ObjectId.isValid(value)) return null;
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

/**
 * Escapes regex metacharacters from user search input to prevent ReDoS and
 * unintended regex injection in MongoDB `$regex` filters.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
