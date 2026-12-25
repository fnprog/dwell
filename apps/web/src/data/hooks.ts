import { useLiveQuery } from 'dexie-react-hooks';
import { localDb } from '../sync';
import {
  asTyped,
  type Document,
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

async function live<T>(table: Parameters<typeof localDb.entity>[0]): Promise<T[]> {
  const rows = await localDb.entity(table).toArray();
  return rows.filter((row) => !row['deletedAt']).map((row) => asTyped<T>(row));
}

/**
 * Live lists, re-rendered whenever the on-device database changes, whether from
 * this phone's own edits or from a sync. `undefined` while the first read runs.
 * The data is small (one business), so lists are read whole and filtered in memory.
 */
export const useSites = () => useLiveQuery(() => live<Site>('sites'), []);
export const useLandlords = () => useLiveQuery(() => live<Landlord>('landlords'), []);
export const useLeases = () => useLiveQuery(() => live<Lease>('leases'), []);
export const useUnits = () => useLiveQuery(() => live<Unit>('units'), []);
export const useTenants = () => useLiveQuery(() => live<Tenant>('tenants'), []);
export const useTenancies = () => useLiveQuery(() => live<Tenancy>('tenancies'), []);
export const useScheduleEntries = () => useLiveQuery(() => live<ScheduleEntry>('scheduleEntries'), []);
export const usePayments = () => useLiveQuery(() => live<Payment>('payments'), []);
export const useExpenses = () => useLiveQuery(() => live<Expense>('expenses'), []);
export const useItems = () => useLiveQuery(() => live<Item>('items'), []);
export const useRepairs = () => useLiveQuery(() => live<Repair>('repairs'), []);
export const useDocuments = () => useLiveQuery(() => live<Document>('documents'), []);
