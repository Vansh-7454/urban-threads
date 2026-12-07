export default function AccountLoading() {
  return (
    <div
      className="min-h-[72vh] bg-[#F4F7FB] animate-pulse"
      aria-busy="true"
      aria-label="Loading account page"
    >
      {/* Top gradient banner skeleton */}
      <div className="h-32 w-full bg-gradient-to-r from-[#2399DC]/30 via-[#1B86C9]/25 to-[#1677BB]/30" />

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Sidebar skeleton */}
        <div className="space-y-2.5 lg:col-span-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-11 rounded-2xl border border-[#E2E8F0] bg-white"
            />
          ))}
        </div>

        {/* Main content skeleton */}
        <div className="space-y-6 lg:col-span-9">
          <div className="h-52 rounded-3xl border border-[#E2E8F0] bg-white p-6">
            <div className="h-5 w-44 rounded-lg bg-[#E8F5FC]" />
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="h-14 rounded-2xl bg-[#F4F7FB]" />
              <div className="h-14 rounded-2xl bg-[#F4F7FB]" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="h-44 rounded-3xl border border-[#DCEEF9] bg-white" />
            <div className="h-44 rounded-3xl border border-[#FFE373]/70 bg-white" />
            <div className="h-44 rounded-3xl border border-[#FAC1C4]/80 bg-white" />
          </div>
        </div>
      </div>
    </div>
  );
}
