import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="overflow-hidden rounded-3xl border-2 border-[#DCEEF9] bg-white shadow-xs">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#2399DC] via-[#FFD52E] to-[#EF3D45]" />
      <div className="flex flex-col items-center justify-center px-6 py-11 text-center">
        {icon ? (
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F5FC] text-[#1677BB] ring-4 ring-[#FFF5C7]">
            {icon}
          </div>
        ) : (
          <span className="mb-3 font-script text-4xl font-bold text-[#2399DC]">
            UT
          </span>
        )}
        <h2 className="font-serif text-2xl font-bold text-[#242424] sm:text-3xl">
          {title}
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#526071]">
          {description}
        </p>
        {actionLabel && actionHref ? (
          <Link href={actionHref} className={buttonClasses({ className: "mt-6" })}>
            {actionLabel}
          </Link>
        ) : actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className={buttonClasses({ className: "mt-6" })}
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
