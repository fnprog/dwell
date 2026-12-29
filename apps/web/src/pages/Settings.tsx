import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Download, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { PageHeader } from '../components/ui';
import { fmtDate, initials } from '../data/format';
import { useDwellData } from '../data/derive';
import { signOut, useSession } from '../sync';
import { SyncBadge } from '../components/SyncBadge';

export function SettingsPage() {
  const session = useSession();
  const data = useDwellData();
  const [alerts, setAlerts] = useState({ rent: true, ending: true, sync: true, weekly: false });

  if (session === undefined || session === null || !data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const name = session.user.name;

  const toggle = (key: keyof typeof alerts) => setAlerts((current) => ({ ...current, [key]: !current[key] }));
  const settingRow = 'flex items-center justify-between gap-3.5 border-b border-ln py-3.5 last:border-b-0';
  const sectionHead = 'mb-4 flex items-baseline justify-between gap-3';
  const sectionTitle = 'font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]';

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        title="Settings"
        subtitle="Your half of Dwell. Everything is on this device, first."
        action={
          <>
            <Link to="/sync" className={buttonVariants()}>
              <RefreshCw className="size-[17px]" strokeWidth={1.8} />
              Sync
            </Link>
            <Button variant="gold" onClick={() => window.print()}>
              <Download className="size-[17px]" strokeWidth={1.8} />
              Backup
            </Button>
          </>
        }
      />

      <section className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 max-[900px]:grid-cols-1">
        <Card className="relative flex flex-wrap items-center justify-center gap-[22px] px-8 py-[30px] max-[900px]:flex-col max-[900px]:items-center max-[900px]:gap-5 max-[900px]:px-5 max-[900px]:py-7">
          <div className="relative shrink-0">
            <span className="flex size-[84px] items-center justify-center rounded-full bg-gold font-display text-[36px] font-extrabold text-ink">
              {initials(name).slice(0, 1)}
            </span>
            <div className="absolute -top-2 right-0 translate-x-1/3">
              <SyncBadge />
            </div>
          </div>
          <div className="flex flex-col items-center gap-0.5 text-center">
            <span className="font-display text-[32px] leading-[1.05] font-extrabold">{name}</span>
            <span className="text-mu">{session.user.email}</span>
            <Badge tone="gold" className="mt-2 self-center">Partner</Badge>
          </div>
        </Card>
        <div className="flex flex-col gap-2.5 rounded-[28px] bg-bone p-7 text-bink">
          <span className="text-xs font-semibold tracking-[0.01em] text-bmu">The business</span>
          <span className="font-display text-[28px] font-extrabold">Dwell Property</span>
          <span className="text-bmu">
            {data.sites.length} {data.sites.length === 1 ? 'site' : 'sites'} · {data.units.length} rooms · {data.tenants.length} people
          </span>
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#d9d2c0] pt-3.5">
            <span className="text-bmu">Currency</span>
            <b>GHS · Ghana cedi</b>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-bmu">Since</span>
            <b>{fmtDate(data.today)}</b>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 items-start gap-[18px] max-[900px]:grid-cols-1">
        <Card className="p-7">
          <div className={sectionHead}>
            <h2 className={sectionTitle}>Alerts</h2>
            <span className="text-[13px] text-mu">On this device</span>
          </div>
          <div className={settingRow}>
            <div>
              <b>Rent is late</b>
              <div className="text-[13px] text-mu">Tell me when a payment passes its due date.</div>
            </div>
            <Switch checked={alerts.rent} onCheckedChange={() => toggle('rent')} aria-label="Rent is late" />
          </div>
          <div className={settingRow}>
            <div>
              <b>Tenancy ending</b>
              <div className="text-[13px] text-mu">A nudge before a room comes free.</div>
            </div>
            <Switch checked={alerts.ending} onCheckedChange={() => toggle('ending')} aria-label="Tenancy ending" />
          </div>
          <div className={settingRow}>
            <div>
              <b>Sync problems</b>
              <div className="text-[13px] text-mu">When something cannot reach the server.</div>
            </div>
            <Switch checked={alerts.sync} onCheckedChange={() => toggle('sync')} aria-label="Sync problems" />
          </div>
          <div className={settingRow}>
            <div>
              <b>Weekly digest</b>
              <div className="text-[13px] text-mu">A Monday summary of the portfolio.</div>
            </div>
            <Switch checked={alerts.weekly} onCheckedChange={() => toggle('weekly')} aria-label="Weekly digest" />
          </div>
        </Card>

        <Card className="p-7">
          <div className={sectionHead}>
            <h2 className={sectionTitle}>Team</h2>
            <Badge>2</Badge>
          </div>
          <div className="flex items-center gap-3.5 border-b border-ln py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold font-display font-extrabold text-ink">
              {initials(name).slice(0, 1)}
            </span>
            <span className="flex flex-col">
              <b>{name}</b>
              <span className="text-[13px] text-mu">You · Partner</span>
            </span>
            <Badge tone="ok" className="ml-auto">Signed in</Badge>
          </div>
          <div className="flex items-center gap-3.5 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-s3 font-display font-extrabold text-tx">
              ?
            </span>
            <span className="flex flex-col">
              <b>Your partner</b>
              <span className="text-[13px] text-mu">Invite by sharing this device or the sync link.</span>
            </span>
            <Link to="/sync" className="ml-auto">
              <Badge tone="sky">Sync</Badge>
            </Link>
          </div>
          <Link to="/landlords" className={buttonVariants({ className: 'mt-3' })}>
            <KeyRound className="size-[17px]" strokeWidth={1.8} />
            Landlords
          </Link>
        </Card>

        <Card className="p-7">
          <div className={sectionHead}>
            <h2 className={sectionTitle}>Data</h2>
          </div>
          <div className={settingRow}>
            <div>
              <b>On this device</b>
              <div className="text-[13px] text-mu">Every change saves here first, then syncs.</div>
            </div>
            <Badge tone="ok">Local first</Badge>
          </div>
          <div className={settingRow}>
            <div>
              <b>Sync</b>
              <div className="text-[13px] text-mu">Manage this device's connection.</div>
            </div>
            <Link to="/sync" className={buttonVariants({ size: 'sm' })}>Open</Link>
          </div>
          <div className={settingRow}>
            <div>
              <b>Export a statement</b>
              <div className="text-[13px] text-mu">Print the money page for your records.</div>
            </div>
            <Button size="sm" onClick={() => window.print()}>Export</Button>
          </div>
        </Card>

        <Card className="p-7">
          <div className={sectionHead}>
            <h2 className={sectionTitle}>Account</h2>
          </div>
          <div className={settingRow}>
            <div>
              <b>{name}</b>
              <div className="text-[13px] text-mu">{session.user.email}</div>
            </div>
            <Badge>Partner</Badge>
          </div>
          <div className={settingRow}>
            <div>
              <b>Sign out</b>
              <div className="text-[13px] text-mu">You can sign back in when you are online.</div>
            </div>
            <Button
              variant="danger"
              onClick={() => {
                signOut().catch((error: Error) => window.alert(error.message));
              }}
            >
              Sign out
            </Button>
          </div>
        </Card>
      </section>

      <Card className="flex flex-wrap items-center gap-3.5 p-6 text-center">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gold text-ink">
          <ShieldCheck className="size-[22px]" strokeWidth={1.8} />
        </span>
        <span className="flex-1 w-full">
          <b>Nothing leaves without you.</b>
          <span className="block text-[13px] text-mu">
            Dwell works offline, saves on this device first, and reconciles with your partner when the signal returns.
          </span>
        </span>
        <Link to="/sync" className={buttonVariants()}>See sync status</Link>
      </Card>
    </div>
  );
}
