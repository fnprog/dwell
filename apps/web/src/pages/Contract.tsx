import { Link } from '@tanstack/react-router';
import { Download, FileText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { PageHeader } from '../components/ui';
import { cedi, fmtDate, periodLabel } from '../data/format';
import { useDwellData } from '../data/derive';

export function ContractPage() {
  const data = useDwellData();
  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;

  const contracts = data.leases.map((lease) => {
    const site = data.sites.find((s) => s.id === lease.siteId);
    const landlord = data.landlords.find((l) => l.id === lease.landlordId);
    const rooms = data.rooms.filter((room) => room.lease.id === lease.id);
    const documents = data.documents.filter((document) => document.leaseId === lease.id);
    return { lease, site, landlord, rooms, documents };
  });

  const termBox = 'flex flex-col gap-px [&>span]:text-[11px] [&>span]:font-bold [&>span]:tracking-[0.04em] [&>span]:text-bmu [&>span]:uppercase';

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        title="Contracts"
        subtitle="The paper behind every room."
        action={
          <Button variant="gold" onClick={() => window.print()}>
            <Download className="size-[17px]" strokeWidth={1.8} />
            Print all
          </Button>
        }
      />

      {contracts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
          <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s2 text-tx">
            <FileText className="size-7" strokeWidth={1.8} />
          </span>
          <b className="font-display text-[26px] font-bold text-tx">No contracts yet</b>
          <span>Add a lease and Dwell will keep its terms here.</span>
          <Link to="/sites" className={buttonVariants({ variant: 'gold' })}>
            Open portfolio
          </Link>
        </div>
      ) : (
        <section className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-[22px] max-[900px]:grid-cols-1">
          {contracts.map(({ lease, site, landlord, rooms, documents }) => {
            const active = lease.startDate <= data.today && lease.endDate >= data.today;
            const paper = documents[0];
            return (
              <article
                key={lease.id}
                className="relative flex min-h-[440px] -rotate-[0.6deg] flex-col gap-3.5 rounded-[24px] p-[30px] text-bink shadow-[0_18px_40px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-[var(--ease)] even:rotate-[0.6deg] hover:translate-y-[-4px] hover:rotate-0 max-[900px]:p-6"
                style={{
                  background:
                    'repeating-linear-gradient(180deg, transparent 0 27px, rgba(26, 24, 19, 0.055) 27px 28px), var(--bone)',
                }}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <span className="flex items-center gap-2 text-xs font-extrabold tracking-[0.06em] text-bmu uppercase">
                    <FileText className="size-5" strokeWidth={1.8} />
                    Dwell contract
                  </span>
                  <Badge tone={active ? 'ok' : 'bad'}>{active ? 'In force' : 'Ended'}</Badge>
                </div>
                <h2 className="font-display text-[38px] leading-none font-extrabold max-[900px]:text-[32px]">
                  {site?.name ?? 'Site'}
                </h2>
                <p className="text-[13px] text-bmu">Landlord lease · {lease.name ? `${lease.name} · ` : ''}{landlord?.name ?? 'Landlord'}</p>
                <div className="grid grid-cols-2 gap-3 border-y border-[#d9d2c0] py-4 max-[900px]:gap-[9px]">
                  <div className={termBox}>
                    <span>Rent</span>
                    <b className="text-lg font-extrabold">{cedi(lease.rentAmount)}</b>
                    <span>every {periodLabel(lease.periodMonths)}</span>
                  </div>
                  <div className={termBox}>
                    <span>Started</span>
                    <b className="text-lg font-extrabold">{fmtDate(lease.startDate)}</b>
                  </div>
                  <div className={termBox}>
                    <span>Ends</span>
                    <b className="text-lg font-extrabold">{fmtDate(lease.endDate)}</b>
                  </div>
                  <div className={termBox}>
                    <span>Rooms</span>
                    <b className="text-lg font-extrabold">{rooms.length}</b>
                  </div>
                  <div className={termBox}>
                    <span>Advance</span>
                    <b className="text-lg font-extrabold">{cedi(lease.advancePaid)}</b>
                  </div>
                  <div className={termBox}>
                    <span>Deposit</span>
                    <b className="text-lg font-extrabold">{cedi(lease.depositPaid)}</b>
                  </div>
                </div>
                <div className="mt-auto grid grid-cols-2 gap-5 pt-[18px]">
                  <span className="flex flex-col gap-0.5 border-t border-[#b9b19c] pt-[22px]">
                    <b className="font-display text-lg font-bold italic">{landlord?.name ?? 'Landlord'}</b>
                    <span className="text-[11px] text-bmu">Landlord</span>
                  </span>
                  <span className="flex flex-col gap-0.5 border-t border-[#b9b19c] pt-[22px]">
                    <b className="font-display text-lg font-bold italic">Dwell Property</b>
                    <span className="text-[11px] text-bmu">Tenant</span>
                  </span>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-3.5">
                  <Link
                    to="/leases/$leaseId"
                    params={{ leaseId: lease.id }}
                    className={buttonVariants({ variant: 'dark' })}
                  >
                    Open lease
                  </Link>
                  <Button variant="bone" onClick={() => window.print()}>
                    Print
                  </Button>
                  <Badge className="ml-auto">{paper ? paper.name : 'No file attached'}</Badge>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
