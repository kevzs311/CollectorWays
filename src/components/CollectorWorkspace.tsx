import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEFAULT_SERVICE_AREA_LABEL } from '../config/location';
import { buildGoogleMapsUrl, buildWazeUrl, openExternalNavigation } from '../lib/navigation';
import {
  appendReferencePhotos,
  MAX_REFERENCE_PHOTOS,
  prepareReferencePhotos,
} from '../lib/reference-photos';
import {
  formatCurrency,
  formatDateTime,
  getGeolocationReadiness,
  todayIsoDate,
  visitStatusLabels,
} from '../lib/helpers';
import type { AppData, Client, NewClientRequest, Profile, VisitStatus } from '../types';
import {
  emptyNewClientRequestForm,
  emptyVisitForm,
  type NewClientRequestFormState,
  type VisitFormState,
} from '../view-models';
import { EmptyState, HeaderBar, MetricCard, ReferencePhotoGallery, StatusBadge } from './shared';

export function CollectorWorkspace({
  data,
  currentUser,
  isOnline,
  storageWarning,
  onLogout,
  onSubmitVisit,
  onSubmitNewClientRequest,
  onSyncQueue,
}: {
  data: AppData;
  currentUser: Profile;
  isOnline: boolean;
  storageWarning: string | null;
  onLogout: () => void;
  onSubmitVisit: (collector: Profile, client: Client, form: VisitFormState, referenceNo: string) => void;
  onSubmitNewClientRequest: (collector: Profile, form: NewClientRequestFormState) => void;
  onSyncQueue: () => void;
}) {
  const navigate = useNavigate();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [showNewClientIntake, setShowNewClientIntake] = useState(false);
  const geolocationReadiness = getGeolocationReadiness();
  const [visitForm, setVisitForm] = useState<VisitFormState>(emptyVisitForm());
  const [newClientRequestForm, setNewClientRequestForm] = useState<NewClientRequestFormState>(emptyNewClientRequestForm());
  const [referenceNo, setReferenceNo] = useState('');
  const [locationMessage, setLocationMessage] = useState(
    geolocationReadiness.canUse
      ? 'Visit coordinates can be captured if the browser has permission.'
      : geolocationReadiness.message,
  );
  const [newClientMessage, setNewClientMessage] = useState(
    `Use this when a collector meets a new household in ${DEFAULT_SERVICE_AREA_LABEL}. Reference photos are optional but helpful.`,
  );

  const assignedClientIds = data.assignments
    .filter((assignment) => assignment.collectorId === currentUser.id)
    .map((assignment) => assignment.clientId);
  const myClients = data.clients.filter(
    (client) => assignedClientIds.includes(client.id) && client.status === 'active',
  );
  const selectedClient = myClients.find((client) => client.id === selectedClientId) ?? myClients[0] ?? null;
  const myVisits = data.visits.filter((visit) => visit.collectorId === currentUser.id);
  const myNewClientRequests = data.newClientRequests.filter(
    (request) => request.requestedByCollectorId === currentUser.id,
  );
  const pendingQueue = data.queue.filter((item) => item.syncStatus !== 'synced');
  const amountCollectedToday = myVisits
    .filter((visit) => visit.scheduledFor === todayIsoDate())
    .reduce((sum, visit) => sum + visit.amountCollected, 0);
  const pendingRequestCount = myNewClientRequests.filter((request) => request.status === 'pending_review').length;

  useEffect(() => {
    if (!selectedClient && myClients[0]) {
      setSelectedClientId(myClients[0].id);
      return;
    }

    if (selectedClientId && !myClients.some((client) => client.id === selectedClientId)) {
      setSelectedClientId(myClients[0]?.id ?? null);
    }
  }, [myClients, selectedClient, selectedClientId]);

  useEffect(() => {
    setVisitForm(emptyVisitForm());
    setReferenceNo('');
    setLocationMessage(
      geolocationReadiness.canUse
        ? 'Visit coordinates can be captured if the browser has permission.'
        : geolocationReadiness.message,
    );
  }, [geolocationReadiness.canUse, geolocationReadiness.message, selectedClientId]);

  function captureCurrentLocation(): void {
    if (!geolocationReadiness.canUse) {
      setLocationMessage(geolocationReadiness.message);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setVisitForm((previous) => ({
          ...previous,
          latAtVisit: Number(position.coords.latitude.toFixed(6)),
          lngAtVisit: Number(position.coords.longitude.toFixed(6)),
        }));
        setLocationMessage('Current collector position captured and attached to the visit.');
      },
      () => {
        setLocationMessage('Location capture was denied or unavailable. You can still submit the visit.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function submitCurrentVisit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    if (!selectedClient) {
      return;
    }

    onSubmitVisit(currentUser, selectedClient, visitForm, referenceNo.trim());
    setVisitForm(emptyVisitForm());
    setReferenceNo('');
    setLocationMessage(
      isOnline
        ? 'Visit saved and marked as synced.'
        : 'Visit saved locally. It will stay queued until a sync is run.',
    );
  }

  function captureProspectLocation(): void {
    if (!geolocationReadiness.canUse) {
      setNewClientMessage(geolocationReadiness.message);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setNewClientRequestForm((previous) => ({
          ...previous,
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
        }));
        setNewClientMessage('Current location captured for the new client request.');
      },
      () => {
        setNewClientMessage('Location capture was denied or unavailable. You can still submit without a pin.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function submitNewClient(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmitNewClientRequest(currentUser, newClientRequestForm);
    setNewClientRequestForm(emptyNewClientRequestForm());
    setShowNewClientIntake(false);
    setNewClientMessage(
      isOnline
        ? 'New client request sent for admin review.'
        : 'New client request saved locally. It will sync when the queue is processed.',
    );
  }

  async function attachNewClientPhotos(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = event.target.files;
    const remainingSlots = MAX_REFERENCE_PHOTOS - newClientRequestForm.referencePhotos.length;

    if (!files?.length) {
      return;
    }

    if (remainingSlots <= 0) {
      setNewClientMessage(`Only ${MAX_REFERENCE_PHOTOS} reference photos can be attached to one request.`);
      event.target.value = '';
      return;
    }

    try {
      const preparedPhotos = await prepareReferencePhotos(Array.from(files).slice(0, remainingSlots), currentUser.id);
      setNewClientRequestForm((previous) => ({
        ...previous,
        referencePhotos: appendReferencePhotos(previous.referencePhotos, preparedPhotos),
      }));
      setNewClientMessage(
        `${preparedPhotos.length} reference photo(s) attached for admin review and future navigation.`,
      );
    } catch {
      setNewClientMessage('The selected photo could not be processed. Try a smaller or different image.');
    } finally {
      event.target.value = '';
    }
  }

  function removeNewClientPhoto(photoId: string): void {
    setNewClientRequestForm((previous) => ({
      ...previous,
      referencePhotos: previous.referencePhotos.filter((photo) => photo.id !== photoId),
    }));
    setNewClientMessage('Reference photo removed from this draft request.');
  }

  const recentVisits = selectedClient
    ? data.visits
        .filter((visit) => visit.clientId === selectedClient.id)
        .sort((left, right) => right.visitedAt.localeCompare(left.visitedAt))
    : [];
  const dueAmount =
    data.schedules.find((schedule) => schedule.clientId === selectedClient?.id && schedule.isActive)?.amountDue ?? 0;

  function requestTone(request: NewClientRequest): 'success' | 'warning' | 'muted' {
    if (request.status === 'approved') {
      return 'success';
    }

    if (request.status === 'rejected') {
      return 'muted';
    }

    return 'warning';
  }

  function requestLabel(request: NewClientRequest): string {
    if (request.status === 'approved') {
      return 'Approved';
    }

    if (request.status === 'rejected') {
      return 'Rejected';
    }

    return 'Pending review';
  }

  return (
    <main className="screen workspace-screen">
      <HeaderBar
        title="Collector Workspace"
        subtitle={`Signed in as ${currentUser.fullName}`}
        isOnline={isOnline}
        actions={
          <>
            <button
              className="primary-button"
              type="button"
              onClick={() => setShowNewClientIntake((previous) => !previous)}
            >
              {showNewClientIntake ? 'Close new client' : 'New client'}
            </button>
            <button className="ghost-button" type="button" onClick={() => navigate('/login')}>
              Switch account
            </button>
            <button className="ghost-button" type="button" onClick={onLogout}>
              Log out
            </button>
          </>
        }
      />

      <section className="metrics-row">
        <MetricCard label="Assigned today" value={String(myClients.length)} tone="sun" />
        <MetricCard label="Collected today" value={formatCurrency(amountCollectedToday)} tone="sea" />
        <MetricCard label="New client requests" value={String(pendingRequestCount)} tone="warning" />
        <MetricCard label="Pending sync" value={String(pendingQueue.length)} tone="ink" />
      </section>

      {storageWarning ? <p className="warning-copy">{storageWarning}</p> : null}

      <section className="workspace-grid">
        <section className="panel list-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Today&apos;s Visits</span>
              <h2>Assigned clients</h2>
            </div>
            <span className="muted-copy">{todayIsoDate()}</span>
          </div>

          <div className="stack">
            {myClients.map((client) => {
              const schedule =
                data.schedules.find((item) => item.clientId === client.id && item.isActive)?.amountDue ?? 0;
              const latestVisit = data.visits.find((visit) => visit.clientId === client.id);

              return (
                <button
                  key={client.id}
                  type="button"
                  className={`client-card ${selectedClient?.id === client.id ? 'client-card--active' : ''}`}
                  onClick={() => setSelectedClientId(client.id)}
                >
                  <div className="client-card__top">
                    <div>
                      <strong>{client.fullName}</strong>
                      <p>{client.addressText}</p>
                    </div>
                    <StatusBadge
                      label={client.geoVerified ? 'Pin verified' : 'Pin review'}
                      tone={client.geoVerified ? 'success' : 'warning'}
                    />
                  </div>
                  <div className="client-card__bottom">
                    <span>{formatCurrency(schedule)} due</span>
                    <span>{latestVisit ? visitStatusLabels[latestVisit.visitStatus] : 'No visit yet'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="panel detail-panel">
          {selectedClient ? (
            <>
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">{selectedClient.clientCode}</span>
                  <h2>{selectedClient.fullName}</h2>
                </div>
                <StatusBadge
                  label={selectedClient.geoVerified ? 'Verified location' : 'Needs pin fix'}
                  tone={selectedClient.geoVerified ? 'success' : 'warning'}
                />
              </div>

              <div className="detail-grid">
                <div className="info-card">
                  <h3>Account snapshot</h3>
                  <ul className="detail-list">
                    <li>
                      <span>Phone</span>
                      <a href={`tel:${selectedClient.phone}`}>{selectedClient.phone}</a>
                    </li>
                    <li>
                      <span>Due amount</span>
                      <strong>{formatCurrency(dueAmount)}</strong>
                    </li>
                    <li>
                      <span>Balance</span>
                      <strong>{formatCurrency(selectedClient.currentBalance)}</strong>
                    </li>
                    <li>
                      <span>Landmark</span>
                      <strong>{selectedClient.landmark}</strong>
                    </li>
                  </ul>
                  <p className="note-block">{selectedClient.notes}</p>
                </div>

                <div className="info-card">
                  <h3>Navigation handoff</h3>
                  <p className="muted-copy">
                    Use Waze first, then fall back to Google Maps when needed.
                  </p>
                  <div className="action-row">
                    <button
                      className="primary-button"
                      type="button"
                      disabled={!buildWazeUrl(selectedClient)}
                      onClick={() => openExternalNavigation(buildWazeUrl(selectedClient))}
                    >
                      Open in Waze
                    </button>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={!buildGoogleMapsUrl(selectedClient)}
                      onClick={() => openExternalNavigation(buildGoogleMapsUrl(selectedClient))}
                    >
                      Google Maps
                    </button>
                  </div>
                  {!selectedClient.geoVerified ? (
                    <p className="warning-copy">
                      This client has no verified coordinates yet. Navigation will fall back to text
                      address search scoped to {DEFAULT_SERVICE_AREA_LABEL}.
                    </p>
                  ) : null}
                </div>

                <div className="info-card">
                  <h3>Reference photos</h3>
                  <p className="muted-copy">
                    House-front or landmark images help collectors confirm the right home before logging the visit.
                  </p>
                  <ReferencePhotoGallery
                    photos={selectedClient.referencePhotos}
                    emptyMessage="No reference photos saved for this client yet."
                  />
                </div>
              </div>

              <form className="visit-form" onSubmit={submitCurrentVisit}>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Visit Entry</span>
                    <h3>Record the field outcome</h3>
                  </div>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={captureCurrentLocation}
                    disabled={!geolocationReadiness.canUse}
                  >
                    Capture my location
                  </button>
                </div>

                <div className="form-grid">
                  <label>
                    <span>Visit status</span>
                    <select
                      value={visitForm.visitStatus}
                      onChange={(event) =>
                        setVisitForm((previous) => ({
                          ...previous,
                          visitStatus: event.target.value as VisitStatus,
                        }))
                      }
                    >
                      {Object.entries(visitStatusLabels).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    <span>Amount collected</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={visitForm.amountCollected}
                      onChange={(event) =>
                        setVisitForm((previous) => ({
                          ...previous,
                          amountCollected: event.target.value,
                        }))
                      }
                      placeholder="0.00"
                    />
                  </label>

                  <label>
                    <span>Payment method</span>
                    <select
                      value={visitForm.paymentMethod}
                      onChange={(event) =>
                        setVisitForm((previous) => ({
                          ...previous,
                          paymentMethod: event.target.value as 'cash' | 'gcash' | 'bank_transfer',
                        }))
                      }
                    >
                      <option value="cash">Cash</option>
                      <option value="gcash">GCash</option>
                      <option value="bank_transfer">Bank transfer</option>
                    </select>
                  </label>

                  <label>
                    <span>Reference no.</span>
                    <input
                      type="text"
                      value={referenceNo}
                      onChange={(event) => setReferenceNo(event.target.value)}
                      placeholder="Optional receipt or reference"
                    />
                  </label>
                </div>

                <label>
                  <span>Remarks</span>
                  <textarea
                    rows={4}
                    value={visitForm.remarks}
                    onChange={(event) =>
                      setVisitForm((previous) => ({
                        ...previous,
                        remarks: event.target.value,
                      }))
                    }
                    placeholder="Short field notes, reason for partial payment, or landmark updates"
                  />
                </label>

                <p className="muted-copy">{locationMessage}</p>
                <div className="action-row">
                  <button className="primary-button" type="submit">
                    Save visit
                  </button>
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={!isOnline || pendingQueue.length === 0}
                    onClick={onSyncQueue}
                  >
                    Sync pending work
                  </button>
                </div>
              </form>

              <div className="panel sub-panel">
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">History</span>
                    <h3>Recent visits</h3>
                  </div>
                </div>

                <div className="stack">
                  {recentVisits.length > 0 ? (
                    recentVisits.slice(0, 4).map((visit) => (
                      <article key={visit.id} className="history-card">
                        <div className="history-card__top">
                          <StatusBadge
                            label={visitStatusLabels[visit.visitStatus]}
                            tone={visit.visitStatus === 'cannot_locate' ? 'warning' : 'success'}
                          />
                          <span>{formatDateTime(visit.visitedAt)}</span>
                        </div>
                        <strong>{formatCurrency(visit.amountCollected)}</strong>
                        <p>{visit.remarks || 'No remarks added.'}</p>
                      </article>
                    ))
                  ) : (
                    <EmptyState
                      title="No visits yet"
                      body="Once the collector records the first attempt, history will appear here."
                    />
                  )}
                </div>
              </div>

            </>
          ) : (
            <EmptyState
              title="No assignments yet"
              body="Assign clients to this collector from the admin workspace to populate the field list."
            />
          )}

          <div className="panel sub-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">New Client Intake</span>
                <h3>Submit a client for review</h3>
              </div>
              <button
                className="ghost-button"
                type="button"
                onClick={() => setShowNewClientIntake((previous) => !previous)}
              >
                {showNewClientIntake ? 'Hide form' : 'Open form'}
              </button>
            </div>

            {showNewClientIntake ? (
              <form className="visit-form" onSubmit={submitNewClient}>
                <div className="action-row">
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={captureProspectLocation}
                    disabled={!geolocationReadiness.canUse}
                  >
                    Use current location
                  </button>
                </div>

                <div className="form-grid">
                  <label>
                    <span>Full name</span>
                    <input
                      type="text"
                      required
                      value={newClientRequestForm.fullName}
                      onChange={(event) =>
                        setNewClientRequestForm((previous) => ({
                          ...previous,
                          fullName: event.target.value,
                        }))
                      }
                      placeholder="Prospective client name"
                    />
                  </label>

                  <label>
                    <span>Phone</span>
                    <input
                      type="text"
                      value={newClientRequestForm.phone}
                      onChange={(event) =>
                        setNewClientRequestForm((previous) => ({
                          ...previous,
                          phone: event.target.value,
                        }))
                      }
                      placeholder="+63..."
                    />
                  </label>

                  <label className="span-2">
                    <span>Address</span>
                    <input
                      type="text"
                      required
                      value={newClientRequestForm.addressText}
                      onChange={(event) =>
                        setNewClientRequestForm((previous) => ({
                          ...previous,
                          addressText: event.target.value,
                        }))
                      }
                      placeholder="Street or purok, barangay"
                    />
                  </label>

                  <label className="span-2">
                    <span>Landmark</span>
                    <input
                      type="text"
                      value={newClientRequestForm.landmark}
                      onChange={(event) =>
                        setNewClientRequestForm((previous) => ({
                          ...previous,
                          landmark: event.target.value,
                        }))
                      }
                      placeholder="Helpful landmark for approval and future visits"
                    />
                  </label>

                  <label>
                    <span>Latitude</span>
                    <input
                      type="number"
                      step="0.000001"
                      value={newClientRequestForm.latitude}
                      onChange={(event) =>
                        setNewClientRequestForm((previous) => ({
                          ...previous,
                          latitude: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                    />
                  </label>

                  <label>
                    <span>Longitude</span>
                    <input
                      type="number"
                      step="0.000001"
                      value={newClientRequestForm.longitude}
                      onChange={(event) =>
                        setNewClientRequestForm((previous) => ({
                          ...previous,
                          longitude: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                    />
                  </label>

                  <label>
                    <span>Proposed amount due</span>
                    <input
                      type="number"
                      step="0.01"
                      value={newClientRequestForm.proposedAmountDue}
                      onChange={(event) =>
                        setNewClientRequestForm((previous) => ({
                          ...previous,
                          proposedAmountDue: event.target.value,
                        }))
                      }
                      placeholder="0.00"
                    />
                  </label>

                  <label>
                    <span>Starting balance</span>
                    <input
                      type="number"
                      step="0.01"
                      value={newClientRequestForm.proposedBalance}
                      onChange={(event) =>
                        setNewClientRequestForm((previous) => ({
                          ...previous,
                          proposedBalance: event.target.value,
                        }))
                      }
                      placeholder="0.00"
                    />
                  </label>
                </div>

                <label className="file-field">
                  <span>Reference photos</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    onChange={attachNewClientPhotos}
                  />
                </label>

                <ReferencePhotoGallery
                  photos={newClientRequestForm.referencePhotos}
                  emptyMessage={`Optional: add up to ${MAX_REFERENCE_PHOTOS} house or landmark photos.`}
                  onRemove={removeNewClientPhoto}
                />

                <label>
                  <span>Notes</span>
                  <textarea
                    rows={3}
                    value={newClientRequestForm.notes}
                    onChange={(event) =>
                      setNewClientRequestForm((previous) => ({
                        ...previous,
                        notes: event.target.value,
                      }))
                    }
                    placeholder="How the collector met them, due-cycle notes, or what admin should verify"
                  />
                </label>

                <p className="muted-copy">{newClientMessage}</p>
                <p className="muted-copy">Reference photos are saved when you tap Submit new client.</p>
                <div className="action-row">
                  <button className="primary-button" type="submit">
                    Submit new client
                  </button>
                </div>
              </form>
            ) : (
              <p className="muted-copy">
                Tap <strong>New client</strong> to open the collector intake form when you meet a new household.
              </p>
            )}

            <div className="stack">
              {myNewClientRequests.length > 0 ? (
                myNewClientRequests.slice(0, 3).map((request) => (
                  <article key={request.id} className="history-card">
                    <div className="history-card__top">
                      <strong>{request.fullName}</strong>
                      <StatusBadge label={requestLabel(request)} tone={requestTone(request)} />
                    </div>
                    <p>{request.addressText}</p>
                    <p>{request.referencePhotos.length} reference photo(s)</p>
                    <p>{formatDateTime(request.createdAt)}</p>
                  </article>
                ))
              ) : (
                <EmptyState
                  title="No client requests yet"
                  body="When a collector meets a new household, it can be captured here for admin approval."
                />
              )}
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
