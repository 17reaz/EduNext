import { Fragment } from "react";

function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-md bg-muted ${className}`} />;
}

export default function AppLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-muted/30" role="status" aria-label="Loading EduNex" aria-busy="true">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 border-r bg-background p-4 lg:flex lg:flex-col">
          <div className="flex h-12 items-center gap-3 border-b pb-4">
            <SkeletonBlock className="size-9 rounded-md" />
            <div className="flex-1 space-y-2">
              <SkeletonBlock className="h-3.5 w-24" />
              <SkeletonBlock className="h-2.5 w-32" />
            </div>
          </div>
          <div className="space-y-3 pt-6">
            <SkeletonBlock className="h-9 w-full" />
            {Array.from({ length: 9 }).map((_, index) => (
              <Fragment key={index}>
                <div className="flex items-center gap-3 px-2 py-1.5">
                  <SkeletonBlock className="size-4 rounded" />
                  <SkeletonBlock className={`h-3 ${index % 3 === 0 ? "w-28" : "w-36"}`} />
                </div>
              </Fragment>
            ))}
          </div>
          <div className="mt-auto space-y-3 border-t pt-4">
            <SkeletonBlock className="h-3 w-32" />
            <SkeletonBlock className="h-3 w-24" />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex h-16 items-center justify-between border-b bg-background px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <SkeletonBlock className="size-9 rounded-md" />
              <SkeletonBlock className="h-4 w-36 sm:w-48" />
            </div>
            <div className="flex items-center gap-2">
              <SkeletonBlock className="hidden h-9 w-52 rounded-md sm:block" />
              <SkeletonBlock className="size-9 rounded-md" />
              <SkeletonBlock className="size-9 rounded-md" />
              <SkeletonBlock className="size-9 rounded-full" />
            </div>
          </header>

          <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
            <div className="space-y-2">
              <SkeletonBlock className="h-3 w-32" />
              <SkeletonBlock className="h-7 w-56 max-w-full" />
              <SkeletonBlock className="h-3 w-64 max-w-full" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="space-y-4 rounded-lg border bg-background p-5">
                  <div className="flex items-center justify-between">
                    <SkeletonBlock className="h-3 w-24" />
                    <SkeletonBlock className="size-9 rounded-md" />
                  </div>
                  <SkeletonBlock className="h-8 w-20" />
                  <SkeletonBlock className="h-3 w-32" />
                </div>
              ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
              <SkeletonBlock className="h-64 rounded-lg" />
              <SkeletonBlock className="h-64 rounded-lg" />
            </div>
            <p className="sr-only">Loading your school workspace…</p>
          </main>
        </div>
      </div>
    </div>
  );
}
