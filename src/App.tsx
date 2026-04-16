import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './components/LoginPage';
import { AdminWorkspace } from './components/AdminWorkspace';
import { CollectorWorkspace } from './components/CollectorWorkspace';
import { scopeAddressToServiceArea } from './config/location';
import { makeId, parseCsv, resolveCollectorId, todayIsoDate } from './lib/helpers';
import { loadAppData, loadSessionUserId, resetDemoData, saveAppData, saveSessionUserId } from './lib/storage';
import type { AppData, Client, CollectionVisit, NewClientRequest, Payment, Profile, SyncQueueItem } from './types';
import type { ClientEditorState, NewClientRequestFormState, VisitFormState } from './view-models';

function AppContent() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => loadSessionUserId());
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  useEffect(() => {
    try {
      saveAppData(data);
      setStorageWarning(null);
    } catch {
      setStorageWarning(
        'This browser could not save the latest local changes. Large reference photos are the most common reason, so try one smaller photo and save again.',
      );
    }
  }, [data]);

  useEffect(() => {
    saveSessionUserId(currentUserId);
  }, [currentUserId]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const currentUser = data.profiles.find((profile) => profile.id === currentUserId) ?? null;

  function logIn(profileId: string): void {
    setCurrentUserId(profileId);
  }

  function logOut(): void {
    setCurrentUserId(null);
  }

  function resetAllData(): void {
    setData(resetDemoData());
    setCurrentUserId(null);
  }

  function syncQueue(): void {
    if (!isOnline) {
      return;
    }

    const syncedAt = new Date().toISOString();
    const pendingIds = new Set(
      data.queue.filter((item) => item.syncStatus !== 'synced').map((item) => item.entityId),
    );

    setData((previous) => ({
      ...previous,
      visits: previous.visits.map((visit) =>
        pendingIds.has(visit.id) ? { ...visit, syncStatus: 'synced' } : visit,
      ),
      payments: previous.payments.map((payment) =>
        pendingIds.has(payment.id) ? { ...payment, syncStatus: 'synced' } : payment,
      ),
      newClientRequests: previous.newClientRequests.map((request) =>
        pendingIds.has(request.id) ? { ...request, syncStatus: 'synced' } : request,
      ),
      queue: previous.queue.map((item) =>
        item.syncStatus === 'synced'
          ? item
          : {
              ...item,
              syncStatus: 'synced',
              lastAttemptAt: syncedAt,
            },
      ),
    }));
  }

  function submitVisit(
    collector: Profile,
    client: Client,
    form: VisitFormState,
    referenceNo: string,
  ): void {
    const visitId = makeId('visit');
    const paymentId = makeId('payment');
    const now = new Date().toISOString();
    const amountCollected = Number(form.amountCollected || 0);
    const syncStatus = isOnline ? 'synced' : 'pending';

    const visit: CollectionVisit = {
      id: visitId,
      clientId: client.id,
      collectorId: collector.id,
      scheduledFor: todayIsoDate(),
      visitedAt: now,
      visitStatus: form.visitStatus,
      amountCollected,
      paymentMethod: amountCollected > 0 ? form.paymentMethod : 'none',
      remarks: form.remarks.trim(),
      latAtVisit: form.latAtVisit,
      lngAtVisit: form.lngAtVisit,
      syncStatus,
      createdAt: now,
    };

    const payment =
      amountCollected > 0
        ? ({
            id: paymentId,
            clientId: client.id,
            visitId,
            collectorId: collector.id,
            amount: amountCollected,
            paidAt: now,
            method: form.paymentMethod,
            referenceNo,
            notes: form.remarks.trim(),
            syncStatus,
          } satisfies Payment)
        : null;

    const queueItems: SyncQueueItem[] = [];

    if (!isOnline) {
      queueItems.push({
        id: makeId('queue'),
        deviceId: 'android-demo-01',
        entityType: 'visit',
        entityId: visitId,
        entityPayload: visit,
        syncStatus: 'pending',
        retryCount: 0,
        createdAt: now,
        lastAttemptAt: null,
      });

      if (payment) {
        queueItems.push({
          id: makeId('queue'),
          deviceId: 'android-demo-01',
          entityType: 'payment',
          entityId: paymentId,
          entityPayload: payment,
          syncStatus: 'pending',
          retryCount: 0,
          createdAt: now,
          lastAttemptAt: null,
        });
      }
    }

    setData((previous) => ({
      ...previous,
      clients: previous.clients.map((item) =>
        item.id === client.id
          ? {
              ...item,
              currentBalance: Math.max(0, item.currentBalance - amountCollected),
              updatedAt: now,
            }
          : item,
      ),
      visits: [visit, ...previous.visits],
      payments: payment ? [payment, ...previous.payments] : previous.payments,
      queue: [...queueItems, ...previous.queue],
    }));
  }

  function submitNewClientRequest(collector: Profile, form: NewClientRequestFormState): void {
    const requestId = makeId('request');
    const now = new Date().toISOString();
    const latitude = form.latitude.trim() ? Number(form.latitude) : null;
    const longitude = form.longitude.trim() ? Number(form.longitude) : null;
    const request: NewClientRequest = {
      id: requestId,
      requestedByCollectorId: collector.id,
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      addressText: scopeAddressToServiceArea(form.addressText),
      landmark: form.landmark.trim(),
      latitude,
      longitude,
      notes: form.notes.trim(),
      referencePhotos: form.referencePhotos,
      proposedAmountDue: Number(form.proposedAmountDue || 0),
      proposedBalance: Number(form.proposedBalance || form.proposedAmountDue || 0),
      status: 'pending_review',
      syncStatus: isOnline ? 'synced' : 'pending',
      createdAt: now,
      reviewedAt: null,
      reviewerId: null,
      convertedClientId: null,
    };

    const queueItems: SyncQueueItem[] = [];

    if (!isOnline) {
      queueItems.push({
        id: makeId('queue'),
        deviceId: 'android-demo-01',
        entityType: 'client_request',
        entityId: requestId,
        entityPayload: request,
        syncStatus: 'pending',
        retryCount: 0,
        createdAt: now,
        lastAttemptAt: null,
      });
    }

    setData((previous) => ({
      ...previous,
      newClientRequests: [request, ...previous.newClientRequests],
      queue: [...queueItems, ...previous.queue],
    }));
  }

  function upsertClient(payload: ClientEditorState): void {
    const now = new Date().toISOString();
    const latitude = payload.latitude.trim() ? Number(payload.latitude) : null;
    const longitude = payload.longitude.trim() ? Number(payload.longitude) : null;
    const geoVerified = latitude !== null && longitude !== null;
    const nextClientCode = payload.clientCode.trim() || `CL-${Math.floor(Math.random() * 9000 + 1000)}`;
    const existingClient = payload.id
      ? data.clients.find((client) => client.id === payload.id)
      : undefined;

    const client: Client = {
      id: payload.id ?? makeId('client'),
      clientCode: nextClientCode,
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim(),
      addressText: scopeAddressToServiceArea(payload.addressText),
      landmark: payload.landmark.trim(),
      latitude,
      longitude,
      geoVerified,
      pinMissing: !geoVerified,
      status: existingClient?.status ?? 'active',
      notes: payload.notes.trim(),
      referencePhotos: payload.referencePhotos,
      currentBalance: Number(payload.currentBalance || 0),
      createdAt: existingClient?.createdAt ?? now,
      updatedAt: now,
    };

    const collectorId = payload.collectorId.trim();
    const nextScheduleAmount = Number(payload.amountDue || 0);

    setData((previous) => {
      const previousAssignment = previous.assignments.find((assignment) => assignment.clientId === client.id);
      const previousSchedule = previous.schedules.find((schedule) => schedule.clientId === client.id);
      const clientExists = previous.clients.some((item) => item.id === client.id);

      return {
        ...previous,
        clients: clientExists
          ? previous.clients.map((item) => (item.id === client.id ? client : item))
          : [client, ...previous.clients],
        assignments: [
          ...previous.assignments.filter((assignment) => assignment.clientId !== client.id),
          ...(collectorId
            ? [
                {
                  id: previousAssignment?.id ?? makeId('assignment'),
                  clientId: client.id,
                  collectorId,
                  assignedAt: previousAssignment?.assignedAt ?? now,
                  isPrimary: true,
                },
              ]
            : []),
        ],
        schedules: [
          ...previous.schedules.filter((schedule) => schedule.clientId !== client.id),
          {
            id: previousSchedule?.id ?? makeId('schedule'),
            clientId: client.id,
            dueDay: 16,
            frequency: 'monthly',
            amountDue: nextScheduleAmount,
            isActive: true,
            createdAt: previousSchedule?.createdAt ?? now,
          },
        ],
      };
    });
  }

  function setClientStatus(clientId: string, status: 'active' | 'inactive'): void {
    const now = new Date().toISOString();
    setData((previous) => ({
      ...previous,
      clients: previous.clients.map((client) =>
        client.id === clientId ? { ...client, status, updatedAt: now } : client,
      ),
    }));
  }

  function importClientsFromCsv(csvText: string): { imported: number; skipped: number } {
    const rows = parseCsv(csvText);
    let imported = 0;
    let skipped = 0;

    setData((previous) => {
      const nextClients = [...previous.clients];
      const nextAssignments = [...previous.assignments];
      const nextSchedules = [...previous.schedules];

      rows.forEach((row) => {
        const clientCode = (row.client_code ?? '').trim();
        const fullName = (row.full_name ?? '').trim();

        if (!clientCode || !fullName || nextClients.some((client) => client.clientCode === clientCode)) {
          skipped += 1;
          return;
        }

        const collectorId = resolveCollectorId(previous.profiles, row.collector_id ?? row.collector_name ?? '');
        const latitude = row.latitude ? Number(row.latitude) : null;
        const longitude = row.longitude ? Number(row.longitude) : null;
        const now = new Date().toISOString();
        const clientId = makeId('client');

        nextClients.unshift({
          id: clientId,
          clientCode,
          fullName,
          phone: (row.phone ?? '').trim(),
          addressText: scopeAddressToServiceArea(row.address_text ?? ''),
          landmark: (row.landmark ?? '').trim(),
          latitude,
          longitude,
          geoVerified: latitude !== null && longitude !== null,
          pinMissing: latitude === null || longitude === null,
          status: 'active',
          notes: (row.notes ?? '').trim(),
          referencePhotos: [],
          currentBalance: Number(row.balance ?? row.amount_due ?? 0),
          createdAt: now,
          updatedAt: now,
        });

        nextSchedules.push({
          id: makeId('schedule'),
          clientId,
          dueDay: 16,
          frequency: 'monthly',
          amountDue: Number(row.amount_due ?? 0),
          isActive: true,
          createdAt: now,
        });

        if (collectorId) {
          nextAssignments.push({
            id: makeId('assignment'),
            clientId,
            collectorId,
            assignedAt: now,
            isPrimary: true,
          });
        }

        imported += 1;
      });

      return {
        ...previous,
        clients: nextClients,
        assignments: nextAssignments,
        schedules: nextSchedules,
      };
    });

    return { imported, skipped };
  }

  function approveNewClientRequest(requestId: string, adminId: string): void {
    const request = data.newClientRequests.find((item) => item.id === requestId);

    if (!request || request.status !== 'pending_review') {
      return;
    }

    const now = new Date().toISOString();
    const clientId = makeId('client');
    const amountDue = request.proposedAmountDue;
    const balance = request.proposedBalance;
    const client: Client = {
      id: clientId,
      clientCode: `CL-${Math.floor(Math.random() * 9000 + 1000)}`,
      fullName: request.fullName,
      phone: request.phone,
      addressText: request.addressText,
      landmark: request.landmark,
      latitude: request.latitude,
      longitude: request.longitude,
      geoVerified: request.latitude !== null && request.longitude !== null,
      pinMissing: request.latitude === null || request.longitude === null,
      status: 'active',
      notes: request.notes,
      referencePhotos: request.referencePhotos,
      currentBalance: balance,
      createdAt: now,
      updatedAt: now,
    };

    setData((previous) => ({
      ...previous,
      clients: [client, ...previous.clients],
      assignments: [
        {
          id: makeId('assignment'),
          clientId,
          collectorId: request.requestedByCollectorId,
          assignedAt: now,
          isPrimary: true,
        },
        ...previous.assignments,
      ],
      schedules: [
        {
          id: makeId('schedule'),
          clientId,
          dueDay: 16,
          frequency: 'monthly',
          amountDue,
          isActive: true,
          createdAt: now,
        },
        ...previous.schedules,
      ],
      newClientRequests: previous.newClientRequests.map((item) =>
        item.id === requestId
          ? {
              ...item,
              status: 'approved',
              reviewedAt: now,
              reviewerId: adminId,
              convertedClientId: clientId,
            }
          : item,
      ),
    }));
  }

  function rejectNewClientRequest(requestId: string, adminId: string): void {
    const now = new Date().toISOString();
    setData((previous) => ({
      ...previous,
      newClientRequests: previous.newClientRequests.map((item) =>
        item.id === requestId
          ? {
              ...item,
              status: 'rejected',
              reviewedAt: now,
              reviewerId: adminId,
            }
          : item,
      ),
    }));
  }

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate replace to={currentUser ? `/${currentUser.role}` : '/login'} />}
      />
      <Route
        path="/login"
        element={
          <LoginPage
            profiles={data.profiles}
            onLogin={logIn}
            onReset={resetAllData}
            pendingQueue={data.queue.filter((item) => item.syncStatus !== 'synced').length}
          />
        }
      />
      <Route
        path="/collector"
        element={
          currentUser?.role === 'collector' ? (
            <CollectorWorkspace
              data={data}
              currentUser={currentUser}
              isOnline={isOnline}
              storageWarning={storageWarning}
              onLogout={logOut}
              onSubmitVisit={submitVisit}
              onSubmitNewClientRequest={submitNewClientRequest}
              onSyncQueue={syncQueue}
            />
          ) : (
            <Navigate replace to="/login" />
          )
        }
      />
      <Route
        path="/admin"
        element={
          currentUser?.role === 'admin' ? (
            <AdminWorkspace
              data={data}
              currentUser={currentUser}
              isOnline={isOnline}
              storageWarning={storageWarning}
              onLogout={logOut}
              onSyncQueue={syncQueue}
              onUpsertClient={upsertClient}
              onSetClientStatus={setClientStatus}
              onImportCsv={importClientsFromCsv}
              onApproveNewClientRequest={approveNewClientRequest}
              onRejectNewClientRequest={rejectNewClientRequest}
            />
          ) : (
            <Navigate replace to="/login" />
          )
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <HashRouter>
        <AppContent />
      </HashRouter>
    </div>
  );
}
