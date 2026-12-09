export function SkeletonCard(): React.JSX.Element {
  return (
    <div className="rounded-3xl border border-line bg-surface p-7">
      <div className="flex items-center gap-2">
        <div className="h-5 w-14 rounded-full shimmer" />
        <div className="h-5 w-9 rounded-full shimmer" />
      </div>
      <div className="mt-4 h-10 w-56 rounded-lg shimmer" />
      <div className="mt-3 h-4 w-32 rounded shimmer" />
      <div className="mt-7 space-y-2.5">
        <div className="h-4 w-full rounded shimmer" />
        <div className="h-4 w-11/12 rounded shimmer" />
        <div className="h-4 w-3/4 rounded shimmer" />
      </div>
      <div className="mt-7 space-y-3">
        <div className="h-20 w-full rounded-xl shimmer" />
        <div className="h-4 w-2/3 rounded shimmer" />
        <div className="h-4 w-1/2 rounded shimmer" />
      </div>
    </div>
  )
}
