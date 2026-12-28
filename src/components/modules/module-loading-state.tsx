type Props = { label: string };

function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={"animate-pulse rounded-md bg-muted " + className} />;
}

export default function ModuleLoadingState({ label }: Props) {
  return (
    <section role="status" aria-busy="true" aria-label={"Loading " + label} className="space-y-5">
      <span className="sr-only">Loading {label}…</span>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-3 rounded-lg border bg-card p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-32 max-w-full" />
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="flex items-center justify-between border-b p-4">
          <div className="space-y-2"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-52 max-w-full" /></div>
          <Skeleton className="h-9 w-20" />
        </div>
        <div className="space-y-4 p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4">
              <Skeleton className="size-9 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-3 w-2/5" /><Skeleton className="h-3 w-3/5 max-w-full" /></div>
              <Skeleton className="h-7 w-16 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
