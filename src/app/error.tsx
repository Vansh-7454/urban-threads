"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";

interface RootErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RootError({ error, reset }: RootErrorProps) {
  useEffect(() => {
    console.error("[URBAN THREADS Error Boundary]", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-center text-charcoal">
      <div className="w-full max-w-md rounded-3xl border border-blush/65 bg-ivory p-8 shadow-sm sm:p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-peach text-plum">
          <AlertCircle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 font-serif text-3xl font-semibold text-aubergine">
          Something Interrupted the Showroom
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-charcoal/75">
          We encountered a temporary issue while loading this page. Your cart,
          account, and orders remain completely safe.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button type="button" onClick={reset}>
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </Button>
          <Link
            href="/"
            className={buttonClasses({ variant: "outline", size: "md" })}
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
