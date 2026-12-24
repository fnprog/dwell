import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormError, useAction } from './ui';
import { parseMoneyField, toMoneyField } from '../data/format';
import type { Unit } from '../data/types';
import { actions } from '../sync';

const FIELD = 'flex flex-col gap-1.5 text-[13px] font-bold';

/** Add a room to a lease, or edit one. */
export function UnitForm(props: { leaseId: string; unit?: Unit; onDone?: () => void }) {
  const { leaseId, unit } = props;
  const [name, setName] = useState(unit?.name ?? '');
  const [target, setTarget] = useState(toMoneyField(unit?.targetPrice));
  const [baseline, setBaseline] = useState(toMoneyField(unit?.unfurnishedBaseline));
  const [weight, setWeight] = useState(String(unit?.allocationWeight ?? 100));
  const { error, busy, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() =>
      actions.saveUnit(
        leaseId,
        {
          name,
          targetPrice: parseMoneyField(target),
          unfurnishedBaseline: parseMoneyField(baseline),
          allocationWeight: Number(weight),
        },
        unit?.id,
      ),
    );
    if (saved) {
      if (!unit) {
        setName('');
        setTarget('');
        setBaseline('');
        setWeight('100');
      }
      props.onDone?.();
    }
  }

  return (
    <Card className="p-6">
      <form className="flex flex-col gap-3.5" onSubmit={submit}>
        <div className={FIELD}>
          <Label htmlFor="unit-form-name">Room name</Label>
          <Input
            id="unit-form-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Room 2, or Whole house"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className={FIELD}>
            <Label htmlFor="unit-form-target">Asking rent per period (GHS)</Label>
            <Input
              id="unit-form-target"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              inputMode="decimal"
              placeholder="Optional"
            />
            <span className="text-xs font-normal text-mu">What you want a tenant to pay.</span>
          </div>
          <div className={FIELD}>
            <Label htmlFor="unit-form-baseline">Unfurnished rent (GHS)</Label>
            <Input
              id="unit-form-baseline"
              value={baseline}
              onChange={(e) => setBaseline(e.target.value)}
              inputMode="decimal"
              placeholder="Optional"
            />
            <span className="text-xs font-normal text-mu">What the bare room would fetch. Used later to judge furnishing.</span>
          </div>
        </div>
        <div className={FIELD}>
          <Label htmlFor="unit-form-weight">Share of the landlord's rent</Label>
          <Input
            id="unit-form-weight"
            type="number"
            min={1}
            step={1}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            required
          />
          <span className="text-xs font-normal text-mu">
            100 means a normal share, so rooms with the same number split the rent equally. Give a bigger room a bigger number.
          </span>
        </div>
        <FormError message={error} />
        <Button type="submit" variant="gold" size="lg" disabled={busy}>
          {unit ? 'Save room' : 'Add room'}
        </Button>
      </form>
    </Card>
  );
}
