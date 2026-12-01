import { createFileRoute, Outlet, useRouterState } from '@tanstack/react-router';
import { motion } from 'motion/react';
import { TabBar } from '@/app/tab-bar';

/** Screens with the bottom tab bar. The active workout lives outside this layout. */
export const Route = createFileRoute('/_app/_tabs')({
  component: TabsLayout,
});

function TabsLayout() {
  // Top-level tab ("/progress/history" belongs to Progress): switching tabs fades the page in.
  const tab = useRouterState({ select: (s) => s.location.pathname.split('/')[1] ?? '' });
  return (
    <>
      <motion.main
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-lg px-3.5 pt-4 pb-[calc(7rem+env(safe-area-inset-bottom,0px))]"
      >
        <Outlet />
      </motion.main>
      <TabBar />
    </>
  );
}
