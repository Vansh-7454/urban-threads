import { ProductGridSkeleton } from "@/components/ui/loading-skeleton";

export default function CategoryLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-10 h-16 w-64 animate-pulse bg-surface-muted" />
      <ProductGridSkeleton count={6} />
    </div>
  );
}
