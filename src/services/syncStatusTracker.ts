export type SyncStatus = 'connected' | 'syncing' | 'offline' | 'error';

export interface SyncStatusSnapshot {
  status: SyncStatus;
  inFlightWrites: number;
  hasPendingWrites: boolean;
  fromCache: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  activeListeners: number;
  isAnonymousSession: boolean;
  anonymousAuthBlocked: boolean;
  appCheckConfigured: boolean;
  appCheckProvider: 'enterprise' | 'debug' | 'none';
  appCheckDebugMode: boolean;
  appCheckVerified: boolean;
  appCheckTokenExpireAt: string | null;
  appCheckLastCheckedAt: string | null;
  appCheckError: string | null;
}

type SyncListener = (snapshot: SyncStatusSnapshot) => void;

class FirestoreSyncTracker {
  private listeners = new Set<SyncListener>();
  private state: SyncStatusSnapshot = {
    status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected',
    inFlightWrites: 0,
    hasPendingWrites: false,
    fromCache: false,
    lastSyncedAt: null,
    lastError: null,
    activeListeners: 0,
    isAnonymousSession: false,
    anonymousAuthBlocked: false,
    appCheckConfigured: false,
    appCheckProvider: 'none',
    appCheckDebugMode: false,
    appCheckVerified: false,
    appCheckTokenExpireAt: null,
    appCheckLastCheckedAt: null,
    appCheckError: null,
  };

  private recomputeStatus(): SyncStatus {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return 'offline';
    }
    if (this.state.lastError) {
      return 'error';
    }
    if (this.state.inFlightWrites > 0 || this.state.hasPendingWrites) {
      return 'syncing';
    }
    return 'connected';
  }

  private emit() {
    const nextStatus = this.recomputeStatus();
    if (nextStatus !== this.state.status) {
      this.state = { ...this.state, status: nextStatus };
    }
    const snapshot = { ...this.state };
    this.listeners.forEach((cb) => cb(snapshot));
  }

  getSnapshot(): SyncStatusSnapshot {
    return { ...this.state };
  }

  subscribe(cb: SyncListener): () => void {
    this.listeners.add(cb);
    cb({ ...this.state });
    return () => {
      this.listeners.delete(cb);
    };
  }

  setAppCheckConfigured(
    configured: boolean,
    provider: 'enterprise' | 'debug' | 'none' = configured ? 'enterprise' : 'none',
    debugMode = false
  ) {
    this.state = {
      ...this.state,
      appCheckConfigured: configured,
      appCheckProvider: provider,
      appCheckDebugMode: debugMode,
    };
    this.emit();
  }

  setAppCheckStatus(info: {
    verified: boolean;
    tokenExpireAt?: string | null;
    lastCheckedAt?: string | null;
    error?: string | null;
  }) {
    this.state = {
      ...this.state,
      appCheckVerified: info.verified,
      appCheckTokenExpireAt: info.tokenExpireAt ?? this.state.appCheckTokenExpireAt,
      appCheckLastCheckedAt: info.lastCheckedAt ?? new Date().toISOString(),
      appCheckError: info.error ?? null,
    };
    this.emit();
  }

  setAuthFlags(flags: { isAnonymousSession?: boolean; anonymousAuthBlocked?: boolean }) {
    this.state = {
      ...this.state,
      ...(flags.isAnonymousSession !== undefined ? { isAnonymousSession: flags.isAnonymousSession } : {}),
      ...(flags.anonymousAuthBlocked !== undefined
        ? { anonymousAuthBlocked: flags.anonymousAuthBlocked }
        : {}),
    };
    this.emit();
  }

  setOnlineState(online: boolean) {
    this.state = {
      ...this.state,
      ...(online ? {} : { fromCache: true }),
    };
    this.emit();
  }

  setActiveListenersCount(count: number) {
    this.state = { ...this.state, activeListeners: Math.max(0, count) };
    this.emit();
  }

  reportSnapshotMetadata(meta: { fromCache: boolean; hasPendingWrites: boolean }) {
    const nowIso = !meta.hasPendingWrites ? new Date().toISOString() : this.state.lastSyncedAt;
    this.state = {
      ...this.state,
      fromCache: meta.fromCache,
      hasPendingWrites: meta.hasPendingWrites,
      lastSyncedAt: nowIso || this.state.lastSyncedAt,
      lastError: null,
    };
    this.emit();
  }

  reportSyncSuccess() {
    this.state = {
      ...this.state,
      fromCache: false,
      lastSyncedAt: new Date().toISOString(),
      lastError: null,
    };
    this.emit();
  }

  reportSyncError(message: string) {
    this.state = {
      ...this.state,
      lastError: message,
    };
    this.emit();
  }

  clearError() {
    this.state = {
      ...this.state,
      lastError: null,
    };
    this.emit();
  }

  async trackWrite<T>(operation: () => Promise<T>): Promise<T> {
    this.state = {
      ...this.state,
      inFlightWrites: this.state.inFlightWrites + 1,
      lastError: null,
    };
    this.emit();

    try {
      const result = await operation();
      this.state = {
        ...this.state,
        inFlightWrites: Math.max(0, this.state.inFlightWrites - 1),
        lastSyncedAt: new Date().toISOString(),
        lastError: null,
      };
      this.emit();
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.state = {
        ...this.state,
        inFlightWrites: Math.max(0, this.state.inFlightWrites - 1),
        lastError: message,
      };
      this.emit();
      throw err;
    }
  }
}

export const syncTracker = new FirestoreSyncTracker();
