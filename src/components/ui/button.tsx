import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "accent"
  | "navy"
  | "danger"
  | "sunshine";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#2399DC] text-white border border-[#1677BB] shadow-xs hover:bg-[#1677BB] active:scale-[0.98]",
  secondary:
    "bg-white text-[#242424] border border-[#D6E4F0] hover:bg-[#E8F5FC] active:scale-[0.98]",
  outline:
    "bg-transparent text-[#242424] border border-[#CBD5E1] hover:border-[#2399DC] hover:bg-[#E8F5FC]/70 active:scale-[0.98]",
  ghost:
    "bg-transparent text-[#242424] border border-transparent hover:bg-[#E8F5FC]/70 active:scale-[0.98]",
  accent:
    "bg-[#EF3D45] text-white border border-[#EF3D45] shadow-xs hover:bg-[#D92D36] active:scale-[0.98]",
  navy:
    "bg-[#1677BB] text-white border border-[#1677BB] hover:bg-[#12629C] active:scale-[0.98]",
  danger:
    "bg-[#EF3D45] text-white border border-[#EF3D45] hover:opacity-90 active:scale-[0.98]",
  sunshine:
    "bg-[#FFD52E] text-[#242424] border border-[#F5C518] font-semibold shadow-xs hover:bg-[#F7CA18] active:scale-[0.98]",
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "px-4 py-2 text-xs",
  md: "px-6 py-2.5 text-sm",
  lg: "px-7 py-3 text-sm",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-sans font-semibold transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
    VARIANT_STYLES[variant],
    SIZE_STYLES[size],
    fullWidth && "w-full",
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, fullWidth, className })}
      {...props}
    />
  );
}
