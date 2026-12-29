import * as React from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { Scroll, Sheet } from '@silk-hq/components';
import { X } from 'lucide-react';
import { buttonVariants } from './button';
import { cn } from '@/lib/utils';

const DARK_SURFACE = 'border border-ln bg-[rgba(23,22,18,0.96)] text-tx backdrop-blur-[16px]';
const LIGHT_SURFACE = 'bg-bone text-bink';

const DialogMobileContext = React.createContext<(() => void) | null>(null);

function useIsMobile(): boolean {
  const [mobile, setMobile] = React.useState(false);
  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(max-width: 900px)');
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  return mobile;
}

function Dialog({
  open,
  onOpenChange,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const mobile = useIsMobile();
  if (mobile) {
    const close = () => onOpenChange?.(false, undefined as never);
    return (
      <DialogMobileContext.Provider value={close}>
        {children as React.ReactNode}
      </DialogMobileContext.Provider>
    );
  }
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} {...props}>
      {children}
    </DialogPrimitive.Root>
  );
}

function DialogContent({
  className,
  children,
  tone = 'dark',
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Popup> & { tone?: 'light' | 'dark' }) {
  const mobileClose = React.useContext(DialogMobileContext);
  const [presented, setPresented] = React.useState(true);
  const [activeDetent, setActiveDetent] = React.useState(1);
  const closeTimer = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    };
  }, []);

  if (mobileClose) {
    return (
      <Sheet.Root
        license="commercial"
        sheetRole="dialog"
        presented={presented}
        onPresentedChange={(next) => {
          setPresented(next);
          if (next) setActiveDetent(1);
          if (!next) {
            if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
            closeTimer.current = window.setTimeout(() => mobileClose(), 320);
          }
        }}
        activeDetent={activeDetent}
        onActiveDetentChange={setActiveDetent}
      >
        <Sheet.Portal>
          <Sheet.View
            className="top-0 z-[70] h-[calc(var(--silk-100-lvh-dvh-pct)+60px)]"
            detents="72lvh"
            nativeEdgeSwipePrevention={true}
            swipeOvershoot={false}
            inertOutside={true}
          >
            <Sheet.Backdrop themeColorDimming="auto" className="bg-[rgba(10,9,7,0.55)]" />
            <Sheet.Content
              className={cn(
                'flex h-[calc(100%-max(env(safe-area-inset-top),6px))] w-full max-w-[640px] flex-col overflow-hidden rounded-t-[32px] outline-none',
                tone === 'dark' ? 'text-tx' : 'text-bink',
              )}
            >
              <Sheet.BleedingBackground
                className={cn(
                  'rounded-t-[32px] border border-b-0 border-ln shadow-[0_-18px_50px_rgba(0,0,0,0.55)]',
                  tone === 'dark' ? 'bg-[rgba(23,22,18,0.97)] backdrop-blur-[16px]' : 'bg-bone',
                )}
              />
              <Sheet.Handle
                action={activeDetent >= 2 ? 'dismiss' : 'step'}
                className="relative z-10 mx-auto mt-3 mb-1.5 h-[5px] w-11 shrink-0 cursor-grab rounded-[3px] border-0 bg-[#4b473d] p-0 active:cursor-grabbing"
              />
              <Scroll.Root className="relative min-h-0 flex-1">
                <Scroll.View
                  className="h-full w-full"
                  scrollGesture={activeDetent >= 2 ? 'auto' : false}
                  scrollGestureTrap={{ yEnd: true }}
                  safeArea="visual-viewport"
                >
                  <Scroll.Content
                    className={cn(
                      'flex flex-col gap-5 px-5 pt-2 pb-[calc(28px+env(safe-area-inset-bottom))]',
                      className,
                    )}
                    onFocusCapture={(event) => {
                      const target = event.target as HTMLElement;
                      if (target.matches('input, textarea, select, [contenteditable="true"], [data-sheet-field]')) {
                        setActiveDetent(2);
                      }
                    }}
                  >
                    {children}
                  </Scroll.Content>
                </Scroll.View>
              </Scroll.Root>
            </Sheet.Content>
          </Sheet.View>
        </Sheet.Portal>
      </Sheet.Root>
    );
  }

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop
        data-slot="dialog-backdrop"
        className="fixed inset-0 z-[60] bg-[rgba(10,9,7,0.55)] animate-inv-fade"
      />
      <DialogPrimitive.Viewport className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center p-5">
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          className={cn(
            'pointer-events-auto relative flex max-h-[calc(100dvh-110px)] w-[min(540px,calc(100vw-40px))] flex-col gap-5 overflow-y-auto overscroll-contain rounded-[32px] px-6 pt-5 pb-6 shadow-[0_32px_90px_rgba(0,0,0,0.62)] outline-none animate-inv-modal',
            tone === 'dark' ? DARK_SURFACE : LIGHT_SURFACE,
            className,
          )}
          {...props}
        >
          {children}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPrimitive.Portal>
  );
}

function DialogTitle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  const mobileClose = React.useContext(DialogMobileContext);
  const classes = cn('font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.03em]', className);
  if (mobileClose) {
    return <Sheet.Title className={classes}>{children}</Sheet.Title>;
  }
  return (
    <DialogPrimitive.Title data-slot="dialog-title" className={classes} {...props}>
      {children}
    </DialogPrimitive.Title>
  );
}

function DialogDescription({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  const mobileClose = React.useContext(DialogMobileContext);
  const classes = cn('text-mu', className);
  if (mobileClose) {
    return <Sheet.Description className={classes}>{children}</Sheet.Description>;
  }
  return (
    <DialogPrimitive.Description data-slot="dialog-description" className={classes} {...props}>
      {children}
    </DialogPrimitive.Description>
  );
}

function DialogClose({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  const mobileClose = React.useContext(DialogMobileContext);
  const classes = cn(
    buttonVariants({ variant: 'outline', size: 'icon' }),
    'shrink-0 border-ln bg-transparent text-tx hover:border-[#4b473d] hover:bg-s2',
    className,
  );
  if (mobileClose) return null;
  return (
    <DialogPrimitive.Close
      data-slot="dialog-close"
      type="button"
      className={classes}
      {...props}
    >
      {children ?? <X className="size-4" strokeWidth={2.2} />}
    </DialogPrimitive.Close>
  );
}

export { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose };
