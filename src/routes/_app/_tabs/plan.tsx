import { createFileRoute, Link, Outlet } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/_tabs/plan')({
  component: PlanLayout,
});

const tabClass =
  'flex min-h-11 flex-1 items-center justify-center rounded-xl text-sm font-extrabold text-muted data-[status=active]:bg-surface data-[status=active]:text-ink data-[status=active]:shadow-card';

function PlanLayout() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="px-1 font-display text-[26px] font-bold">Plan</h1>
      <nav aria-label="Plan sections" className="flex gap-1 rounded-2xl bg-sub p-1">
        <Link to="/plan" activeOptions={{ exact: true }} className={tabClass}>
          Week
        </Link>
        <Link to="/plan/routines" className={tabClass}>
          Routines
        </Link>
        <Link to="/plan/exercises" className={tabClass}>
          Exercises
        </Link>
      </nav>
      <Outlet />
    </div>
  );
}
