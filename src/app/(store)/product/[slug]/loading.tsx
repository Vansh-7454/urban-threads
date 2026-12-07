export default function ProductDetailLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="grid animate-pulse grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="aspect-[3/4] bg-surface-muted lg:col-span-7" />
        <div className="space-y-4 lg:col-span-5">
          <div className="h-4 w-1/3 bg-surface-muted" />
          <div className="h-10 w-3/4 bg-surface-muted" />
          <div className="h-6 w-1/4 bg-surface-muted" />
          <div className="mt-8 h-32 w-full bg-surface-muted" />
        </div>
      </div>
    </div>
  );
}
