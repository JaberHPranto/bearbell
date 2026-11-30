const PIECES = Array.from({ length: 28 }, (_, i) => i);
const COLORS = ['var(--ember)', 'var(--honey)', 'var(--mint)', 'var(--ember-soft)'];

/**
 * A short burst of confetti that falls once and is gone. Pure CSS; people who ask for reduced
 * motion get nothing (see app.css).
 */
export function Confetti() {
  return (
    <div
      aria-hidden
      className="confetti pointer-events-none fixed inset-x-0 top-0 z-40 h-dvh overflow-hidden"
    >
      {PIECES.map((i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: COLORS[i % COLORS.length],
            animationDelay: `${(i % 7) * 90}ms`,
            animationDuration: `${1800 + ((i * 131) % 900)}ms`,
            transform: `rotate(${(i * 53) % 360}deg)`,
          }}
        />
      ))}
    </div>
  );
}
