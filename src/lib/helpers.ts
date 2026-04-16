import type { Profile, VisitStatus } from '../types';

const currencyFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 2,
});

export const visitStatusLabels: Record<VisitStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  partial: 'Partial',
  not_home: 'Not home',
  refused: 'Refused',
  cannot_locate: 'Cannot locate',
  rescheduled: 'Rescheduled',
};

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function parseCsv(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const headers = splitCsvLine(lines[0]).map((header) => header.toLowerCase().trim());

  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line);
    return headers.reduce<Record<string, string>>((row, header, index) => {
      row[header] = values[index] ?? '';
      return row;
    }, {});
  });
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];

    if (character === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (character === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += character;
  }

  cells.push(current.trim());
  return cells;
}

export function resolveCollectorId(profiles: Profile[], input: string): string {
  const normalized = input.trim().toLowerCase();

  if (!normalized) {
    return '';
  }

  return (
    profiles.find(
      (profile) =>
        profile.role === 'collector' &&
        (profile.id.toLowerCase() === normalized || profile.fullName.toLowerCase() === normalized),
    )?.id ?? ''
  );
}

export function getGeolocationReadiness(): { canUse: boolean; message: string } {
  if (!('geolocation' in navigator)) {
    return {
      canUse: false,
      message: 'Geolocation is not available in this browser.',
    };
  }

  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  if (!window.isSecureContext && !isLocalhost) {
    return {
      canUse: false,
      message:
        'Current location needs HTTPS on Android. This local phone preview is running on plain HTTP, so use manual latitude/longitude for now or open the app through HTTPS.',
    };
  }

  return {
    canUse: true,
    message: 'Location is ready. The browser will ask for permission if needed.',
  };
}
