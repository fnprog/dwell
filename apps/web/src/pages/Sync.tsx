import { useLiveQuery } from 'dexie-react-hooks';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { engine, localDb, useSyncStatus } from '../sync';

export function SyncPage() {
  const status = useSyncStatus();
  const rejected = useLiveQuery(() => localDb.rejected.orderBy('id').reverse().toArray(), []);

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <h1 className="font-display text-[52px] leading-[1.02] font-extrabold tracking-[-0.035em] max-[900px]:text-[34px]">
        Sync
      </h1>
      <Card className="gap-4 p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="text-mu">State</span>
          <strong>{status.phase}</strong>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-mu">Waiting to send</span>
          <strong>{status.pending}</strong>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-mu">Last synced</span>
          <strong>{status.lastSyncedAt ? new Date(status.lastSyncedAt).toLocaleString() : 'Never'}</strong>
        </div>
        {status.error && <p className="text-sm text-coral">{status.error}</p>}
        <Button variant="gold" size="lg" onClick={() => void engine.syncOnce()}>
          Sync now
        </Button>
      </Card>

      <h2 className="font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]">
        Changes the server refused
      </h2>
      {rejected && rejected.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rejected.map((entry) => (
            <li key={entry.id}>
              <Card className="p-6">
                <div className="font-semibold">
                  {entry.table} · {entry.op}
                </div>
                <div className="text-[13px] text-coral">{entry.reason}</div>
                <Button
                  className="mt-2.5 self-start"
                  onClick={() => void localDb.rejected.delete(entry.id!).then(() => engine.refreshCounts())}
                >
                  Dismiss
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-mu">None.</p>
      )}
    </div>
  );
}
