"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { loginCustomerSchema } from "@/lib/validators/auth";
import type { ApiResponse } from "@/types";
import type { PublicUser } from "@/types/auth";

interface LoginFormProps {
  nextPath?: string;
  passwordResetSuccess?: boolean;
}

export function LoginForm({
  nextPath = "/account",
  passwordResetSuccess = false,
}: LoginFormProps) {
  const router = useRouter();
  const { user: currentUser, setUser } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );

  const registerHref =
    nextPath && nextPath !== "/account"
      ? `/register?next=${encodeURIComponent(nextPath)}`
      : "/register";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = loginCustomerSchema.safeParse({
      email,
      password,
      rememberMe,
    });

    if (!parsed.success) {
      const fieldErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" && !fieldErrors.email) {
          fieldErrors.email = issue.message;
        }
        if (key === "password" && !fieldErrors.password) {
          fieldErrors.password = issue.message;
        }
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as ApiResponse<{
        user: PublicUser;
      }>;

      if (!response.ok || !payload.success) {
        const errorMsg = !payload.success
          ? payload.error.message
          : "Unable to sign in right now. Please try again.";
        const details = !payload.success ? payload.error.details : undefined;

        if (details) {
          setErrors({
            email: details.email?.[0],
            password: details.password?.[0],
          });
        }
        setFormError(errorMsg);
        return;
      }

      setUser(payload.data.user);
      const roleDefault =
        payload.data.user.role === "super_admin"
          ? "/platform"
          : payload.data.user.role === "admin"
            ? "/admin"
            : "/account";
      const safeCustomerNext =
        payload.data.user.role === "customer" &&
        (nextPath.startsWith("/admin") || nextPath.startsWith("/platform"))
          ? "/account"
          : nextPath;
      const destination =
        safeCustomerNext === "/account" ? roleDefault : safeCustomerNext;
      if (currentUser && currentUser.id !== payload.data.user.id) {
        window.location.assign(destination);
      } else {
        router.replace(destination);
        router.refresh();
      }
    } catch {
      setFormError(
        "Unable to reach the server. Please check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border-2 border-[#DCEEF9] bg-white p-7 shadow-md sm:p-10">
      <span className="inline-block rounded-full bg-[#E8F5FC] px-3 py-1 text-[10px] font-extrabold tracking-[0.18em] text-[#1677BB] uppercase">
        Member Access
      </span>
      <h1 className="mt-3 font-serif text-3xl font-bold text-[#242424] sm:text-4xl">
        Welcome <span className="font-script text-[#EF3D45]">Back</span>
      </h1>
      <p className="mt-2 text-sm text-[#526071]">
        {nextPath === "/checkout"
          ? "Sign in to continue to checkout — your shopping bag items are saved."
          : "Access your showroom profile, saved wishlist, and order updates."}
      </p>

      {passwordResetSuccess && !formError ? (
        <div
          role="status"
          className="mt-6 flex items-start gap-2.5 rounded-2xl border border-sage/60 bg-sage/15 p-4 text-xs leading-relaxed text-aubergine"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
          <span>
            Your password has been updated. Please sign in with your new
            password.
          </span>
        </div>
      ) : null}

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
        <Input
          label="Email Address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.in"
          disabled={submitting}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) {
              setErrors((prev) => ({ ...prev, email: undefined }));
            }
          }}
          error={errors.email}
        />

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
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

        <div className="flex items-center justify-between gap-2 text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-charcoal">
            <input
              type="checkbox"
              checked={rememberMe}
              disabled={submitting}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded accent-plum"
            />
            <span>Remember me for 30 days</span>
          </label>

          <Link
            href="/forgot-password"
            className="font-medium text-plum underline underline-offset-4 transition-colors hover:text-aubergine"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" fullWidth disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Signing In...</span>
            </>
          ) : (
            "Sign In"
          )}
        </Button>
      </form>

      <p className="mt-6 border-t border-blush/45 pt-5 text-center text-xs text-charcoal/75">
        New to URBAN THREADS?{" "}
        <Link
          href={registerHref}
          className="font-semibold text-plum underline underline-offset-4 hover:text-aubergine"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
