export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[3/4] w-full bg-surface-muted" />
      <div className="mt-3 space-y-2">
        <div className="h-3 w-1/3 bg-surface-muted" />
        <div className="h-4 w-3/4 bg-surface-muted" />
        <div className="h-4 w-1/4 bg-surface-muted" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}
