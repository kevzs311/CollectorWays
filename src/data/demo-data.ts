import type {
  AppData,
  Client,
  CollectionSchedule,
  CollectionVisit,
  CollectorAssignment,
  NewClientRequest,
  Payment,
  Profile,
  ReferencePhoto,
} from '../types';

function isoDay(offset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function isoTime(dayOffset = 0, hours = 9): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hours, 15, 0, 0);
  return date.toISOString();
}

function makeMockPhoto(label: string, accent: string, uploadedByUserId: string, createdAt: string): ReferencePhoto {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
      <rect width="640" height="480" fill="#16262c" />
      <rect x="36" y="36" width="568" height="408" rx="28" fill="${accent}" opacity="0.28" />
      <rect x="120" y="210" width="400" height="160" rx="24" fill="#f7f1e6" opacity="0.9" />
      <rect x="170" y="140" width="300" height="120" rx="22" fill="#27424a" />
      <rect x="280" y="262" width="84" height="108" rx="16" fill="#27424a" />
      <text x="320" y="92" font-size="28" text-anchor="middle" fill="#f7f1e6" font-family="Arial, sans-serif">${label}</text>
    </svg>
  `.trim();

  return {
    id: `photo-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: label,
    dataUrl: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    mimeType: 'image/svg+xml',
    createdAt,
    uploadedByUserId,
  };
}

export function createSeedData(): AppData {
  const profiles: Profile[] = [
    {
      id: 'admin-avery',
      fullName: 'Avery Lim',
      role: 'admin',
      phone: '+63 917 500 0001',
      isActive: true,
      createdAt: isoTime(-60, 8),
    },
    {
      id: 'collector-maya',
      fullName: 'Maya Santos',
      role: 'collector',
      phone: '+63 917 500 0101',
      isActive: true,
      createdAt: isoTime(-45, 8),
    },
    {
      id: 'collector-ben',
      fullName: 'Ben Cruz',
      role: 'collector',
      phone: '+63 917 500 0102',
      isActive: true,
      createdAt: isoTime(-30, 8),
    },
  ];

  const clients: Client[] = [
    {
      id: 'client-marquez',
      clientCode: 'CL-1001',
      fullName: 'Elena Marquez',
      phone: '+63 998 120 4001',
      addressText: 'Purok Malakas, Brgy. Lagao, General Santos City, South Cotabato',
      landmark: 'Beside the covered court near Lagao Gym',
      latitude: 6.1164,
      longitude: 125.1716,
      geoVerified: true,
      pinMissing: false,
      status: 'active',
      notes: 'Prefers morning visits before 11 AM.',
      referencePhotos: [makeMockPhoto('Front gate', '#ffc760', 'admin-avery', isoTime(-7, 9))],
      currentBalance: 650,
      createdAt: isoTime(-70, 8),
      updatedAt: isoTime(-2, 16),
    },
    {
      id: 'client-domingo',
      clientCode: 'CL-1002',
      fullName: 'Rogelio Domingo',
      phone: '+63 998 120 4002',
      addressText: 'Block 3 Lot 18, City Heights, General Santos City, South Cotabato',
      landmark: 'Yellow gate near the barangay hall',
      latitude: 6.1213,
      longitude: 125.1807,
      geoVerified: true,
      pinMissing: false,
      status: 'active',
      notes: 'Usually pays via GCash when home.',
      referencePhotos: [makeMockPhoto('Yellow gate landmark', '#52d6c9', 'admin-avery', isoTime(-6, 10))],
      currentBalance: 850,
      createdAt: isoTime(-66, 8),
      updatedAt: isoTime(-1, 9),
    },
    {
      id: 'client-ramos',
      clientCode: 'CL-1003',
      fullName: 'Shiela Ramos',
      phone: '+63 998 120 4003',
      addressText: 'Purok Malinawon, Brgy. San Jose, General Santos City, South Cotabato',
      landmark: 'Blue sari-sari store at the corner',
      latitude: null,
      longitude: null,
      geoVerified: false,
      pinMissing: true,
      status: 'active',
      notes: 'Address still needs pin verification in the General Santos service area.',
      referencePhotos: [],
      currentBalance: 540,
      createdAt: isoTime(-64, 8),
      updatedAt: isoTime(-5, 14),
    },
    {
      id: 'client-ventura',
      clientCode: 'CL-1004',
      fullName: 'Joel Ventura',
      phone: '+63 998 120 4004',
      addressText: 'Rosal Street, Brgy. Labangal, General Santos City, South Cotabato',
      landmark: 'Across the water refilling station',
      latitude: 6.1097,
      longitude: 125.1769,
      geoVerified: true,
      pinMissing: false,
      status: 'active',
      notes: 'Small business owner, prefers receipt photo.',
      referencePhotos: [],
      currentBalance: 1200,
      createdAt: isoTime(-50, 8),
      updatedAt: isoTime(-2, 10),
    },
    {
      id: 'client-batac',
      clientCode: 'CL-1005',
      fullName: 'Nina Batac',
      phone: '+63 998 120 4005',
      addressText: 'Purok 2, Brgy. Bula, General Santos City, South Cotabato',
      landmark: 'Near the chapel and tricycle terminal',
      latitude: 6.0978,
      longitude: 125.1596,
      geoVerified: true,
      pinMissing: false,
      status: 'active',
      notes: 'Can do partial payment on Fridays.',
      referencePhotos: [],
      currentBalance: 300,
      createdAt: isoTime(-52, 8),
      updatedAt: isoTime(-4, 11),
    },
    {
      id: 'client-navarro',
      clientCode: 'CL-1006',
      fullName: 'Pedro Navarro',
      phone: '+63 998 120 4006',
      addressText: 'Mabuhay Road, Brgy. Tambler, General Santos City, South Cotabato',
      landmark: 'Two-storey cream house beside the machine shop',
      latitude: null,
      longitude: null,
      geoVerified: false,
      pinMissing: true,
      status: 'active',
      notes: 'Route within General Santos is frequently reported as difficult to locate.',
      referencePhotos: [],
      currentBalance: 980,
      createdAt: isoTime(-47, 8),
      updatedAt: isoTime(-3, 15),
    },
  ];

  const assignments: CollectorAssignment[] = [
    { id: 'assign-1', clientId: 'client-marquez', collectorId: 'collector-maya', assignedAt: isoTime(-20, 8), isPrimary: true },
    { id: 'assign-2', clientId: 'client-domingo', collectorId: 'collector-maya', assignedAt: isoTime(-20, 8), isPrimary: true },
    { id: 'assign-3', clientId: 'client-ramos', collectorId: 'collector-maya', assignedAt: isoTime(-20, 8), isPrimary: true },
    { id: 'assign-4', clientId: 'client-ventura', collectorId: 'collector-ben', assignedAt: isoTime(-20, 8), isPrimary: true },
    { id: 'assign-5', clientId: 'client-batac', collectorId: 'collector-ben', assignedAt: isoTime(-20, 8), isPrimary: true },
    { id: 'assign-6', clientId: 'client-navarro', collectorId: 'collector-ben', assignedAt: isoTime(-20, 8), isPrimary: true },
  ];

  const schedules: CollectionSchedule[] = [
    { id: 'schedule-1', clientId: 'client-marquez', dueDay: 16, frequency: 'monthly', amountDue: 650, isActive: true, createdAt: isoTime(-60, 8) },
    { id: 'schedule-2', clientId: 'client-domingo', dueDay: 16, frequency: 'monthly', amountDue: 850, isActive: true, createdAt: isoTime(-60, 8) },
    { id: 'schedule-3', clientId: 'client-ramos', dueDay: 16, frequency: 'monthly', amountDue: 540, isActive: true, createdAt: isoTime(-60, 8) },
    { id: 'schedule-4', clientId: 'client-ventura', dueDay: 16, frequency: 'monthly', amountDue: 1200, isActive: true, createdAt: isoTime(-60, 8) },
    { id: 'schedule-5', clientId: 'client-batac', dueDay: 16, frequency: 'monthly', amountDue: 300, isActive: true, createdAt: isoTime(-60, 8) },
    { id: 'schedule-6', clientId: 'client-navarro', dueDay: 16, frequency: 'monthly', amountDue: 980, isActive: true, createdAt: isoTime(-60, 8) },
  ];

  const visits: CollectionVisit[] = [
    {
      id: 'visit-1',
      clientId: 'client-marquez',
      collectorId: 'collector-maya',
      scheduledFor: isoDay(-1),
      visitedAt: isoTime(-1, 10),
      visitStatus: 'paid',
      amountCollected: 650,
      paymentMethod: 'cash',
      remarks: 'Full payment collected. Receipt issued.',
      latAtVisit: 6.1164,
      lngAtVisit: 125.1716,
      syncStatus: 'synced',
      createdAt: isoTime(-1, 10),
    },
    {
      id: 'visit-2',
      clientId: 'client-navarro',
      collectorId: 'collector-ben',
      scheduledFor: isoDay(-1),
      visitedAt: isoTime(-1, 15),
      visitStatus: 'cannot_locate',
      amountCollected: 0,
      paymentMethod: 'none',
      remarks: 'Landmark did not match. Collector requested pin review.',
      latAtVisit: 6.1362,
      lngAtVisit: 125.1024,
      syncStatus: 'synced',
      createdAt: isoTime(-1, 15),
    },
  ];

  const payments: Payment[] = [
    {
      id: 'payment-1',
      clientId: 'client-marquez',
      visitId: 'visit-1',
      collectorId: 'collector-maya',
      amount: 650,
      paidAt: isoTime(-1, 10),
      method: 'cash',
      referenceNo: 'OR-24011',
      notes: 'Collected in person.',
      syncStatus: 'synced',
    },
  ];

  const newClientRequests: NewClientRequest[] = [
    {
      id: 'request-1',
      requestedByCollectorId: 'collector-maya',
      fullName: 'Lorna Villanueva',
      phone: '+63 998 120 4011',
      addressText: 'Purok 6, Brgy. Apopong, General Santos City, South Cotabato',
      landmark: 'Beside the green tricycle shed',
      latitude: null,
      longitude: null,
      notes: 'Met during route. Wants monthly collection starting next cycle.',
      referencePhotos: [makeMockPhoto('Green tricycle shed', '#ff8e5e', 'collector-maya', isoTime(-1, 11))],
      proposedAmountDue: 450,
      proposedBalance: 450,
      status: 'pending_review',
      syncStatus: 'synced',
      createdAt: isoTime(-1, 11),
      reviewedAt: null,
      reviewerId: null,
      convertedClientId: null,
    },
  ];

  return {
    profiles,
    clients,
    assignments,
    schedules,
    visits,
    payments,
    newClientRequests,
    queue: [],
  };
}
