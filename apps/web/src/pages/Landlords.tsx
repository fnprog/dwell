import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { BackLink, Empty, Field, FormError, Loading, PageHeader, confirmDelete, useAction } from '../components/ui';
import { plural } from '../data/format';
import { useLandlords, useLeases } from '../data/hooks';
import type { Landlord } from '../data/types';
import { actions } from '../sync';

function LandlordForm(props: { landlord?: Landlord; onDone?: () => void }) {
  const { landlord } = props;
  const [name, setName] = useState(landlord?.name ?? '');
  const [phone, setPhone] = useState(landlord?.phone ?? '');
  const [notes, setNotes] = useState(landlord?.notes ?? '');
  const { error, busy, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() => actions.saveLandlord({ name, phone, notes }, landlord?.id));
    if (saved) {
      if (!landlord) {
        setName('');
        setPhone('');
        setNotes('');
      }
      props.onDone?.();
    }
  }

  return (
    <form className="flex flex-col gap-3.5" onSubmit={submit}>
      <Field label="Name">
        <Input value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="Phone">
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="Optional" />
      </Field>
      <Field label="Notes">
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
      </Field>
      <FormError message={error} />
      <Button type="submit" variant="gold" size="lg" disabled={busy}>
        {landlord ? 'Save landlord' : 'Add landlord'}
      </Button>
    </form>
  );
}

export function LandlordsPage() {
  const landlords = useLandlords();
  const leases = useLeases();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { error, run } = useAction();

  if (!landlords || !leases) return <Loading />;
  const sorted = [...landlords].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        back={<BackLink to="/more">More</BackLink>}
        title="Landlords"
        subtitle="The people you lease from."
        action={
          <Button onClick={() => setAdding((open) => !open)}>
            {adding ? 'Close' : 'Add landlord'}
          </Button>
        }
      />
      {adding && (
        <Card className="p-6">
          <LandlordForm onDone={() => setAdding(false)} />
        </Card>
      )}
      <FormError message={error} />

      {sorted.length === 0 ? (
        <Empty>No landlords yet. You can also add one while creating a lease.</Empty>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {sorted.map((landlord) => {
            const count = leases.filter((l) => l.landlordId === landlord.id).length;
            return (
              <li key={landlord.id}>
                <Card className="p-6">
                  {editingId === landlord.id ? (
                    <LandlordForm landlord={landlord} onDone={() => setEditingId(null)} />
                  ) : (
                    <>
                      <div className="font-semibold">{landlord.name}</div>
                      <div className="text-[13px] text-mu">
                        {landlord.phone ?? 'No phone'} · {plural(count, 'lease')}
                      </div>
                      {landlord.notes && <div className="text-[13px] text-mu">{landlord.notes}</div>}
                      <div className="mt-2.5 grid grid-cols-2 gap-3">
                        <Button onClick={() => setEditingId(landlord.id)}>Edit</Button>
                        <Button
                          variant="danger"
                          onClick={() => {
                            if (confirmDelete(landlord.name)) void run(() => actions.removeLandlord(landlord.id));
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
