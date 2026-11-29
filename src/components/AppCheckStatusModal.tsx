import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AppCheckCheckResult,
  checkAppCheckStatus,
  getAppCheckDiagnostics,
} from '../firebase';

interface AppCheckStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AppCheckStatusModal: React.FC<AppCheckStatusModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [diag, setDiag] = useState<AppCheckCheckResult>(() => getAppCheckDiagnostics());
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDiag(getAppCheckDiagnostics());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRunCheck = async () => {
    setChecking(true);
    try {
      const res = await checkAppCheckStatus(false);
      setDiag(res);
    } finally {
      setChecking(false);
    }
  };

  const consoleAppCheckUrl = `https://console.firebase.google.com/project/${diag.projectId}/appcheck/apps`;

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white text-slate-800 rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden border-t-4 border-amber-400">
        {/* Header */}
        <div className="bg-[#0f1f3d] text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-[#0f1f3d] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold">
                Status & Verifikasi Firebase App Check
              </h3>
              <p className="text-[11px] text-slate-300">
                Proteksi Firestore & Autentikasi dari klien tidak sah
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
          {/* Live Status Banner */}
          <div
            className={`p-4 rounded-xl border flex items-start gap-3 ${
              diag.configured && diag.verified
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : diag.configured
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            {diag.configured && diag.verified ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 flex-1 min-w-0">
              <div className="font-extrabold text-sm">
                {diag.configured && diag.verified
                  ? 'App Check Aktif & Token Terverifikasi'
                  : diag.configured
                  ? 'App Check Terpasang tetapi Token Gagal Diverifikasi'
                  : 'App Check Menunggu Konfigurasi Site Key reCAPTCHA Enterprise'}
              </div>
              <p className="leading-relaxed opacity-90">
                {diag.configured && diag.verified
                  ? `Provider reCAPTCHA Enterprise aktif menghasilkan token valid untuk domain ${diag.hostname || 'aplikasi'}${diag.debugMode ? ' menggunakan mekanisme Debug Token resmi Firebase (Development)' : ''}.`
                  : diag.error ||
                    'Pasang environment variable VITE_FIREBASE_APPCHECK_SITE_KEY dengan Site Key reCAPTCHA Enterprise agar App Check aktif dikirim sebelum Firestore digunakan.'}
              </p>
            </div>
          </div>

          {/* Technical Diagnostics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Firebase Project ID</div>
              <div className="font-mono font-bold text-[#0f1f3d] truncate">{diag.projectId}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Provider App Check</div>
              <div className="font-bold text-[#0f1f3d]">
                {diag.provider === 'enterprise'
                  ? 'reCAPTCHA Enterprise'
                  : diag.provider === 'debug'
                  ? 'Debug Provider (Development)'
                  : 'Belum Aktif'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Mode Debug Development</div>
              <div className="font-bold text-[#0f1f3d]">
                {diag.debugMode
                  ? 'Aktif (Khusus Development)'
                  : 'Nonaktif (Production / Disabled)'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Domain Aktif</div>
              <div className="font-mono text-slate-700 truncate">{diag.hostname || '-'}</div>
            </div>
            <div className="sm:col-span-2">
              <div className="text-[10px] font-bold uppercase text-slate-400">Kedaluwarsa Token (Auto-Refresh Aktif)</div>
              <div className="font-mono text-slate-700">
                {diag.tokenExpireAt
                  ? new Date(diag.tokenExpireAt).toLocaleString('id-ID')
                  : 'Belum ada token'}
              </div>
            </div>
          </div>

          {/* Step-by-step How to Activate & Check */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
            <h4 className="font-extrabold text-[#0f1f3d] text-xs">
              Cara Mengaktifkan & Mengecek App Check (reCAPTCHA Enterprise):
            </h4>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-700 leading-relaxed">
              <li>
                Buka <strong>Firebase Console → App Check → Apps</strong>, pilih Web App Anda,
                lalu klik <strong>Register</strong> menggunakan <strong>reCAPTCHA Enterprise</strong>.
              </li>
              <li>
                Pastikan domain aplikasi ini (<code className="font-mono bg-white px-1 rounded">{diag.hostname || 'run.app'}</code>)
                terdaftar di daftar domain reCAPTCHA Enterprise pada Google Cloud Console.
              </li>
              <li>
                Salin <strong>Site Key</strong> ke environment variable{' '}
                <code className="font-mono bg-white px-1 rounded">VITE_FIREBASE_APPCHECK_SITE_KEY</code>.
                Pada mode <em>development</em>, debug provider aktif otomatis (lihat token debug di Console browser atau isi{' '}
                <code className="font-mono bg-white px-1 rounded">VITE_FIREBASE_APPCHECK_DEBUG_TOKEN</code>) dan tidak pernah aktif pada build production.
              </li>
              <li>
                <strong>Cara Cek Berhasil:</strong> Klik tombol <strong>Cek Token App Check</strong> di bawah; pastikan
                status berubah menjadi <strong>Terverifikasi</strong>, lalu pantau <em>Verified requests</em> di{' '}
                <strong>Firebase Console → App Check → Cloud Firestore → Metrics</strong> sebelum menekan <strong>Enforce</strong>.
              </li>
            </ol>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <a
            href={consoleAppCheckUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-[#0f1f3d] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka Firebase App Check</span>
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunCheck}
              disabled={checking}
              className="px-4 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#172e59] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {checking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{checking ? 'Memeriksa...' : 'Cek Token App Check'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
