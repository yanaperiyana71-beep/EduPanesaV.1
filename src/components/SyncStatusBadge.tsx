import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { useFirestoreSync } from '../context/FirestoreSyncContext';

interface SyncStatusBadgeProps {
  compact?: boolean;
  onDarkSurface?: boolean;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  compact = false,
  onDarkSurface = true,
}) => {
  const { syncSnapshot, retrySync } = useFirestoreSync();
  const [retrying, setRetrying] = React.useState(false);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await retrySync();
    } finally {
      setRetrying(false);
    }
  };

  const formattedTime = syncSnapshot.lastSyncedAt
    ? new Date(syncSnapshot.lastSyncedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const statusConfig = {
    connected: {
      label: 'Connected',
      icon: CheckCircle2,
      spin: false,
      pillClass: onDarkSurface
        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
        : 'bg-emerald-50 text-emerald-700 border-emerald-300',
      dotClass: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]',
    },
    syncing: {
      label: 'Syncing',
      icon: Loader2,
      spin: true,
      pillClass: onDarkSurface
        ? 'bg-amber-400/20 text-amber-200 border-amber-300/50'
        : 'bg-amber-50 text-amber-800 border-amber-300',
      dotClass: 'bg-amber-400',
    },
    offline: {
      label: 'Offline',
      icon: WifiOff,
      spin: false,
      pillClass: onDarkSurface
        ? 'bg-amber-500/25 text-amber-200 border-amber-400/50'
        : 'bg-amber-100 text-amber-900 border-amber-300',
      dotClass: 'bg-amber-500',
    },
    error: {
      label: 'Sync Error',
      icon: AlertTriangle,
      spin: false,
      pillClass: onDarkSurface
        ? 'bg-rose-500/25 text-rose-200 border-rose-400/50'
        : 'bg-rose-50 text-rose-700 border-rose-300',
      dotClass: 'bg-rose-500',
    },
  }[syncSnapshot.status];

  const Icon = statusConfig.icon;
  const tooltipParts = [
    `Status Firestore: ${statusConfig.label}`,
    formattedTime ? `Sinkron terakhir: ${formattedTime}` : null,
    syncSnapshot.fromCache ? 'Sumber: Cache lokal aktif' : 'Sumber: Server realtime',
    syncSnapshot.isAnonymousSession ? 'Sesi: Anonymous (Publik terbatas)' : null,
    syncSnapshot.lastError ? `Error: ${syncSnapshot.lastError}` : null,
  ].filter(Boolean);

  return (
    <div
      className="inline-flex items-center gap-1.5"
      title={tooltipParts.join(' · ')}
    >
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border font-bold whitespace-nowrap transition-colors ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${statusConfig.pillClass}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusConfig.dotClass}`} />
        <Icon className={`w-3.5 h-3.5 shrink-0 ${statusConfig.spin ? 'animate-spin' : ''}`} />
        <span>{statusConfig.label}</span>
        {!compact && formattedTime && syncSnapshot.status === 'connected' && (
          <span className="opacity-75 font-mono text-[10px] hidden sm:inline">
            · {formattedTime}
          </span>
        )}
      </span>

      {(syncSnapshot.status === 'error' || syncSnapshot.status === 'offline') && (
        <button
          type="button"
          onClick={handleRetry}
          disabled={retrying}
          title="Coba pulihkan koneksi Firestore"
          className={`inline-flex items-center gap-1 rounded-full border font-bold transition-colors disabled:opacity-60 ${
            compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1 text-[11px]'
          } ${
            onDarkSurface
              ? 'bg-white/15 hover:bg-white/25 text-white border-white/25'
              : 'bg-slate-800 hover:bg-slate-900 text-white border-slate-700'
          }`}
        >
          <RefreshCw className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`} />
          <span>Pulihkan</span>
        </button>
      )}
    </div>
  );
};
