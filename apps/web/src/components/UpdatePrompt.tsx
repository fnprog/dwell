import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/components/ui/button';

const CHECK_EVERY_MS = 5 * 60 * 1000;

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const update = () => {
        if (navigator.onLine) void registration.update().catch(() => {});
      };
      const onVisible = () => {
        if (document.visibilityState === 'visible') update();
      };
      window.setInterval(update, CHECK_EVERY_MS);
      document.addEventListener('visibilitychange', onVisible);
      window.addEventListener('online', update);
    },
  });

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed right-4 bottom-[96px] left-4 z-[100] mx-auto flex max-w-[420px] flex-wrap items-center justify-between gap-3 rounded-[22px] border border-ln bg-[rgba(23,22,18,0.96)] px-4 py-3 text-tx shadow-[0_18px_40px_rgba(0,0,0,0.5)] backdrop-blur-md min-[901px]:right-6 min-[901px]:bottom-6 min-[901px]:left-auto min-[901px]:mx-0"
    >
      <span className="flex items-center gap-2.5 text-sm font-semibold">
        <RefreshCw className="size-4 text-gold" strokeWidth={1.8} />
        New version available
      </span>
      <span className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => setNeedRefresh(false)}>
          Later
        </Button>
        <Button variant="gold" size="sm" onClick={() => void updateServiceWorker(true)}>
          Reload
        </Button>
      </span>
    </div>
  );
}
