"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2, ShieldAlert, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { loginCustomerSchema } from "@/lib/validators/auth";
import type { ApiResponse } from "@/types";
import type { PublicUser } from "@/types/auth";

interface AdminLoginFormProps {
  nextPath?: string;
  nonAdminSignedInEmail?: string | null;
}

export function AdminLoginForm({
  nextPath = "/admin",
  nonAdminSignedInEmail = null,
}: AdminLoginFormProps) {
  const router = useRouter();
  const { setUser, logout } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );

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
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await res.json()) as ApiResponse<{
        user: PublicUser;
      }>;

      if (!res.ok || !payload.success) {
        setFormError(
          !payload.success
            ? payload.error.message
            : "Unable to authenticate administrator session.",
        );
        return;
      }

      setUser(payload.data.user);
      const destination =
        payload.data.user.role === "super_admin" && !nextPath.startsWith("/platform")
          ? "/platform"
          : nextPath;
      if (nonAdminSignedInEmail) {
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
    <div className="rounded-3xl border border-blush/70 bg-ivory p-7 shadow-md sm:p-9">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-aubergine px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-ivory uppercase">
        <Lock className="h-3 w-3" />
        <span>Admin Console</span>
      </div>

      <h1 className="mt-4 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
        Studio <span className="italic text-plum">Administration</span>
      </h1>
      <p className="mt-1.5 text-sm text-charcoal/75">
        Sign in with an authorized URBAN THREADS administrator account to manage
        products, inventory, orders, and store operations.
      </p>

      {nonAdminSignedInEmail ? (
        <div
          role="alert"
          className="mt-5 flex flex-col gap-2.5 rounded-2xl border border-caramel/45 bg-peach/60 p-4 text-xs leading-relaxed text-charcoal"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <span>
              You are currently signed in as customer{" "}
              <strong className="text-aubergine">{nonAdminSignedInEmail}</strong>
              , which does not have administrator permissions. Sign in with an
              admin account below or sign out first.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void logout({ redirectTo: "/admin/login" })}
            className="self-start font-semibold text-plum underline underline-offset-4 hover:text-aubergine cursor-pointer"
          >
            Sign out of customer session
          </button>
        </div>
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-2xl border border-error/35 bg-error/8 p-4 text-xs leading-relaxed text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <Input
          label="Admin Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="admin@urbanthreads.in"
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
            htmlFor="admin-password"
            className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter administrator password"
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

        <label className="flex cursor-pointer items-center gap-2 text-xs text-charcoal">
          <input
            type="checkbox"
            checked={rememberMe}
            disabled={submitting}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded accent-plum"
          />
          <span>Keep admin session active for 30 days</span>
        </label>

        <Button type="submit" variant="navy" size="lg" fullWidth disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Verifying Admin Access...</span>
            </>
          ) : (
            "Sign In to Admin Console"
          )}
        </Button>
      </form>
    </div>
  );
}
