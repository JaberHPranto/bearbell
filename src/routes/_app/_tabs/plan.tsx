import { createFileRoute, Outlet } from '@tanstack/react-router';
import { SegmentedNav } from '@/ui/segmented-nav';

export const Route = createFileRoute('/_app/_tabs/plan')({
  component: PlanLayout,
});

function PlanLayout() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="px-1 font-display text-[26px] font-bold">Plan</h1>
      <SegmentedNav
        id="plan"
        label="Plan sections"
        items={[
          { to: '/plan', label: 'Week', exact: true },
          { to: '/plan/routines', label: 'Routines' },
          { to: '/plan/exercises', label: 'Exercises' },
        ]}
      />
      <div className="vt-section-body">
        <Outlet />
      </div>
    </div>
  );
}
