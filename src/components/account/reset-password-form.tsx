"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { resetPasswordSchema } from "@/lib/validators/auth";
import type { ApiResponse } from "@/types";

interface ResetPasswordFormProps {
  token: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const router = useRouter();
  const { setUser } = useAuth();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{
    password?: string;
    confirmPassword?: string;
  }>({});

  if (!token) {
    return (
      <div className="mx-auto w-full max-w-md rounded-3xl border border-blush/65 bg-ivory p-7 text-center shadow-sm sm:p-10">
        <span className="inline-block rounded-full bg-peach px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase">
          Reset Link Required
        </span>
        <h1 className="mt-4 font-serif text-3xl font-medium text-aubergine">
          Missing Reset <span className="italic text-plum">Token</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-charcoal/75">
          This password reset link is incomplete or missing its security token.
          Please request a fresh password reset link.
        </p>
        <div className="mt-7 flex flex-col gap-3">
          <Link
            href="/forgot-password"
            className={buttonClasses({ variant: "primary", size: "lg", fullWidth: true })}
          >
            Request New Reset Link
          </Link>
          <Link
            href="/login"
            className={buttonClasses({ variant: "outline", size: "md", fullWidth: true })}
          >
            Return to Sign In
          </Link>
        </div>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = resetPasswordSchema.safeParse({
      token,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: { password?: string; confirmPassword?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "password" && !nextErrors.password) {
          nextErrors.password = issue.message;
        }
        if (key === "confirmPassword" && !nextErrors.confirmPassword) {
          nextErrors.confirmPassword = issue.message;
        }
        if (key === "token") {
          setFormError(issue.message);
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as ApiResponse<{
        message: string;
      }>;

      if (!response.ok || !payload.success) {
        const msg = !payload.success
          ? payload.error.message
          : "Unable to reset password right now.";
        setFormError(msg);
        return;
      }

      setUser(null);
      router.push("/login?reset=success");
      router.refresh();
    } catch {
      setFormError(
        "Unable to reach the server. Please check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-blush/65 bg-ivory p-7 shadow-sm sm:p-10">
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-plum transition-colors hover:text-aubergine"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Sign In</span>
      </Link>

      <h1 className="mt-5 font-serif text-3xl font-medium text-aubergine sm:text-4xl">
        New <span className="italic text-plum">Password</span>
      </h1>
      <p className="mt-2 text-sm text-charcoal/75">
        Choose a strong new password for your URBAN THREADS account. Existing
        active sessions will be signed out automatically.
      </p>

      {formError ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-2xl border border-error/35 bg-error/8 p-4 text-xs leading-relaxed text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
        <div>
          <label
            htmlFor="new-password"
            className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
          >
            New Password
          </label>
          <div className="relative">
            <input
              id="new-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters with letters & numbers"
              disabled={submitting}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) {
                  setErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              aria-invalid={errors.password ? "true" : undefined}
              className={`w-full rounded-xl border bg-ivory px-4 py-3 pr-11 text-sm text-charcoal placeholder:text-charcoal/45 transition-colors focus:border-plum focus:outline-none disabled:opacity-60 ${
                errors.password ? "border-error" : "border-blush/75"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-3.5 -translate-y-1/2 text-charcoal/60 hover:text-aubergine cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password ? (
            <p className="mt-1.5 text-xs font-medium text-error">
              {errors.password}
            </p>
          ) : null}
        </div>

        <Input
          label="Confirm New Password"
          name="confirmPassword"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          disabled={submitting}
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirmPassword) {
              setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
          error={errors.confirmPassword}
        />

        <Button type="submit" size="lg" fullWidth disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Updating Password...</span>
            </>
          ) : (
            "Save New Password"
          )}
        </Button>
      </form>
    </div>
  );
}
