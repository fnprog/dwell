import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormError, useAction } from './ui';
import type { Tenant } from '../data/types';
import { actions } from '../sync';

const FIELD = 'flex flex-col gap-1.5 text-[13px] font-bold';

/** Add a tenant, or edit one. */
export function TenantForm(props: { tenant?: Tenant; onDone?: () => void }) {
  const { tenant } = props;
  const [name, setName] = useState(tenant?.name ?? '');
  const [phone, setPhone] = useState(tenant?.phone ?? '');
  const [idDetails, setIdDetails] = useState(tenant?.idDetails ?? '');
  const [guarantor, setGuarantor] = useState(tenant?.guarantor ?? '');
  const [notes, setNotes] = useState(tenant?.notes ?? '');
  const { error, busy, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() => actions.saveTenant({ name, phone, idDetails, guarantor, notes }, tenant?.id));
    if (saved) {
      if (!tenant) {
        setName('');
        setPhone('');
        setIdDetails('');
        setGuarantor('');
        setNotes('');
      }
      props.onDone?.();
    }
  }

  return (
    <Card className="p-6">
      <form className="flex flex-col gap-3.5" onSubmit={submit}>
        <div className={FIELD}>
          <Label htmlFor="tenant-form-name">Name</Label>
          <Input id="tenant-form-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className={FIELD}>
          <Label htmlFor="tenant-form-phone">Phone</Label>
          <Input
            id="tenant-form-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="Optional"
          />
        </div>
        <div className={FIELD}>
          <Label htmlFor="tenant-form-id">ID details</Label>
          <Input
            id="tenant-form-id"
            value={idDetails}
            onChange={(e) => setIdDetails(e.target.value)}
            placeholder="Optional"
          />
          <span className="text-xs font-normal text-mu">Type and number of an ID, if you keep one on file.</span>
        </div>
        <div className={FIELD}>
          <Label htmlFor="tenant-form-guarantor">Guarantor</Label>
          <Input
            id="tenant-form-guarantor"
            value={guarantor}
            onChange={(e) => setGuarantor(e.target.value)}
            placeholder="Name and phone (optional)"
          />
        </div>
        <div className={FIELD}>
          <Label htmlFor="tenant-form-notes">Notes</Label>
          <Input
            id="tenant-form-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional"
          />
        </div>
        <FormError message={error} />
        <Button type="submit" variant="gold" size="lg" disabled={busy}>
          {tenant ? 'Save tenant' : 'Add tenant'}
        </Button>
      </form>
    </Card>
  );
}
