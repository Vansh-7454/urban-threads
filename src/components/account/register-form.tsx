"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from "lucide-react";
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

const ALLOWED_CONTROL_KEYS = new Set([
  "Backspace",
  "Delete",
  "Tab",
  "Escape",
  "Enter",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

function getPasswordChecks(pwd: string) {
  return [
    { label: "8+ chars", met: pwd.length >= 8 && pwd.length <= 72 },
    { label: "Uppercase", met: /[A-Z]/.test(pwd) },
    { label: "Lowercase", met: /[a-z]/.test(pwd) },
    { label: "Number", met: /\d/.test(pwd) },
    { label: "Special (@#!$)", met: /[^A-Za-z0-9\s]/.test(pwd) },
    { label: "No spaces", met: pwd.length > 0 && !/\s/.test(pwd) },
  ];
}

export function RegisterForm({ nextPath = "/account" }: RegisterFormProps) {
  const router = useRouter();
  const { user: currentUser, setUser } = useAuth();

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

  const passwordChecks = getPasswordChecks(password);
  const isPhoneValid = /^[6-9]\d{9}$/.test(phone) && !/^(\d)\1{9}$/.test(phone);

  function clearError(field: RegisterField) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function setFieldError(field: RegisterField, message: string | undefined) {
    setErrors((prev) => ({ ...prev, [field]: message }));
  }

  function validateSingleField(field: RegisterField) {
    const parsed = registerCustomerSchema.safeParse({
      firstName,
      lastName,
      email,
      phone,
      password,
      confirmPassword,
      acceptTerms,
    });

    if (parsed.success) {
      clearError(field);
      return;
    }

    const issue = parsed.error.issues.find((item) => item.path[0] === field);
    setFieldError(field, issue?.message);
  }

  function handlePhoneKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (
      ALLOWED_CONTROL_KEYS.has(event.key) ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }

    if (!/^\d$/.test(event.key)) {
      event.preventDefault();
      setFieldError(
        "phone",
        "Only numeric digits (0–9) are allowed — alphabets and symbols are not permitted.",
      );
    }
  }

  function handlePhoneChange(rawValue: string) {
    const hadNonDigits = /\D/.test(rawValue);
    const digitsOnly = rawValue.replace(/\D/g, "").slice(0, 10);
    setPhone(digitsOnly);

    if (hadNonDigits) {
      setFieldError(
        "phone",
        "Only numeric digits (0–9) are allowed — alphabets and symbols were removed.",
      );
      return;
    }

    if (digitsOnly.length > 0 && !/^[6-9]/.test(digitsOnly)) {
      setFieldError(
        "phone",
        "Indian mobile number must start with 6, 7, 8, or 9.",
      );
      return;
    }

    if (digitsOnly.length === 10 && /^(\d)\1{9}$/.test(digitsOnly)) {
      setFieldError(
        "phone",
        "Please enter a valid mobile number (all repeated digits are not allowed).",
      );
      return;
    }

    clearError("phone");
  }

  function handleNameChange(
    field: "firstName" | "lastName",
    rawValue: string,
    setter: (v: string) => void,
  ) {
    const cleaned = rawValue.replace(/[^A-Za-z '\-]/g, "");
    setter(cleaned);
    if (cleaned !== rawValue) {
      setFieldError(
        field,
        "Only letters, spaces, hyphens, or apostrophes are allowed.",
      );
    } else {
      clearError(field);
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
      const safeDestination =
        nextPath.startsWith("/admin") || nextPath.startsWith("/platform")
          ? "/account"
          : nextPath;
      if (currentUser) {
        window.location.assign(safeDestination);
      } else {
        router.replace(safeDestination);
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
            maxLength={50}
            disabled={submitting}
            value={firstName}
            onChange={(e) =>
              handleNameChange("firstName", e.target.value, setFirstName)
            }
            onBlur={() => validateSingleField("firstName")}
            error={errors.firstName}
          />

          <Input
            label="Last Name"
            name="lastName"
            autoComplete="family-name"
            placeholder="Deshmukh"
            maxLength={50}
            disabled={submitting}
            value={lastName}
            onChange={(e) =>
              handleNameChange("lastName", e.target.value, setLastName)
            }
            onBlur={() => validateSingleField("lastName")}
            error={errors.lastName}
          />
        </div>

        <Input
          label="Email Address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.in"
          maxLength={254}
          disabled={submitting}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value.replace(/\s+/g, ""));
            clearError("email");
          }}
          onBlur={() => validateSingleField("email")}
          error={errors.email}
        />

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="register-phone"
              className="block text-xs font-semibold tracking-[0.1em] text-plum uppercase"
            >
              Mobile Number (India)
            </label>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                isPhoneValid
                  ? "text-emerald-600"
                  : phone.length > 0
                    ? "text-charcoal/65"
                    : "text-charcoal/45"
              }`}
            >
              {isPhoneValid ? <Check className="h-3 w-3" /> : null}
              {phone.length}/10 digits
            </span>
          </div>
          <div className="relative flex items-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 rounded-md bg-peach px-2 py-1 text-xs font-semibold text-aubergine"
            >
              +91
            </span>
            <input
              id="register-phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              pattern="[6-9][0-9]{9}"
              maxLength={10}
              autoComplete="tel-national"
              placeholder="9876543210"
              disabled={submitting}
              value={phone}
              onKeyDown={handlePhoneKeyDown}
              onChange={(e) => handlePhoneChange(e.target.value)}
              onBlur={() => validateSingleField("phone")}
              aria-invalid={errors.phone ? "true" : undefined}
              className={`w-full rounded-xl border bg-ivory py-3 pr-4 pl-16 text-sm text-charcoal placeholder:text-charcoal/45 transition-colors focus:border-plum focus:outline-none disabled:opacity-60 ${
                errors.phone ? "border-error" : "border-blush/75"
              }`}
            />
          </div>
          {errors.phone ? (
            <p className="mt-1.5 text-xs font-medium text-error">
              {errors.phone}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-charcoal/60">
              10 numeric digits only, starting with 6, 7, 8, or 9. One unique number per account.
            </p>
          )}
        </div>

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
              placeholder="Min 8 chars, A–Z, a–z, 0–9 & symbol"
              maxLength={72}
              disabled={submitting}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError("password");
              }}
              onBlur={() => validateSingleField("password")}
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
          <div className="mt-2 flex flex-wrap gap-1.5">
            {passwordChecks.map((rule) => (
              <span
                key={rule.label}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  rule.met
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-peach/60 text-charcoal/60"
                }`}
              >
                <Check
                  className={`h-3 w-3 ${rule.met ? "opacity-100" : "opacity-35"}`}
                />
                {rule.label}
              </span>
            ))}
          </div>
        </div>

        <div>
          <Input
            label="Confirm Password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            maxLength={72}
            disabled={submitting}
            value={confirmPassword}
            onChange={(e) => {
              const nextVal = e.target.value;
              setConfirmPassword(nextVal);
              if (nextVal && password && nextVal !== password) {
                setFieldError("confirmPassword", "Passwords do not match");
              } else {
                clearError("confirmPassword");
              }
            }}
            onBlur={() => validateSingleField("confirmPassword")}
            error={errors.confirmPassword}
          />
          {!errors.confirmPassword &&
          confirmPassword.length > 0 &&
          confirmPassword === password ? (
            <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
              <Check className="h-3.5 w-3.5" />
              Passwords match
            </p>
          ) : null}
        </div>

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
