"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Info, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { forgotPasswordSchema } from "@/lib/validators/auth";
import type { ApiResponse } from "@/types";

interface ForgotPasswordApiData {
  emailDeliveryConfigured: boolean;
  message: string;
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ForgotPasswordApiData | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setResult(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Enter a valid email");
      return;
    }

    setFieldError(undefined);
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload =
        (await response.json()) as ApiResponse<ForgotPasswordApiData>;

      if (!response.ok || !payload.success) {
        const msg = !payload.success
          ? payload.error.message
          : "Unable to process password reset request.";
        setFormError(msg);
        return;
      }

      setResult(payload.data);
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
        Reset <span className="italic text-plum">Password</span>
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-charcoal/75">
        Enter the email address associated with your URBAN THREADS account to
        generate a secure, time-limited password reset token.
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

      {result ? (
        <div
          role="status"
          className={`mt-6 flex items-start gap-2.5 rounded-2xl border p-4 text-xs leading-relaxed ${
            result.emailDeliveryConfigured
              ? "border-sage/65 bg-sage/15 text-aubergine"
              : "border-caramel/45 bg-peach/65 text-charcoal"
          }`}
        >
          {result.emailDeliveryConfigured ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          )}
          <span>{result.message}</span>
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
            if (fieldError) setFieldError(undefined);
          }}
          error={fieldError}
        />

        <Button type="submit" size="lg" fullWidth disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Processing Request...</span>
            </>
          ) : (
            "Request Password Reset"
          )}
        </Button>
      </form>
    </div>
  );
}
