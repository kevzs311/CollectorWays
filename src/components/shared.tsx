import type { ReactNode } from 'react';
import type { ReferencePhoto } from '../types';

export function HeaderBar({
  title,
  subtitle,
  isOnline,
  actions,
}: {
  title: string;
  subtitle: string;
  isOnline: boolean;
  actions: ReactNode;
}) {
  return (
    <header className="topbar">
      <div>
        <span className="eyebrow">Collector Field Navigation and Collection Management System</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="topbar__actions">
        <StatusBadge label={isOnline ? 'Online' : 'Offline'} tone={isOnline ? 'success' : 'warning'} />
        {actions}
      </div>
    </header>
  );
}

export function MetricCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'sun' | 'sea' | 'ink' | 'warning';
}) {
  return (
    <article className={`metric-card metric-card--${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

export function StatusBadge({
  label,
  tone,
}: {
  label: string;
  tone: 'success' | 'warning' | 'muted';
}) {
  return <span className={`status-badge status-badge--${tone}`}>{label}</span>;
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}

export function ReferencePhotoGallery({
  photos,
  emptyMessage,
  onRemove,
}: {
  photos: ReferencePhoto[];
  emptyMessage: string;
  onRemove?: (photoId: string) => void;
}) {
  if (photos.length === 0) {
    return <p className="muted-copy">{emptyMessage}</p>;
  }

  return (
    <div className="photo-grid">
      {photos.map((photo) => (
        <figure key={photo.id} className="photo-card">
          <img src={photo.dataUrl} alt={photo.name} loading="lazy" />
          <figcaption className="photo-card__caption">
            <span>{photo.name}</span>
            {onRemove ? (
              <button className="photo-remove" type="button" onClick={() => onRemove(photo.id)}>
                Remove
              </button>
            ) : null}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
