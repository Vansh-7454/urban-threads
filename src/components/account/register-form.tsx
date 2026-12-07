"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { registerCustomerSchema } from "@/lib/validators/auth";
import type { ApiResponse } from "@/types";
import type { PublicUser } from "@/types/auth";

type RegisterField =
  | "firstName"
  | "lastName"
  | "email"
  | "phone"
  | "password"
  | "confirmPassword"
  | "acceptTerms";

type RegisterErrors = Partial<Record<RegisterField, string>>;

interface RegisterFormProps {
  nextPath?: string;
}

export function RegisterForm({ nextPath = "/account" }: RegisterFormProps) {
  const router = useRouter();
  const { setUser } = useAuth();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<RegisterErrors>({});

  const loginHref =
    nextPath && nextPath !== "/account"
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : "/login";

  function clearError(field: RegisterField) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = registerCustomerSchema.safeParse({
      firstName,
      lastName,
      email,
      phone,
      password,
      confirmPassword,
      acceptTerms,
    });

    if (!parsed.success) {
      const nextErrors: RegisterErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as RegisterField | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/register", {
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
          : "Unable to create your account right now. Please try again.";
        const details = !payload.success ? payload.error.details : undefined;

        if (details) {
          const mappedErrors: RegisterErrors = {};
          const fields: RegisterField[] = [
            "firstName",
            "lastName",
            "email",
            "phone",
            "password",
            "confirmPassword",
            "acceptTerms",
          ];
          for (const field of fields) {
            if (details[field]?.[0]) {
              mappedErrors[field] = details[field][0];
            }
          }
          setErrors(mappedErrors);
        }

        setFormError(errorMsg);
        return;
      }

      setUser(payload.data.user);
      router.push(nextPath);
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
    <div className="mx-auto w-full max-w-lg rounded-3xl border border-blush/65 bg-ivory p-7 shadow-sm sm:p-10">
      <span className="inline-block rounded-full bg-peach px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase">
        Join the Showroom
      </span>
      <h1 className="mt-3 font-serif text-3xl font-medium text-aubergine sm:text-4xl">
        Create <span className="italic text-plum">Account</span>
      </h1>
      <p className="mt-2 text-sm text-charcoal/75">
        {nextPath === "/checkout"
          ? "Create your URBAN THREADS account to proceed to checkout with your bag intact."
          : "Enjoy personalised showroom access, order updates, and saved preferences."}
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

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="First Name"
            name="firstName"
            autoComplete="given-name"
            placeholder="Ananya"
            disabled={submitting}
            value={firstName}
            onChange={(e) => {
              setFirstName(e.target.value);
              clearError("firstName");
            }}
            error={errors.firstName}
          />

          <Input
            label="Last Name"
            name="lastName"
            autoComplete="family-name"
            placeholder="Deshmukh"
            disabled={submitting}
            value={lastName}
            onChange={(e) => {
              setLastName(e.target.value);
              clearError("lastName");
            }}
            error={errors.lastName}
          />
        </div>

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
            clearError("email");
          }}
          error={errors.email}
        />

        <Input
          label="Mobile Number (India)"
          name="phone"
          type="tel"
          inputMode="numeric"
          maxLength={10}
          autoComplete="tel-national"
          placeholder="10-digit Indian mobile number"
          disabled={submitting}
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value.replace(/\D/g, ""));
            clearError("phone");
          }}
          error={errors.phone}
        />

        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters with letters & numbers"
              disabled={submitting}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError("password");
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
          ) : (
            <p className="mt-1.5 text-xs text-charcoal/60">
              Minimum 8 characters including at least one letter and one number.
            </p>
          )}
        </div>

        <Input
          label="Confirm Password"
          name="confirmPassword"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          disabled={submitting}
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            clearError("confirmPassword");
          }}
          error={errors.confirmPassword}
        />

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-charcoal/80">
            <input
              type="checkbox"
              checked={acceptTerms}
              disabled={submitting}
              onChange={(e) => {
                setAcceptTerms(e.target.checked);
                clearError("acceptTerms");
              }}
              className="mt-0.5 h-4 w-4 rounded accent-plum"
            />
            <span>
              I agree to the URBAN THREADS Terms of Service and Privacy Policy.
            </span>
          </label>
          {errors.acceptTerms ? (
            <p className="mt-1.5 text-xs font-medium text-error">
              {errors.acceptTerms}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          size="lg"
          fullWidth
          disabled={submitting}
          className="mt-2"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Creating Account...</span>
            </>
          ) : (
            "Create Account"
          )}
        </Button>
      </form>

      <p className="mt-6 border-t border-blush/45 pt-5 text-center text-xs text-charcoal/75">
        Already have an account?{" "}
        <Link
          href={loginHref}
          className="font-semibold text-plum underline underline-offset-4 hover:text-aubergine"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
