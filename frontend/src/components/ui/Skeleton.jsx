import clsx from "clsx";

export function Skeleton({ className }) {
  return <div className={clsx("skeleton rounded-lg", className)} aria-hidden="true" />;
}

export function KpiSkeletonGrid({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border bg-surface p-5 shadow-card space-y-3">
          <div className="flex justify-between items-center">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-8 w-8 rounded-xl" />
          </div>
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3 w-36" />
        </div>
      ))}
    </div>
  );
}
