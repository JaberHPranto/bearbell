import { Drawer } from '@base-ui/react/drawer';
import type { ReactNode } from 'react';
import { cn } from './cn';

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
};

/**
 * Bottom sheet on Base UI's Drawer: swipe down or tap outside to close, focus is trapped while
 * open, and the title labels the dialog for screen readers.
 */
export function Sheet({ open, onOpenChange, title, description, children, className }: SheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-50 min-h-dvh bg-black opacity-[calc(0.45*(1-var(--drawer-swipe-progress)))] transition-opacity duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-swiping:duration-0" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
          <Drawer.Popup
            className={cn(
              '-mb-12 flex max-h-[calc(92dvh+3rem)] w-full max-w-lg flex-col rounded-t-[28px] bg-surface px-4 pt-2.5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px)+3rem)] text-ink outline-none',
              'overflow-y-auto overscroll-contain [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)]',
              'data-starting-style:[transform:translateY(calc(100%-3rem+2px))] data-ending-style:[transform:translateY(calc(100%-3rem+2px))] data-swiping:select-none',
              className,
            )}
          >
            <div aria-hidden className="mx-auto mb-3 h-1.5 w-11 shrink-0 rounded-full bg-line" />
            <Drawer.Content className="flex flex-col gap-4">
              <div>
                <Drawer.Title className="font-display text-[22px] font-semibold">
                  {title}
                </Drawer.Title>
                {description && (
                  <Drawer.Description className="mt-0.5 text-sm text-muted">
                    {description}
                  </Drawer.Description>
                )}
              </div>
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
