import { useNavigate } from 'react-router-dom';
import { DEFAULT_SERVICE_AREA_LABEL } from '../config/location';
import type { Profile } from '../types';
import { MetricCard } from './shared';

export function LoginPage({
  profiles,
  onLogin,
  onReset,
  pendingQueue,
}: {
  profiles: Profile[];
  onLogin: (profileId: string) => void;
  onReset: () => void;
  pendingQueue: number;
}) {
  const navigate = useNavigate();

  return (
    <main className="screen login-screen">
      <div className="hero-panel">
        <span className="eyebrow">Collector Operations PWA</span>
        <h1>Field-ready collection tracking with navigation handoff and offline-safe visit logging.</h1>
        <p>
          This starter mirrors your system design: admin manages clients and assignments, while
          collectors work from a mobile visit list with Waze and Google Maps launch points. The
          default service area is {DEFAULT_SERVICE_AREA_LABEL}.
        </p>
        <div className="hero-metrics">
          <MetricCard label="Demo roles" value={String(profiles.length)} tone="sun" />
          <MetricCard label="Offline queue" value={String(pendingQueue)} tone="sea" />
          <MetricCard label="PWA mode" value="Ready" tone="ink" />
        </div>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Demo Sign-In</span>
            <h2>Select a role</h2>
          </div>
          <button className="ghost-button" type="button" onClick={onReset}>
            Reset sample data
          </button>
        </div>

        <div className="login-grid">
          {profiles.map((profile) => (
            <button
              key={profile.id}
              type="button"
              className="login-card"
              onClick={() => {
                onLogin(profile.id);
                navigate(`/${profile.role}`);
              }}
            >
              <div className="login-card__top">
                <span className="role-pill">{profile.role}</span>
                <span>{profile.phone}</span>
              </div>
              <h3>{profile.fullName}</h3>
              <p>
                {profile.role === 'admin'
                  ? 'Manage clients, imports, pin verification, and oversight metrics.'
                  : "Open today's visit list, launch navigation, and record outcomes fast."}
              </p>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
