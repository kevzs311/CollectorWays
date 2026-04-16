import { type ChangeEvent, type FormEvent, useDeferredValue, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEFAULT_SERVICE_AREA_LABEL } from '../config/location';
import { formatCurrency } from '../lib/helpers';
import {
  appendReferencePhotos,
  MAX_REFERENCE_PHOTOS,
  prepareReferencePhotos,
} from '../lib/reference-photos';
import type { AppData, NewClientRequest, Profile } from '../types';
import { emptyClientEditor, type ClientEditorState } from '../view-models';
import { HeaderBar, MetricCard, ReferencePhotoGallery, StatusBadge } from './shared';

export function AdminWorkspace({
  data,
  currentUser,
  isOnline,
  storageWarning,
  onLogout,
  onSyncQueue,
  onUpsertClient,
  onSetClientStatus,
  onImportCsv,
  onApproveNewClientRequest,
  onRejectNewClientRequest,
}: {
  data: AppData;
  currentUser: Profile;
  isOnline: boolean;
  storageWarning: string | null;
  onLogout: () => void;
  onSyncQueue: () => void;
  onUpsertClient: (payload: ClientEditorState) => void;
  onSetClientStatus: (clientId: string, status: 'active' | 'inactive') => void;
  onImportCsv: (csvText: string) => { imported: number; skipped: number };
  onApproveNewClientRequest: (requestId: string, adminId: string) => void;
  onRejectNewClientRequest: (requestId: string, adminId: string) => void;
}) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(data.clients[0]?.id ?? null);
  const [editorState, setEditorState] = useState<ClientEditorState>(emptyClientEditor(data.profiles[1]?.id ?? ''));
  const [csvInput, setCsvInput] = useState(
    'client_code,full_name,phone,address_text,landmark,amount_due,balance,collector_name,latitude,longitude\nCL-1200,Ana Lucero,+63 998 000 1200,Purok 5 Brgy. Dadiangas South,Near covered court,700,700,Maya Santos,6.1125,125.1748',
  );
  const [importMessage, setImportMessage] = useState(
    `Paste a CSV and import it directly into the demo dataset. Addresses default to ${DEFAULT_SERVICE_AREA_LABEL}.`,
  );
  const [editorMessage, setEditorMessage] = useState(
    `Reference photos are optional, stored locally in this demo, and limited to ${MAX_REFERENCE_PHOTOS} per client.`,
  );
  const deferredSearchTerm = useDeferredValue(searchTerm);

  const filteredClients = data.clients.filter((client) => {
    const query = deferredSearchTerm.trim().toLowerCase();

    if (!query) {
      return true;
    }

    return (
      client.fullName.toLowerCase().includes(query) ||
      client.clientCode.toLowerCase().includes(query) ||
      client.addressText.toLowerCase().includes(query)
    );
  });

  const selectedClient = selectedClientId
    ? data.clients.find((client) => client.id === selectedClientId) ?? null
    : null;
  const pendingQueue = data.queue.filter((item) => item.syncStatus !== 'synced');
  const geoReadyClients = data.clients.filter((client) => client.geoVerified).length;
  const cannotLocateVisits = data.visits.filter((visit) => visit.visitStatus === 'cannot_locate').length;
  const pendingRequests = data.newClientRequests.filter((request) => request.status === 'pending_review');

  useEffect(() => {
    if (!selectedClient) {
      setEditorState(emptyClientEditor(data.profiles.find((profile) => profile.role === 'collector')?.id ?? ''));
      return;
    }

    const assignedCollectorId =
      data.assignments.find((assignment) => assignment.clientId === selectedClient.id)?.collectorId ?? '';
    const scheduleAmount =
      data.schedules.find((schedule) => schedule.clientId === selectedClient.id && schedule.isActive)?.amountDue ?? 0;

    setEditorState({
      id: selectedClient.id,
      clientCode: selectedClient.clientCode,
      fullName: selectedClient.fullName,
      phone: selectedClient.phone,
      addressText: selectedClient.addressText,
      landmark: selectedClient.landmark,
      latitude: selectedClient.latitude?.toString() ?? '',
      longitude: selectedClient.longitude?.toString() ?? '',
      notes: selectedClient.notes,
      referencePhotos: selectedClient.referencePhotos,
      currentBalance: selectedClient.currentBalance.toString(),
      amountDue: scheduleAmount.toString(),
      collectorId: assignedCollectorId,
    });
  }, [data.assignments, data.clients, data.schedules, selectedClient]);

  function saveClient(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onUpsertClient(editorState);
    setEditorMessage('Client record saved, including any reference photos attached to it.');
  }

  function startNewClient(): void {
    setSelectedClientId(null);
    setEditorState(emptyClientEditor(data.profiles.find((profile) => profile.role === 'collector')?.id ?? ''));
    setEditorMessage(
      `Reference photos are optional, stored locally in this demo, and limited to ${MAX_REFERENCE_PHOTOS} per client.`,
    );
  }

  function runImport(): void {
    const result = onImportCsv(csvInput);
    setImportMessage(`Imported ${result.imported} client(s). Skipped ${result.skipped} duplicate or invalid row(s).`);
  }

  const pinReviewQueue = data.clients.filter((client) => {
    const relatedCannotLocateCount = data.visits.filter(
      (visit) => visit.clientId === client.id && visit.visitStatus === 'cannot_locate',
    ).length;

    return !client.geoVerified || relatedCannotLocateCount > 0;
  });

  function requestTone(request: NewClientRequest): 'success' | 'warning' | 'muted' {
    if (request.status === 'approved') {
      return 'success';
    }

    if (request.status === 'rejected') {
      return 'muted';
    }

    return 'warning';
  }

  async function attachClientPhotos(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = event.target.files;
    const remainingSlots = MAX_REFERENCE_PHOTOS - editorState.referencePhotos.length;

    if (!files?.length) {
      return;
    }

    if (remainingSlots <= 0) {
      setEditorMessage(`Only ${MAX_REFERENCE_PHOTOS} reference photos can be saved per client.`);
      event.target.value = '';
      return;
    }

    try {
      const preparedPhotos = await prepareReferencePhotos(Array.from(files).slice(0, remainingSlots), currentUser.id);
      setEditorState((previous) => ({
        ...previous,
        referencePhotos: appendReferencePhotos(previous.referencePhotos, preparedPhotos),
      }));
      setEditorMessage(`${preparedPhotos.length} reference photo(s) added to this client record draft.`);
    } catch {
      setEditorMessage('The selected photo could not be processed. Try a smaller or different image.');
    } finally {
      event.target.value = '';
    }
  }

  function removeClientPhoto(photoId: string): void {
    setEditorState((previous) => ({
      ...previous,
      referencePhotos: previous.referencePhotos.filter((photo) => photo.id !== photoId),
    }));
    setEditorMessage('Reference photo removed from this client record draft.');
  }

  return (
    <main className="screen workspace-screen">
      <HeaderBar
        title="Admin Workspace"
        subtitle={`Signed in as ${currentUser.fullName}`}
        isOnline={isOnline}
        actions={
          <>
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
        <MetricCard label="Total clients" value={String(data.clients.length)} tone="sun" />
        <MetricCard label="Geo verified" value={`${geoReadyClients}/${data.clients.length}`} tone="sea" />
        <MetricCard label="Cannot locate" value={String(cannotLocateVisits)} tone="ink" />
        <MetricCard label="New client requests" value={String(pendingRequests.length)} tone="warning" />
        <MetricCard label="Pending sync" value={String(pendingQueue.length)} tone="warning" />
      </section>

      {storageWarning ? <p className="warning-copy">{storageWarning}</p> : null}

      <section className="workspace-grid admin-grid">
        <section className="panel list-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Client Registry</span>
              <h2>Search and monitor</h2>
            </div>
            <button className="ghost-button" type="button" onClick={startNewClient}>
              New client
            </button>
          </div>

          <label className="search-field">
            <span>Search clients</span>
            <input
              type="search"
              placeholder="Name, code, or address"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>

          <div className="stack">
            {filteredClients.map((client) => {
              const assignedCollector = data.assignments.find((assignment) => assignment.clientId === client.id);
              const collectorName =
                data.profiles.find((profile) => profile.id === assignedCollector?.collectorId)?.fullName ??
                'Unassigned';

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
                      <p>{collectorName}</p>
                    </div>
                    <StatusBadge
                      label={client.status}
                      tone={client.status === 'active' ? 'success' : 'muted'}
                    />
                  </div>
                  <div className="client-card__bottom">
                    <span>{client.clientCode}</span>
                    <span>{client.geoVerified ? 'Geo-ready' : 'Needs pin'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="panel detail-panel">
          <form className="visit-form" onSubmit={saveClient}>
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Client Editor</span>
                <h2>{editorState.id ? 'Update client record' : 'Create a client'}</h2>
              </div>
              {editorState.id ? (
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() =>
                    onSetClientStatus(editorState.id!, selectedClient?.status === 'active' ? 'inactive' : 'active')
                  }
                >
                  {selectedClient?.status === 'active' ? 'Disable client' : 'Enable client'}
                </button>
              ) : null}
            </div>

            <div className="form-grid">
              <label>
                <span>Client code</span>
                <input
                  type="text"
                  value={editorState.clientCode}
                  onChange={(event) => setEditorState((previous) => ({ ...previous, clientCode: event.target.value }))}
                  placeholder="CL-1007"
                />
              </label>
              <label>
                <span>Full name</span>
                <input
                  type="text"
                  required
                  value={editorState.fullName}
                  onChange={(event) => setEditorState((previous) => ({ ...previous, fullName: event.target.value }))}
                  placeholder="Client full name"
                />
              </label>
              <label>
                <span>Phone</span>
                <input
                  type="text"
                  value={editorState.phone}
                  onChange={(event) => setEditorState((previous) => ({ ...previous, phone: event.target.value }))}
                  placeholder="+63..."
                />
              </label>
              <label>
                <span>Assigned collector</span>
                <select
                  value={editorState.collectorId}
                  onChange={(event) => setEditorState((previous) => ({ ...previous, collectorId: event.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {data.profiles
                    .filter((profile) => profile.role === 'collector')
                    .map((collector) => (
                      <option key={collector.id} value={collector.id}>
                        {collector.fullName}
                      </option>
                    ))}
                </select>
              </label>
              <label className="span-2">
                <span>Address</span>
                <input
                  type="text"
                  required
                  value={editorState.addressText}
                  onChange={(event) =>
                    setEditorState((previous) => ({ ...previous, addressText: event.target.value }))
                  }
                  placeholder="Street or purok, barangay, then the app scopes it to General Santos City"
                />
              </label>
              <label className="span-2">
                <span>Landmark</span>
                <input
                  type="text"
                  value={editorState.landmark}
                  onChange={(event) => setEditorState((previous) => ({ ...previous, landmark: event.target.value }))}
                  placeholder="Helpful location cue"
                />
              </label>
              <label>
                <span>Latitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={editorState.latitude}
                  onChange={(event) => setEditorState((previous) => ({ ...previous, latitude: event.target.value }))}
                  placeholder="6.116400"
                />
              </label>
              <label>
                <span>Longitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={editorState.longitude}
                  onChange={(event) => setEditorState((previous) => ({ ...previous, longitude: event.target.value }))}
                  placeholder="125.171600"
                />
              </label>
              <label>
                <span>Current balance</span>
                <input
                  type="number"
                  step="0.01"
                  value={editorState.currentBalance}
                  onChange={(event) =>
                    setEditorState((previous) => ({ ...previous, currentBalance: event.target.value }))
                  }
                  placeholder="0.00"
                />
              </label>
              <label>
                <span>Amount due</span>
                <input
                  type="number"
                  step="0.01"
                  value={editorState.amountDue}
                  onChange={(event) => setEditorState((previous) => ({ ...previous, amountDue: event.target.value }))}
                  placeholder="0.00"
                />
              </label>
            </div>

            <label>
              <span>Notes</span>
              <textarea
                rows={4}
                value={editorState.notes}
                onChange={(event) => setEditorState((previous) => ({ ...previous, notes: event.target.value }))}
                placeholder="Collector instructions, payment behavior, or pin notes"
              />
            </label>

            <label className="file-field">
              <span>Reference photos</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                onChange={attachClientPhotos}
              />
            </label>

            <ReferencePhotoGallery
              photos={editorState.referencePhotos}
              emptyMessage={`Optional: add up to ${MAX_REFERENCE_PHOTOS} house or landmark photos.`}
              onRemove={removeClientPhoto}
            />

            <p className="muted-copy">
              Service area default: {DEFAULT_SERVICE_AREA_LABEL}. New addresses and partial CSV rows are
              automatically scoped there.
            </p>
            <p className="muted-copy">Reference photos are saved when you tap Save client.</p>
            <p className="muted-copy">{editorMessage}</p>

            <div className="action-row">
              <button className="primary-button" type="submit">
                Save client
              </button>
              <button
                className="secondary-button"
                type="button"
                disabled={!isOnline || pendingQueue.length === 0}
                onClick={onSyncQueue}
              >
                Sync queue
              </button>
            </div>
          </form>

          <div className="detail-grid">
            <div className="info-card">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">Collector Requests</span>
                  <h3>Awaiting review</h3>
                </div>
              </div>
              <div className="stack compact-stack">
                {pendingRequests.length > 0 ? (
                  pendingRequests.map((request) => {
                    const collectorName =
                      data.profiles.find((profile) => profile.id === request.requestedByCollectorId)?.fullName ??
                      'Unknown collector';

                    return (
                      <article key={request.id} className="history-card">
                        <div className="history-card__top">
                          <strong>{request.fullName}</strong>
                          <StatusBadge label="Pending review" tone={requestTone(request)} />
                        </div>
                        <p>{collectorName}</p>
                        <p>{request.addressText}</p>
                        <p>
                          Proposed due: {formatCurrency(request.proposedAmountDue)} | Balance:{' '}
                          {formatCurrency(request.proposedBalance)}
                        </p>
                        <ReferencePhotoGallery
                          photos={request.referencePhotos}
                          emptyMessage="No reference photos attached to this collector request."
                        />
                        <div className="action-row">
                          <button
                            className="primary-button"
                            type="button"
                            onClick={() => onApproveNewClientRequest(request.id, currentUser.id)}
                          >
                            Approve to client
                          </button>
                          <button
                            className="ghost-button"
                            type="button"
                            onClick={() => onRejectNewClientRequest(request.id, currentUser.id)}
                          >
                            Reject
                          </button>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <p className="muted-copy">No collector-submitted clients are waiting for approval.</p>
                )}
              </div>
            </div>

            <div className="info-card">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">CSV Import</span>
                  <h3>Bulk intake</h3>
                </div>
                <button className="ghost-button" type="button" onClick={runImport}>
                  Import CSV
                </button>
              </div>
              <textarea
                rows={7}
                value={csvInput}
                onChange={(event) => setCsvInput(event.target.value)}
                className="csv-input"
              />
              <p className="muted-copy">{importMessage}</p>
            </div>

            <div className="info-card">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">Pin Verification</span>
                  <h3>Needs review</h3>
                </div>
              </div>
              <div className="stack compact-stack">
                {pinReviewQueue.map((client) => {
                  const relatedCannotLocateCount = data.visits.filter(
                    (visit) => visit.clientId === client.id && visit.visitStatus === 'cannot_locate',
                  ).length;
                  const activeSchedule =
                    data.schedules.find((schedule) => schedule.clientId === client.id && schedule.isActive)?.amountDue ??
                    0;

                  return (
                    <article key={client.id} className="history-card">
                      <div className="history-card__top">
                        <strong>{client.fullName}</strong>
                        <StatusBadge
                          label={!client.geoVerified ? 'Missing pin' : `${relatedCannotLocateCount} locate issue(s)`}
                          tone="warning"
                        />
                      </div>
                      <p>{client.addressText}</p>
                      <p>{formatCurrency(activeSchedule)} scheduled</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
