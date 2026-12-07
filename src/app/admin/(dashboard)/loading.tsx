export default function AdminDashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading admin dashboard">
      {/* Header banner skeleton */}
      <div className="h-24 rounded-3xl bg-gradient-to-r from-[#2399DC]/25 via-[#FFD52E]/20 to-[#1677BB]/25" />

      {/* 4 KPI cards skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          "border-[#9BD6F7] bg-[#E8F5FC]/60",
          "border-[#FFE373] bg-[#FFF5C7]/60",
          "border-[#A7F3D0] bg-[#ECFDF5]/60",
          "border-[#FAC1C4] bg-[#FCE7E8]/60",
        ].map((cardTone, idx) => (
          <div
            key={idx}
            className={`h-28 rounded-3xl border-2 p-5 ${cardTone}`}
          >
            <div className="h-3 w-24 rounded-full bg-white/80" />
            <div className="mt-4 h-7 w-28 rounded-xl bg-white/90" />
          </div>
        ))}
      </div>

      {/* Main content panels skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-72 rounded-3xl border border-[#DCEEF9] bg-white p-6 lg:col-span-8">
          <div className="h-5 w-44 rounded-lg bg-[#E8F5FC]" />
          <div className="mt-6 space-y-3">
            <div className="h-10 rounded-xl bg-[#F4F8FB]" />
            <div className="h-10 rounded-xl bg-[#F4F8FB]" />
            <div className="h-10 rounded-xl bg-[#F4F8FB]" />
          </div>
        </div>
        <div className="h-72 rounded-3xl border border-[#DCEEF9] bg-white p-6 lg:col-span-4">
          <div className="h-5 w-36 rounded-lg bg-[#FFF5C7]" />
          <div className="mt-6 space-y-3">
            <div className="h-12 rounded-xl bg-[#F4F8FB]" />
            <div className="h-12 rounded-xl bg-[#F4F8FB]" />
            <div className="h-12 rounded-xl bg-[#F4F8FB]" />
          </div>
        </div>
      </div>
    </div>
  );
}
