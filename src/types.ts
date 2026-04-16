export type Role = 'admin' | 'collector';

export type VisitStatus =
  | 'pending'
  | 'paid'
  | 'partial'
  | 'not_home'
  | 'refused'
  | 'cannot_locate'
  | 'rescheduled';

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export interface ReferencePhoto {
  id: string;
  name: string;
  dataUrl: string;
  mimeType: string;
  createdAt: string;
  uploadedByUserId: string;
}

export interface Profile {
  id: string;
  fullName: string;
  role: Role;
  phone: string;
  isActive: boolean;
  createdAt: string;
}

export interface Client {
  id: string;
  clientCode: string;
  fullName: string;
  phone: string;
  addressText: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  geoVerified: boolean;
  pinMissing: boolean;
  status: 'active' | 'inactive';
  notes: string;
  referencePhotos: ReferencePhoto[];
  currentBalance: number;
  createdAt: string;
  updatedAt: string;
}

export interface CollectorAssignment {
  id: string;
  clientId: string;
  collectorId: string;
  assignedAt: string;
  isPrimary: boolean;
}

export interface CollectionSchedule {
  id: string;
  clientId: string;
  dueDay: number;
  frequency: 'weekly' | 'monthly';
  amountDue: number;
  isActive: boolean;
  createdAt: string;
}

export interface CollectionVisit {
  id: string;
  clientId: string;
  collectorId: string;
  scheduledFor: string;
  visitedAt: string;
  visitStatus: VisitStatus;
  amountCollected: number;
  paymentMethod: 'cash' | 'gcash' | 'bank_transfer' | 'none';
  remarks: string;
  latAtVisit: number | null;
  lngAtVisit: number | null;
  syncStatus: SyncStatus;
  createdAt: string;
}

export interface Payment {
  id: string;
  clientId: string;
  visitId: string;
  collectorId: string;
  amount: number;
  paidAt: string;
  method: 'cash' | 'gcash' | 'bank_transfer';
  referenceNo: string;
  notes: string;
  syncStatus: SyncStatus;
}

export interface NewClientRequest {
  id: string;
  requestedByCollectorId: string;
  fullName: string;
  phone: string;
  addressText: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  notes: string;
  referencePhotos: ReferencePhoto[];
  proposedAmountDue: number;
  proposedBalance: number;
  status: 'pending_review' | 'approved' | 'rejected';
  syncStatus: SyncStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewerId: string | null;
  convertedClientId: string | null;
}

export interface SyncQueueItem {
  id: string;
  deviceId: string;
  entityType: 'visit' | 'payment' | 'client_request';
  entityId: string;
  entityPayload: unknown;
  syncStatus: SyncStatus;
  retryCount: number;
  createdAt: string;
  lastAttemptAt: string | null;
}

export interface AppData {
  profiles: Profile[];
  clients: Client[];
  assignments: CollectorAssignment[];
  schedules: CollectionSchedule[];
  visits: CollectionVisit[];
  payments: Payment[];
  newClientRequests: NewClientRequest[];
  queue: SyncQueueItem[];
}
