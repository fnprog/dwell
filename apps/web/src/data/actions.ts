import {
  daysBetween,
  endDateForPeriods,
  generateSchedule,
  isTenancyCurrent,
  parseDate,
  planScheduleChange,
  todayLocal,
  type EntityName,
  type ScheduleEntryDraft,
} from '@subrent/shared';
import type { Row, SyncEngine } from '@subrent/sync-client';
import {
  asTyped,
  type Expense,
  type Item,
  type Landlord,
  type Lease,
  type Payment,
  type Repair,
  type ScheduleEntry,
  type Site,
  type Tenancy,
  type Tenant,
  type Unit,
} from './types';

/** A problem the person can fix (bad date, overlapping tenancy...). Shown as-is in the UI. */
export class UserError extends Error {}

const text = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? '').trim();
  return trimmed === '' ? null : trimmed;
};

function requireName(value: string | null | undefined, what: string): string {
  const name = text(value);
  if (!name) throw new UserError(`${what} needs a name.`);
  return name;
}

function requireDate(value: string, what: string): string {
  try {
    parseDate(value);
  } catch {
    throw new UserError(`${what} is not a valid date.`);
  }
  return value;
}

function requirePesewas(value: number, what: string, { allowZero }: { allowZero: boolean }): number {
  if (!Number.isSafeInteger(value) || value < 0 || (!allowZero && value === 0)) {
    throw new UserError(`${what} must be ${allowZero ? 'zero or more' : 'more than zero'}.`);
  }
  return value;
}

function requirePeriod(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 120) {
    throw new UserError('Rent period must be a whole number of months, from 1 to 120.');
  }
  return value;
}

function coordinate(
  value: string | number | null | undefined,
  what: 'Latitude' | 'Longitude',
): number | null {
  const raw = typeof value === 'number' ? value : text(value);
  if (raw === null || raw === '') return null;
  const parsed = Number(raw);
  const [min, max] = what === 'Latitude' ? [-90, 90] : [-180, 180];
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new UserError(`${what} must be between ${min} and ${max}.`);
  }
  return parsed;
}

/** Only the fields whose value actually differs, so two partners editing different fields both win. */
function changed(existing: Row, next: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(next)) {
    if ((existing[key] ?? null) !== (value ?? null)) out[key] = value ?? null;
  }
  return out;
}

/**
 * Snapshot of an agreement's state at the moment it is saved. Screens work the
 * status out from the dates instead, so this is only informational.
 */
export function agreementStatus(startDate: string, endDate: string | null, asOf: string): 'upcoming' | 'active' | 'ended' {
  if (daysBetween(asOf, startDate) > 0) return 'upcoming';
  if (endDate !== null && daysBetween(asOf, endDate) < 0) return 'ended';
  return 'active';
}

export interface LeaseInput {
  siteId: string;
  landlordId: string;
  /** Optional label, useful when one landlord has several leases. */
  name?: string | null;
  /** Rent for one period, in pesewas. */
  rentAmount: number;
  periodMonths: number;
  startDate: string;
  endDate: string;
  advancePaid: number;
  depositPaid: number;
  notes?: string | null;
}

export interface UnitInput {
  name: string;
  targetPrice: number | null;
  unfurnishedBaseline: number | null;
  /** Share of the landlord rent. 100 = a normal share, so equal weights split equally. */
  allocationWeight: number;
}

export interface TenantInput {
  name: string;
  phone?: string | null;
  idDetails?: string | null;
  guarantor?: string | null;
  notes?: string | null;
}

export interface TenancyInput {
  unitId: string;
  tenantId: string;
  rentAmount: number;
  periodMonths: number;
  startDate: string;
  /** Leave out to run for exactly one rent period. */
  endDate?: string | null;
  depositHeld: number;
}

/**
 * Every change a screen can make, written to the device first (see SyncEngine)
 * so all of it works offline. Rules that span several records live here:
 * rent schedules are kept in step with their lease or tenancy, tenancies in
 * one room cannot overlap, and a record that others depend on cannot be deleted.
 *
 * A unit's stored `status` is only ever "vacant" or "off_market" from here.
 * Whether a room is occupied is worked out from tenancy dates, so it cannot
 * go stale when a phone is offline.
 */
export function createActions(engine: SyncEngine, today: () => string = todayLocal) {
  const db = engine.db;

  const children = async <T,>(table: EntityName, index: string, parentId: string): Promise<T[]> => {
    const rows = await db.entity(table).where(index).equals(parentId).toArray();
    return rows.filter((row) => !row['deletedAt']).map((row) => asTyped<T>(row));
  };

  const liveRow = async <T,>(table: EntityName, id: string, what: string): Promise<T> => {
    const row = await db.entity(table).get(id);
    if (!row || row['deletedAt']) throw new UserError(`${what} no longer exists.`);
    return asTyped<T>(row);
  };

  async function syncSchedule(
    kind: 'landlord_rent' | 'tenant_rent',
    parentId: string,
    desired: ScheduleEntryDraft[],
  ): Promise<void> {
    const index = kind === 'landlord_rent' ? 'leaseId' : 'tenancyId';
    const existing = await children<ScheduleEntry>('scheduleEntries', index, parentId);
    const plan = planScheduleChange(existing, desired);
    for (const id of plan.remove) await engine.remove('scheduleEntries', id);
    for (const { id, amountDue } of plan.update) await engine.update('scheduleEntries', id, { amountDue });
    for (const entry of plan.create) {
      await engine.create('scheduleEntries', { kind, [index]: parentId, dueDate: entry.dueDate, amountDue: entry.amountDue });
    }
  }

  async function assertNoOverlap(unitId: string, start: string, end: string | null, ignoreId?: string): Promise<void> {
    const others = (await children<Tenancy>('tenancies', 'unitId', unitId)).filter((t) => t.id !== ignoreId);
    for (const other of others) {
      const startsBeforeOtherEnds = other.endDate === null || daysBetween(start, other.endDate) >= 0;
      const endsAfterOtherStarts = end === null || daysBetween(other.startDate, end) >= 0;
      if (startsBeforeOtherEnds && endsAfterOtherStarts) {
        const until = other.endDate ?? 'no end date';
        throw new UserError(`This room already has a tenancy from ${other.startDate} to ${until}. Dates cannot overlap.`);
      }
    }
  }

  function validateLeaseInput(input: LeaseInput) {
    requireDate(input.startDate, 'Start date');
    requireDate(input.endDate, 'End date');
    if (daysBetween(input.startDate, input.endDate) < 0) throw new UserError('The lease cannot end before it starts.');
    return {
      rentAmount: requirePesewas(input.rentAmount, 'Rent', { allowZero: false }),
      periodMonths: requirePeriod(input.periodMonths),
      advancePaid: requirePesewas(input.advancePaid, 'Advance paid', { allowZero: true }),
      depositPaid: requirePesewas(input.depositPaid, 'Deposit paid', { allowZero: true }),
    };
  }

  function validateTenancyInput(input: TenancyInput) {
    requireDate(input.startDate, 'Start date');
    const periodMonths = requirePeriod(input.periodMonths);
    const endDate = input.endDate ? requireDate(input.endDate, 'End date') : endDateForPeriods(input.startDate, periodMonths, 1);
    if (daysBetween(input.startDate, endDate) < 0) throw new UserError('The tenancy cannot end before it starts.');
    return {
      periodMonths,
      endDate,
      rentAmount: requirePesewas(input.rentAmount, 'Rent', { allowZero: false }),
      depositHeld: requirePesewas(input.depositHeld, 'Deposit', { allowZero: true }),
    };
  }

  return {
    // ---- sites ------------------------------------------------------------
    async saveSite(
      input: {
        name: string;
        type: Site['type'];
        address?: string | null;
        lat?: string | number | null;
        lng?: string | number | null;
        notes?: string | null;
        photoFileKey?: string | null;
      },
      id?: string,
    ) {
      const fields = {
        name: requireName(input.name, 'The site'),
        type: input.type,
        address: text(input.address),
        lat: coordinate(input.lat, 'Latitude'),
        lng: coordinate(input.lng, 'Longitude'),
        notes: text(input.notes),
        ...(input.photoFileKey !== undefined ? { photoFileKey: input.photoFileKey } : {}),
      };
      if (!id) return asTyped<Site>(await engine.create('sites', { ...fields, photoFileKey: input.photoFileKey ?? null }));
      const existing = await liveRow<Site>('sites', id, 'This site');
      return asTyped<Site>(await engine.update('sites', id, changed(existing as unknown as Row, fields)));
    },

    async removeSite(id: string) {
      if ((await children<Lease>('leases', 'siteId', id)).length > 0) {
        throw new UserError('This site still has leases. Delete them first.');
      }
      await engine.remove('sites', id);
    },

    // ---- landlords --------------------------------------------------------
    async saveLandlord(input: { name: string; phone?: string | null; notes?: string | null }, id?: string) {
      const fields = { name: requireName(input.name, 'The landlord'), phone: text(input.phone), notes: text(input.notes) };
      if (!id) return asTyped<Landlord>(await engine.create('landlords', fields));
      const existing = await liveRow<Landlord>('landlords', id, 'This landlord');
      return asTyped<Landlord>(await engine.update('landlords', id, changed(existing as unknown as Row, fields)));
    },

    async removeLandlord(id: string) {
      if ((await children<Lease>('leases', 'landlordId', id)).length > 0) {
        throw new UserError('This landlord still has leases. Delete them first.');
      }
      await engine.remove('landlords', id);
    },

    // ---- leases -----------------------------------------------------------
    /** Create or edit a lease and bring its landlord-rent schedule in line. */
    async saveLease(input: LeaseInput, id?: string): Promise<Lease> {
      await liveRow<Site>('sites', input.siteId, 'The site');
      await liveRow<Landlord>('landlords', input.landlordId, 'The landlord');
      const numbers = validateLeaseInput(input);
      const fields = {
        siteId: input.siteId,
        landlordId: input.landlordId,
        name: text(input.name),
        startDate: input.startDate,
        endDate: input.endDate,
        notes: text(input.notes),
        status: agreementStatus(input.startDate, input.endDate, today()),
        ...numbers,
      };

      let lease: Lease;
      if (!id) {
        lease = asTyped<Lease>(await engine.create('leases', fields));
      } else {
        const existing = await liveRow<Lease>('leases', id, 'This lease');
        lease = asTyped<Lease>(await engine.update('leases', id, changed(existing as unknown as Row, fields)));
      }
      await syncSchedule('landlord_rent', lease.id, generateSchedule({
        startDate: lease.startDate,
        endDate: lease.endDate,
        periodMonths: lease.periodMonths,
        amount: lease.rentAmount,
      }));
      return lease;
    },

    async removeLease(id: string) {
      if ((await children<Unit>('units', 'leaseId', id)).length > 0) {
        throw new UserError('This lease still has rooms. Delete them first.');
      }
      for (const entry of await children<ScheduleEntry>('scheduleEntries', 'leaseId', id)) {
        await engine.remove('scheduleEntries', entry.id);
      }
      await engine.remove('leases', id);
    },

    // ---- units ------------------------------------------------------------
    async saveUnit(leaseId: string, input: UnitInput, id?: string) {
      await liveRow<Lease>('leases', leaseId, 'The lease');
      const weight = input.allocationWeight;
      if (!Number.isInteger(weight) || weight < 1) throw new UserError('Rent share must be a whole number of at least 1.');
      const fields = {
        name: requireName(input.name, 'The room'),
        targetPrice: input.targetPrice === null ? null : requirePesewas(input.targetPrice, 'Target price', { allowZero: false }),
        unfurnishedBaseline:
          input.unfurnishedBaseline === null ? null : requirePesewas(input.unfurnishedBaseline, 'Unfurnished price', { allowZero: false }),
        allocationWeight: weight,
      };
      if (!id) return asTyped<Unit>(await engine.create('units', { ...fields, leaseId, status: 'vacant' }));
      const existing = await liveRow<Unit>('units', id, 'This room');
      return asTyped<Unit>(await engine.update('units', id, changed(existing as unknown as Row, fields)));
    },

    /** Take a room out of (or back into) the lettable pool, e.g. while it is being repaired. */
    async setOffMarket(unitId: string, offMarket: boolean) {
      const unit = await liveRow<Unit>('units', unitId, 'This room');
      await engine.update('units', unitId, changed(unit as unknown as Row, { status: offMarket ? 'off_market' : 'vacant' }));
    },

    async removeUnit(id: string) {
      if ((await children<Tenancy>('tenancies', 'unitId', id)).length > 0) {
        throw new UserError('This room has tenancies on record. Delete them first.');
      }
      await engine.remove('units', id);
    },

    // ---- tenants ----------------------------------------------------------
    async saveTenant(input: TenantInput, id?: string) {
      const fields = {
        name: requireName(input.name, 'The tenant'),
        phone: text(input.phone),
        idDetails: text(input.idDetails),
        guarantor: text(input.guarantor),
        notes: text(input.notes),
      };
      if (!id) return asTyped<Tenant>(await engine.create('tenants', fields));
      const existing = await liveRow<Tenant>('tenants', id, 'This tenant');
      return asTyped<Tenant>(await engine.update('tenants', id, changed(existing as unknown as Row, fields)));
    },

    async removeTenant(id: string) {
      if ((await children<Tenancy>('tenancies', 'tenantId', id)).length > 0) {
        throw new UserError('This tenant has tenancies on record. Delete those first.');
      }
      await engine.remove('tenants', id);
    },

    // ---- tenancies --------------------------------------------------------
    /** Put a tenant in a room and generate their rent schedule. */
    async startTenancy(input: TenancyInput): Promise<Tenancy> {
      const unit = await liveRow<Unit>('units', input.unitId, 'The room');
      await liveRow<Tenant>('tenants', input.tenantId, 'The tenant');
      if (unit.status === 'off_market') throw new UserError('This room is off the market. Put it back on the market first.');
      const v = validateTenancyInput(input);
      await assertNoOverlap(input.unitId, input.startDate, v.endDate);

      const tenancy = asTyped<Tenancy>(
        await engine.create('tenancies', {
          unitId: input.unitId,
          tenantId: input.tenantId,
          startDate: input.startDate,
          status: agreementStatus(input.startDate, v.endDate, today()),
          ...v,
        }),
      );
      await syncSchedule('tenant_rent', tenancy.id, generateSchedule({
        startDate: tenancy.startDate,
        endDate: tenancy.endDate,
        periodMonths: tenancy.periodMonths,
        amount: tenancy.rentAmount,
      }));
      return tenancy;
    },

    /** Change a tenancy's terms. The rent schedule is rebuilt to match. */
    async updateTenancy(id: string, input: TenancyInput): Promise<Tenancy> {
      const existing = await liveRow<Tenancy>('tenancies', id, 'This tenancy');
      if (input.unitId !== existing.unitId) throw new UserError('A tenancy cannot be moved to another room. End it and start a new one.');
      await liveRow<Tenant>('tenants', input.tenantId, 'The tenant');
      const v = validateTenancyInput(input);
      await assertNoOverlap(input.unitId, input.startDate, v.endDate, id);

      const fields = { tenantId: input.tenantId, startDate: input.startDate, status: agreementStatus(input.startDate, v.endDate, today()), ...v };
      const tenancy = asTyped<Tenancy>(await engine.update('tenancies', id, changed(existing as unknown as Row, fields)));
      await syncSchedule('tenant_rent', id, generateSchedule({
        startDate: tenancy.startDate,
        endDate: tenancy.endDate,
        periodMonths: tenancy.periodMonths,
        amount: tenancy.rentAmount,
      }));
      return tenancy;
    },

    /**
     * Tenant leaves on `endDate`. The room is vacant from the next day. Rent
     * periods that start after that date are dropped; one already started keeps
     * its full amount, because leaving early does not refund it.
     */
    async endTenancy(id: string, endDate: string): Promise<Tenancy> {
      const existing = await liveRow<Tenancy>('tenancies', id, 'This tenancy');
      requireDate(endDate, 'Leaving date');
      if (daysBetween(existing.startDate, endDate) < 0) throw new UserError('The leaving date is before the tenancy started.');
      if (existing.endDate !== null && daysBetween(existing.endDate, endDate) > 0) {
        throw new UserError('That is later than the current end date. Use Edit to extend a tenancy.');
      }
      const tenancy = asTyped<Tenancy>(
        await engine.update('tenancies', id, changed(existing as unknown as Row, { endDate, status: agreementStatus(existing.startDate, endDate, today()) })),
      );
      for (const entry of await children<ScheduleEntry>('scheduleEntries', 'tenancyId', id)) {
        if (daysBetween(endDate, entry.dueDate) > 0) await engine.remove('scheduleEntries', entry.id);
      }
      return tenancy;
    },

    async removeTenancy(id: string) {
      for (const entry of await children<ScheduleEntry>('scheduleEntries', 'tenancyId', id)) {
        await engine.remove('scheduleEntries', entry.id);
      }
      await engine.remove('tenancies', id);
    },

    /** Whether a tenancy is in force today (used by screens to pick wording). */
    isCurrent: (tenancy: Tenancy) => isTenancyCurrent(tenancy, today()),

    // ---- money ------------------------------------------------------------
    async logPayment(input: {
      amount: number;
      paidOn: string;
      method: Payment['method'];
      direction?: Payment['direction'];
      scheduleEntryId?: string | null;
      reference?: string | null;
      note?: string | null;
    }) {
      requireDate(input.paidOn, 'Payment date');
      return asTyped<Payment>(
        await engine.create('payments', {
          amount: requirePesewas(input.amount, 'Payment', { allowZero: false }),
          paidOn: input.paidOn,
          method: input.method,
          direction: input.direction ?? 'in',
          scheduleEntryId: input.scheduleEntryId ?? null,
          reference: text(input.reference),
          note: text(input.note),
          reversesPaymentId: null,
        }),
      );
    },

    async addExpense(input: {
      amount: number;
      spentOn: string;
      category: Expense['category'];
      siteId?: string | null;
      unitId?: string | null;
      vendor?: string | null;
      note?: string | null;
    }) {
      requireDate(input.spentOn, 'Expense date');
      return asTyped<Expense>(
        await engine.create('expenses', {
          amount: requirePesewas(input.amount, 'Expense', { allowZero: false }),
          spentOn: input.spentOn,
          category: input.category,
          siteId: input.siteId ?? null,
          unitId: input.unitId ?? null,
          vendor: text(input.vendor),
          note: text(input.note),
          receiptFileKey: null,
          reversesExpenseId: null,
        }),
      );
    },

    // ---- inventory and repairs -------------------------------------------
    async saveItem(
      input: {
        unitId: string;
        name: string;
        category?: string | null;
        cost: number;
        condition: Item['condition'];
        serialNumber?: string | null;
        purchaseDate?: string | null;
        usefulLifeMonths?: number | null;
        photoFileKey?: string | null;
      },
      id?: string,
    ) {
      await liveRow<Unit>('units', input.unitId, 'The room');
      const fields = {
        unitId: input.unitId,
        name: requireName(input.name, 'The item'),
        category: text(input.category),
        cost: requirePesewas(input.cost, 'Cost', { allowZero: true }),
        condition: input.condition,
        serialNumber: text(input.serialNumber),
        purchaseDate: input.purchaseDate ? requireDate(input.purchaseDate, 'Purchase date') : null,
        usefulLifeMonths: input.usefulLifeMonths && input.usefulLifeMonths > 0 ? Math.round(input.usefulLifeMonths) : null,
        ...(input.photoFileKey !== undefined ? { photoFileKey: input.photoFileKey } : {}),
      };
      if (!id) return asTyped<Item>(await engine.create('items', { ...fields, photoFileKey: input.photoFileKey ?? null }));
      const existing = await liveRow<Item>('items', id, 'This item');
      return asTyped<Item>(await engine.update('items', id, changed(existing as unknown as Row, fields)));
    },

    async addRepair(input: { itemId: string; repairedOn: string; cost: number; description?: string | null; fixedBy?: string | null }) {
      await liveRow<Item>('items', input.itemId, 'The item');
      requireDate(input.repairedOn, 'Repair date');
      return asTyped<Repair>(
        await engine.create('repairs', {
          itemId: input.itemId,
          repairedOn: input.repairedOn,
          cost: requirePesewas(input.cost, 'Repair cost', { allowZero: true }),
          description: text(input.description),
          fixedBy: text(input.fixedBy),
          expenseId: null,
        }),
      );
    },
  };
}

export type Actions = ReturnType<typeof createActions>;
