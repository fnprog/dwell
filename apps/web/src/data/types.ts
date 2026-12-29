import type { Row } from '@subrent/sync-client';

/**
 * Typed views of the synced rows the screens use. Money is integer pesewas,
 * dates are "YYYY-MM-DD". `seq` is only present once the server has accepted the row.
 */
interface Base {
  id: string;
  seq?: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Site extends Base {
  name: string;
  type: 'house' | 'hostel' | 'block';
  address: string | null;
  lat: number | null;
  lng: number | null;
  notes: string | null;
  photoFileKey: string | null;
}

export interface Landlord extends Base {
  name: string;
  phone: string | null;
  notes: string | null;
}

export interface Lease extends Base {
  siteId: string;
  landlordId: string;
  name: string | null;
  rentAmount: number;
  periodMonths: number;
  startDate: string;
  endDate: string;
  advancePaid: number;
  depositPaid: number;
  status: 'upcoming' | 'active' | 'ended';
  notes: string | null;
}

export interface Unit extends Base {
  leaseId: string;
  name: string;
  targetPrice: number | null;
  unfurnishedBaseline: number | null;
  allocationWeight: number;
  status: 'vacant' | 'occupied' | 'off_market';
}

export interface Tenant extends Base {
  name: string;
  phone: string | null;
  idDetails: string | null;
  guarantor: string | null;
  notes: string | null;
}

export interface Tenancy extends Base {
  unitId: string;
  tenantId: string;
  rentAmount: number;
  periodMonths: number;
  startDate: string;
  endDate: string | null;
  depositHeld: number;
  status: 'upcoming' | 'active' | 'ended';
}

export interface ScheduleEntry extends Base {
  kind: 'landlord_rent' | 'tenant_rent';
  leaseId: string | null;
  tenancyId: string | null;
  dueDate: string;
  amountDue: number;
}

export interface Payment extends Base {
  scheduleEntryId: string | null;
  direction: 'in' | 'out';
  amount: number;
  paidOn: string;
  method: 'cash' | 'momo' | 'bank' | 'other';
  reference: string | null;
  note: string | null;
  reversesPaymentId: string | null;
}

export interface Expense extends Base {
  unitId: string | null;
  siteId: string | null;
  category: 'maintenance' | 'repair' | 'cleaning' | 'furnishing' | 'other';
  amount: number;
  spentOn: string;
  vendor: string | null;
  note: string | null;
  receiptFileKey: string | null;
  reversesExpenseId: string | null;
}

export interface Item extends Base {
  unitId: string;
  name: string;
  category: string | null;
  photoFileKey: string | null;
  serialNumber: string | null;
  purchaseDate: string | null;
  cost: number;
  usefulLifeMonths: number | null;
  condition: 'good' | 'fair' | 'needs_repair' | 'broken' | 'disposed';
}

export interface Repair extends Base {
  itemId: string;
  repairedOn: string;
  cost: number;
  description: string | null;
  fixedBy: string | null;
  expenseId: string | null;
}

export interface Document extends Base {
  siteId: string | null;
  leaseId: string | null;
  tenancyId: string | null;
  kind: 'lease' | 'tenancy' | 'receipt' | 'other';
  name: string;
  fileKey: string;
  mimeType: string | null;
  signedOn: string | null;
}

export const asTyped = <T,>(row: Row): T => row as unknown as T;
export const isUnsynced = (row: { seq?: number }): boolean => row.seq === undefined;
