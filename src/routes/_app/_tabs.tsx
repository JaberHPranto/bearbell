import { createFileRoute, Outlet } from '@tanstack/react-router';
import { TabBar } from '@/app/tab-bar';

/** Screens with the bottom tab bar. The active workout lives outside this layout. */
export const Route = createFileRoute('/_app/_tabs')({
  component: TabsLayout,
});

function TabsLayout() {
  return (
    <>
      <main className="mx-auto max-w-lg px-3.5 pt-4 pb-[calc(7rem+env(safe-area-inset-bottom,0px))]">
        <Outlet />
      </main>
      <TabBar />
    </>
  );
}
