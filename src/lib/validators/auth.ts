import { z } from "zod";
import { emailSchema, indianPhoneSchema } from "@/lib/validation";

const nameFieldSchema = z
  .string()
  .trim()
  .min(1, "Required")
  .max(60, "Must be 60 characters or fewer")
  .regex(/^[a-zA-Z\s'.-]+$/, "Please enter a valid name");

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must not exceed 72 characters")
  .regex(/[A-Za-z]/, "Password must include at least one letter")
  .regex(/\d/, "Password must include at least one number");

export const registerCustomerSchema = z
  .object({
    firstName: nameFieldSchema,
    lastName: nameFieldSchema,
    email: emailSchema,
    phone: indianPhoneSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password"),
    acceptTerms: z.literal(true, {
      errorMap: () => ({
        message: "You must accept the terms and conditions",
      }),
    }),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export type RegisterCustomerInput = z.infer<typeof registerCustomerSchema>;

export const loginCustomerSchema = z
  .object({
    email: emailSchema,
    password: z
      .string()
      .min(1, "Password is required")
      .max(72, "Invalid password length"),
    rememberMe: z.boolean().optional().default(false),
  })
  .strict();

export type LoginCustomerInput = z.infer<typeof loginCustomerSchema>;

export const updateProfileSchema = z
  .object({
    firstName: nameFieldSchema,
    lastName: nameFieldSchema,
    phone: indianPhoneSchema,
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(20, "Invalid or expired reset token")
      .max(200, "Invalid reset token"),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
