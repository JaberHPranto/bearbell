import { createFileRoute, Outlet } from '@tanstack/react-router';
import { SegmentedNav } from '@/ui/segmented-nav';

export const Route = createFileRoute('/_app/_tabs/progress')({
  component: ProgressLayout,
});

function ProgressLayout() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="px-1 font-display text-[26px] font-bold">Progress</h1>
      <SegmentedNav
        id="progress"
        label="Progress sections"
        items={[
          { to: '/progress', label: 'Stats', exact: true },
          { to: '/progress/history', label: 'History' },
        ]}
      />
      <div className="vt-section-body">
        <Outlet />
      </div>
    </div>
  );
}
