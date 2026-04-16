export const DEFAULT_SERVICE_AREA = {
  region: 'Region XII',
  regionName: 'SOCCSKSARGEN',
  province: 'South Cotabato',
  city: 'General Santos City',
  country: 'Philippines',
  center: {
    latitude: 6.11639,
    longitude: 125.17162,
  },
};

const defaultAddressParts = [
  DEFAULT_SERVICE_AREA.city,
  DEFAULT_SERVICE_AREA.province,
  DEFAULT_SERVICE_AREA.region,
  DEFAULT_SERVICE_AREA.country,
];

export const DEFAULT_SERVICE_AREA_LABEL = defaultAddressParts.join(', ');

export function scopeAddressToServiceArea(addressText: string): string {
  const trimmed = addressText.trim();

  if (!trimmed) {
    return DEFAULT_SERVICE_AREA_LABEL;
  }

  const normalized = trimmed.toLowerCase();
  const scopedParts = [trimmed];

  defaultAddressParts.forEach((part) => {
    if (!normalized.includes(part.toLowerCase())) {
      scopedParts.push(part);
    }
  });

  return scopedParts.join(', ');
}
