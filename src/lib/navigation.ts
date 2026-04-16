import { scopeAddressToServiceArea } from '../config/location';
import type { Client } from '../types';

function encode(value: string): string {
  return encodeURIComponent(value);
}

export function buildWazeUrl(client: Client): string | null {
  if (client.latitude !== null && client.longitude !== null) {
    return `https://waze.com/ul?ll=${client.latitude},${client.longitude}&navigate=yes`;
  }

  if (client.addressText.trim()) {
    return `https://waze.com/ul?q=${encode(scopeAddressToServiceArea(client.addressText))}`;
  }

  return null;
}

export function buildGoogleMapsUrl(client: Client): string | null {
  if (client.latitude !== null && client.longitude !== null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${client.latitude},${client.longitude}`;
  }

  if (client.addressText.trim()) {
    return `https://www.google.com/maps/search/?api=1&query=${encode(scopeAddressToServiceArea(client.addressText))}`;
  }

  return null;
}

export function openExternalNavigation(url: string | null): void {
  if (!url) {
    return;
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}
