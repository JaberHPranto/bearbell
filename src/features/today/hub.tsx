import { Link, type LinkProps } from '@tanstack/react-router';
import { motion } from 'motion/react';
import { useAwards } from '@/data/awards';
import { useBodyWeights } from '@/data/body';
import { useSessionList } from '@/data/history';
import { usePrograms } from '@/data/programs';
import { useRoutines } from '@/data/routines';
import { riseItem, spring, staggerList } from '@/ui/motion';

type Folder = {
  to: LinkProps['to'];
  title: string;
  detail: string | undefined;
  sticker: string;
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Shortcuts to the places that live a tap deeper: folders with Kuma peeking out. */
export function Hub() {
  const programs = usePrograms();
  const routines = useRoutines(programs?.active?.id);
  const sessions = useSessionList();
  const awards = useAwards();
  const weights = useBodyWeights();
  const latest = weights?.[0];

  const folders: Folder[] = [
    {
      to: '/plan',
      title: 'Routines',
      detail: routines && plural(routines.length, 'routine'),
      sticker: 'clipboard',
    },
    {
      to: '/progress/history',
      title: 'History',
      detail:
        sessions && (sessions.length ? plural(sessions.length, 'workout') : 'No workouts yet'),
      sticker: 'thinking',
    },
    {
      to: '/awards',
      title: 'Awards',
      detail: awards && `${awards.earnedAt.size} earned`,
      sticker: 'new-pr',
    },
    {
      to: '/profile',
      title: 'Body',
      detail: weights && (latest ? `${latest.kg} kg` : 'No weigh-ins'),
      sticker: 'flexing',
    },
  ];

  return (
    <motion.nav
      aria-label="Shortcuts"
      variants={staggerList}
      initial="hidden"
      animate="show"
      className="grid grid-cols-2 gap-3"
    >
      {folders.map((f) => (
        <FolderTile key={f.title} folder={f} />
      ))}
    </motion.nav>
  );
}

function FolderTile({ folder }: { folder: Folder }) {
  return (
    <motion.div variants={riseItem}>
      <Link
        to={folder.to}
        className="block outline-none focus-visible:outline-3 focus-visible:outline-ember rounded-card"
      >
        <motion.div initial="rest" whileHover="lift" whileTap="lift" className="relative h-[138px]">
          {/* Back of the folder, with its tab */}
          <div aria-hidden className="absolute inset-x-0 top-5 bottom-0 rounded-card bg-sub">
            <div className="absolute -top-2.5 left-0 h-6 w-[46%] rounded-t-2xl bg-sub" />
          </div>
          <motion.img
            src={`/kuma/stickers/sticker-${folder.sticker}.webp`}
            alt=""
            aria-hidden
            draggable={false}
            width={78}
            height={78}
            variants={{ rest: { y: 0, rotate: -6 }, lift: { y: -12, rotate: 4 } }}
            transition={spring.snappy}
            className="absolute top-0 left-1/2 z-10 -ml-[39px] size-[78px] object-contain"
          />
          {/* Front of the folder */}
          <div className="absolute inset-x-0 top-[58px] bottom-0 z-20 flex flex-col justify-between rounded-card border border-line bg-surface px-3.5 py-3 shadow-card">
            <span className="font-display text-[19px] font-semibold leading-tight">
              {folder.title}
            </span>
            <span className="text-[13px] font-bold text-muted">{folder.detail ?? ' '}</span>
          </div>
        </motion.div>
      </Link>
    </motion.div>
  );
}
