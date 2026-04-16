import { DEFAULT_SERVICE_AREA_LABEL } from './config/location';
import type { ReferencePhoto, VisitStatus } from './types';

export type VisitFormState = {
  visitStatus: VisitStatus;
  amountCollected: string;
  paymentMethod: 'cash' | 'gcash' | 'bank_transfer';
  remarks: string;
  latAtVisit: number | null;
  lngAtVisit: number | null;
};

export type ClientEditorState = {
  id: string | null;
  clientCode: string;
  fullName: string;
  phone: string;
  addressText: string;
  landmark: string;
  latitude: string;
  longitude: string;
  notes: string;
  referencePhotos: ReferencePhoto[];
  currentBalance: string;
  amountDue: string;
  collectorId: string;
};

export type NewClientRequestFormState = {
  fullName: string;
  phone: string;
  addressText: string;
  landmark: string;
  latitude: string;
  longitude: string;
  proposedAmountDue: string;
  proposedBalance: string;
  notes: string;
  referencePhotos: ReferencePhoto[];
};

export function emptyVisitForm(): VisitFormState {
  return {
    visitStatus: 'paid',
    amountCollected: '',
    paymentMethod: 'cash',
    remarks: '',
    latAtVisit: null,
    lngAtVisit: null,
  };
}

export function emptyClientEditor(collectorId = ''): ClientEditorState {
  return {
    id: null,
    clientCode: '',
    fullName: '',
    phone: '',
    addressText: DEFAULT_SERVICE_AREA_LABEL,
    landmark: '',
    latitude: '',
    longitude: '',
    notes: '',
    referencePhotos: [],
    currentBalance: '',
    amountDue: '',
    collectorId,
  };
}

export function emptyNewClientRequestForm(): NewClientRequestFormState {
  return {
    fullName: '',
    phone: '',
    addressText: DEFAULT_SERVICE_AREA_LABEL,
    landmark: '',
    latitude: '',
    longitude: '',
    proposedAmountDue: '',
    proposedBalance: '',
    notes: '',
    referencePhotos: [],
  };
}
