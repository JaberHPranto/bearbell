import { Link } from '@tanstack/react-router';
import { motion } from 'motion/react';
import { type DayDetail, useDayDetail } from '@/data/days';
import { buttonVariants } from '@/ui/button';
import { cn } from '@/ui/cn';
import { Kuma } from '@/ui/kuma';
import { riseItem, staggerList } from '@/ui/motion';
import { Sheet } from '@/ui/sheet';
import { FACES, SCALES } from '../checkin/daily-check-in';
import { FOOD_DOT, FOOD_LABEL } from '../checkin/food-style';

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
export const dayTitle = (iso: string) => dayFormat.format(new Date(`${iso}T00:00:00`));

const PROTEIN_TEXT = { yes: 'protein hit', unsure: 'protein unsure', no: 'low protein' } as const;

const kg = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });

/** Everything logged on one day: the workout, how it felt, and food. */
export function DaySheet({ date, onClose }: { date: string | null; onClose: () => void }) {
  const detail = useDayDetail(date);
  return (
    <Sheet
      open={date !== null}
      onOpenChange={(open) => !open && onClose()}
      title={date ? dayTitle(date) : ''}
    >
      {detail && <DayBody detail={detail} />}
    </Sheet>
  );
}

function DayBody({ detail }: { detail: DayDetail }) {
  const { workouts, daily, food } = detail;
  if (workouts.length === 0 && !daily && !food) {
    return (
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <Kuma pose="sleeping" size={130} />
        <p className="font-bold text-muted">Nothing logged this day.</p>
      </div>
    );
  }
  const face = FACES.find((f) => f.value === daily?.quality);

  return (
    <motion.div
      variants={staggerList}
      initial="hidden"
      animate="show"
      className="flex flex-col gap-3"
    >
      {workouts.map((w) => (
        <motion.section
          key={w.id}
          variants={riseItem}
          className="flex flex-col gap-2 rounded-tile bg-sub p-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate font-display text-lg font-semibold">{w.title}</h3>
            <span className="shrink-0 text-[13px] font-bold text-muted">{w.minutes} min</span>
          </div>
          <p className="text-[13px] font-bold text-muted">
            {w.sets} sets · {kg.format(w.volumeKg)} kg volume
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            {w.exercises.map((e) => (
              <li key={e.id} className="flex justify-between gap-2">
                <span className="truncate font-bold">{e.name}</span>
                {e.top && (
                  <span className="shrink-0 font-extrabold tabular-nums">
                    {kg.format(e.top.weightKg)} kg × {e.top.reps}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <Link
            to="/sessions/$sessionId"
            params={{ sessionId: w.id }}
            className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'mt-1' })}
          >
            Open workout
          </Link>
        </motion.section>
      ))}

      {daily && (
        <motion.section variants={riseItem} className="flex flex-col gap-2">
          <h3 className="text-xs font-extrabold tracking-wide text-muted uppercase">How it felt</h3>
          <div className="flex items-center gap-3">
            {face && <Kuma pose={face.pose} size={52} />}
            <div className="flex flex-col gap-1">
              {face && <span className="font-display text-lg font-semibold">{face.label}</span>}
              <div className="flex flex-wrap gap-1.5">
                {SCALES.map(({ key, label, options }) => {
                  const v = daily[key];
                  return v === null ? null : (
                    <span
                      key={key}
                      className="rounded-full bg-sub px-2.5 py-1 text-xs font-extrabold"
                    >
                      {label}: {options[v - 1]}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
          {daily.note && <p className="text-sm">{daily.note}</p>}
        </motion.section>
      )}

      {food && (
        <motion.section variants={riseItem} className="flex flex-col gap-2">
          <h3 className="text-xs font-extrabold tracking-wide text-muted uppercase">Food</h3>
          <p className="flex items-center gap-2 font-extrabold">
            <span
              aria-hidden
              className={cn('size-4 rounded-full border-2', FOOD_DOT[food.rating])}
            />
            {FOOD_LABEL[food.rating]}
            {food.protein && (
              <span className="font-bold text-muted">· {PROTEIN_TEXT[food.protein]}</span>
            )}
          </p>
          {food.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {food.tags.map((t) => (
                <span key={t} className="rounded-full bg-sub px-2.5 py-1 text-xs font-extrabold">
                  {t}
                </span>
              ))}
            </div>
          )}
          {food.note && <p className="text-sm">{food.note}</p>}
        </motion.section>
      )}
    </motion.div>
  );
}
