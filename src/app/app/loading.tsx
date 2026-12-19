export default function AppLoading() {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری">
      <div className="route-loader"><span /></div>
      <div className="space-y-5 anim-fade">
        <div className="space-y-2">
          <div className="skeleton h-3 w-24 rounded" />
          <div className="skeleton h-7 w-56 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}
        </div>
        <div className="skeleton h-72 rounded-2xl" />
      </div>
    </div>
  );
}
