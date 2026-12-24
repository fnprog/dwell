import { cn } from '@/lib/utils';
import { engine, useSyncStatus } from '../sync';

const LABELS = {
  idle: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline',
  error: 'Sync problem',
  auth: 'Sign in again',
} as const;

export function SyncBadge() {
  const status = useSyncStatus();
  const waiting = status.pending > 0;
  const tone = status.phase === 'error' || status.phase === 'auth' || status.rejected > 0 ? 'bad' : waiting || status.phase === 'offline' ? 'warn' : 'ok';
  const text = waiting && status.phase !== 'syncing' ? `${LABELS[status.phase]} · ${status.pending} waiting` : LABELS[status.phase];

  return (
    <button
      type="button"
      className="inline-flex min-h-[34px] cursor-pointer items-center gap-2 rounded-full border-0 bg-s3 px-3 text-xs font-semibold text-tx"
      onClick={() => void engine.syncOnce()}
      title="Tap to sync now"
    >
      <span
        className={cn(
          'size-2 rounded-full',
          tone === 'bad' ? 'bg-coral' : tone === 'warn' ? 'bg-gold' : 'bg-mint',
        )}
        aria-hidden="true"
      />
      {text}
    </button>
  );
}
