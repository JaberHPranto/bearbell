export function Wordmark({ className = 'text-3xl' }: { className?: string }) {
  return (
    <span className={`font-display font-bold tracking-tight text-ink ${className}`}>
      Bear<span className="text-ember">bell</span>
    </span>
  );
}
