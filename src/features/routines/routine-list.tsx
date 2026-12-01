import { Add01Icon } from '@hugeicons/core-free-icons';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useAddonRoutine, useRoutineLibrary, useRoutineUsage } from '@/data/routines';
import { Button } from '@/ui/button';
import { EmptyState } from '@/ui/empty-state';
import { Icon } from '@/ui/icon';
import { riseItem, staggerList } from '@/ui/motion';
import { NewRoutineSheet, RoutineRow, usageLine } from './routine-row';

/** Plan › Routines: the library. Every routine once, with where it is planned. */
export function RoutineList() {
  const routines = useRoutineLibrary();
  const usage = useRoutineUsage();
  const addons = useAddonRoutine();
  const [creating, setCreating] = useState(false);
  if (!routines || !usage) return null;

  return (
    <div className="flex flex-col gap-3">
      <p className="px-1 text-[13px] font-bold text-muted">
        A routine is one workout: muscle slots, each with exercises to pick from. Build it once,
        then place it on any day in Week.
      </p>

      {routines.length === 0 ? (
        <EmptyState pose="clipboard" title="No routines yet">
          Make your first one, or create a program from a template in Week.
        </EmptyState>
      ) : (
        <motion.ul
          variants={staggerList}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-2"
        >
          {routines.map((summary) => (
            <motion.li key={summary.routine.id} variants={riseItem}>
              <RoutineRow summary={summary} detail={usageLine(usage.get(summary.routine.id))} />
            </motion.li>
          ))}
        </motion.ul>
      )}

      <Button variant="soft" onClick={() => setCreating(true)}>
        <Icon icon={Add01Icon} size={20} strokeWidth={2.4} />
        New routine
      </Button>

      {addons && (
        <section className="flex flex-col gap-2">
          <h3 className="px-1 text-xs font-extrabold tracking-wide text-muted uppercase">
            Add-ons
          </h3>
          <RoutineRow summary={addons} />
          <p className="px-1 text-[13px] font-bold text-muted">
            Quick extras you can add to any workout with one tap (shrugs, abs, forearms). Never
            planned on a day.
          </p>
        </section>
      )}

      <NewRoutineSheet open={creating} onOpenChange={setCreating} />
    </div>
  );
}
