import { createFileRoute, Link, Outlet } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/_tabs/progress')({
  component: ProgressLayout,
});

const tabClass =
  'flex min-h-11 flex-1 items-center justify-center rounded-xl text-sm font-extrabold text-muted data-[status=active]:bg-surface data-[status=active]:text-ink data-[status=active]:shadow-card';

function ProgressLayout() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="px-1 font-display text-[26px] font-bold">Progress</h1>
      <nav aria-label="Progress sections" className="flex gap-1 rounded-2xl bg-sub p-1">
        <Link to="/progress" activeOptions={{ exact: true }} className={tabClass}>
          Stats
        </Link>
        <Link to="/progress/history" className={tabClass}>
          History
        </Link>
      </nav>
      <Outlet />
    </div>
  );
}
