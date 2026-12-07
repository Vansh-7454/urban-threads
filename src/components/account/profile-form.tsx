"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { updateProfileSchema } from "@/lib/validators/auth";
import type { ApiResponse } from "@/types";
import type { PublicUser } from "@/types/auth";

type ProfileField = "firstName" | "lastName" | "phone";
type ProfileErrors = Partial<Record<ProfileField, string>>;

interface ProfileFormProps {
  initialUser: PublicUser;
}

export function ProfileForm({ initialUser }: ProfileFormProps) {
  const router = useRouter();
  const { setUser } = useAuth();

  const [firstName, setFirstName] = useState(initialUser.firstName);
  const [lastName, setLastName] = useState(initialUser.lastName);
  const [phone, setPhone] = useState(initialUser.phone);
  const [submitting, setSubmitting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<ProfileErrors>({});

  function clearError(field: ProfileField) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (savedNotice) setSavedNotice(false);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSavedNotice(false);

    const parsed = updateProfileSchema.safeParse({
      firstName,
      lastName,
      phone,
    });

    if (!parsed.success) {
      const nextErrors: ProfileErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as ProfileField | undefined;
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
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as ApiResponse<{
        user: PublicUser;
      }>;

      if (!response.ok || !payload.success) {
        const msg = !payload.success
          ? payload.error.message
          : "Unable to save profile changes right now.";
        const details = !payload.success ? payload.error.details : undefined;

        if (details) {
          setErrors({
            firstName: details.firstName?.[0],
            lastName: details.lastName?.[0],
            phone: details.phone?.[0],
          });
        }
        setFormError(msg);
        return;
      }

      setUser(payload.data.user);
      setFirstName(payload.data.user.firstName);
      setLastName(payload.data.user.lastName);
      setPhone(payload.data.user.phone);
      setSavedNotice(true);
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
    <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs sm:p-8">
      <h2 className="font-serif text-2xl font-semibold text-aubergine sm:text-3xl">
        Personal Information
      </h2>
      <p className="mt-1.5 text-sm text-charcoal/75">
        Changes saved here update your URBAN THREADS account immediately.
      </p>

      {savedNotice ? (
        <div
          role="status"
          className="mt-6 flex items-start gap-2.5 rounded-2xl border border-sage/65 bg-sage/15 p-4 text-xs leading-relaxed text-aubergine"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-plum" />
          <span>Your profile details have been updated.</span>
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

      <form onSubmit={handleSubmit} noValidate className="mt-7 max-w-xl space-y-5">
        <Input
          label="Email Address (Read-Only)"
          name="email"
          type="email"
          value={initialUser.email}
          disabled
          readOnly
          hint="Your registered email address is your primary sign-in identifier and cannot be modified."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="First Name"
            name="firstName"
            autoComplete="given-name"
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

        <div className="pt-2">
          <Button type="submit" size="lg" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving Changes...</span>
              </>
            ) : (
              "Save Profile Changes"
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
