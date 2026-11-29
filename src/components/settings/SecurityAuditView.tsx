import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  AppCheckCheckResult,
  checkAppCheckStatus,
  getAppCheckDiagnostics,
  getFirebaseConnectionDiagnostics,
} from '../../firebase';
import { useFirestoreSync } from '../../context/FirestoreSyncContext';

function formatTimestampId(iso: string | null | undefined): string {
  if (!iso) return 'Belum diperiksa';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Belum diperiksa';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const SecurityAuditView: React.FC = () => {
  const {
    syncSnapshot,
    authReady,
    firebaseUser,
    isVerifiedStaff,
    isBootAdmin,
    userAccount,
    retrySync,
  } = useFirestoreSync();

  const [connDiag] = useState(() => getFirebaseConnectionDiagnostics());
  const [appCheckDiag, setAppCheckDiag] = useState<AppCheckCheckResult>(() =>
    getAppCheckDiagnostics()
  );
  const [checkingToken, setCheckingToken] = useState(false);
  const [testingFirestore, setTestingFirestore] = useState(false);
  const [hasExplicitTokenCheck, setHasExplicitTokenCheck] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    setAppCheckDiag(getAppCheckDiagnostics());
  }, [syncSnapshot.appCheckVerified, syncSnapshot.appCheckError, syncSnapshot.appCheckLastCheckedAt]);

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

  const handleCheckTokenAppCheck = async () => {
    setCheckingToken(true);
    try {
      // Jalankan getToken(appCheck, false) sesuai standar App Check SDK modular
      const result = await checkAppCheckStatus(false);
      setAppCheckDiag(result);
      setHasExplicitTokenCheck(true);
    } finally {
      setCheckingToken(false);
    }
  };

  const handleTestFirestoreConnection = async () => {
    setTestingFirestore(true);
    try {
      await retrySync();
    } finally {
      setTestingFirestore(false);
    }
  };

  const isActualAdmin = Boolean(isBootAdmin || userAccount?.role === 'admin');

  const tokenVerified = appCheckDiag.configured && appCheckDiag.verified;
  const tokenFailed = !tokenVerified && (Boolean(appCheckDiag.error) || hasExplicitTokenCheck);

  const consoleAppCheckUrl = `https://console.firebase.google.com/project/${connDiag.projectId}/appcheck/apps`;
  const consoleMetricsUrl = `https://console.firebase.google.com/project/${connDiag.projectId}/appcheck/products`;

  const authStatusText = !authReady
    ? 'Memeriksa Sesi Autentikasi...'
    : firebaseUser && isVerifiedStaff
    ? `Terautentikasi (${userAccount?.role?.toUpperCase() || (isBootAdmin ? 'ADMIN' : 'STAF')})`
    : firebaseUser && userAccount?.role === 'siswa'
    ? 'Terautentikasi (SISWA)'
    : firebaseUser?.isAnonymous
    ? 'Sesi Anonim Publik (Read-Only Terbatas)'
    : 'Belum Terautentikasi';

  const firestoreStatusText = !isOnline || syncSnapshot.status === 'offline'
    ? 'Offline (Cache Lokal Aktif)'
    : syncSnapshot.status === 'error'
    ? 'Sync Error'
    : syncSnapshot.status === 'syncing'
    ? 'Menyinkronkan Perubahan...'
    : 'Terhubung Realtime (Live Sync)';

  const recaptchaStatusText = appCheckDiag.debugMode
    ? tokenVerified
      ? 'Debug Provider Aktif & Terverifikasi'
      : 'Debug Provider Aktif (Non-reCAPTCHA di Dev)'
    : !connDiag.siteKeyConfigured
    ? 'Site Key Belum Dikonfigurasi'
    : tokenVerified
    ? 'reCAPTCHA Enterprise Aktif & Terverifikasi'
    : appCheckDiag.error
    ? 'Perlu Pemeriksaan Domain / Site Key'
    : 'reCAPTCHA Enterprise Siap (Production)';

  if (authReady && !isActualAdmin) {
    return (
      <div className="embossed-surface rounded-3xl p-8 max-w-2xl mx-auto text-center space-y-4 text-slate-50">
        <div className="w-14 h-14 rounded-2xl embossed-raised text-amber-300 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-extrabold text-white">Akses Khusus Administrator</h2>
        <p className="text-xs sm:text-sm text-sky-100/85 leading-relaxed">
          Halaman <strong>Audit Keamanan Aplikasi</strong> hanya tersedia untuk Administrator sekolah yang telah terautentikasi dan terverifikasi.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-50 max-w-6xl mx-auto">
      {/* Top 3D Blue Glassmorphism Hero Header */}
      <section className="embossed-surface rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-blue-500/20 blur-3xl"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl embossed-raised text-amber-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300">
                  EDU SMART · PUSAT KEAMANAN ADMIN
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border ${
                    connDiag.mode === 'development'
                      ? 'bg-sky-400/20 border-sky-300/45 text-sky-100'
                      : 'bg-emerald-400/20 border-emerald-300/45 text-emerald-100'
                  }`}
                >
                  Mode: {connDiag.mode === 'development' ? 'Development' : 'Production'}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1 tracking-tight">
                AUDIT KEAMANAN APLIKASI
              </h1>
              <p className="text-xs sm:text-sm text-sky-100/85 mt-1 leading-relaxed max-w-2xl">
                Pemeriksaan terpadu koneksi Firebase, Firebase Authentication, Firebase App Check
                (reCAPTCHA Enterprise), dan Cloud Firestore tanpa mengubah struktur database maupun
                menampilkan isi token rahasia.
              </p>
            </div>
          </div>

          {/* Primary Action Button: CEK TOKEN APP CHECK */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCheckTokenAppCheck}
              disabled={checkingToken}
              className="embossed-btn px-5 py-3.5 rounded-2xl text-white text-xs sm:text-sm font-extrabold tracking-wide flex items-center justify-center gap-2.5 disabled:opacity-65 cursor-pointer"
            >
              {checkingToken ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
              ) : (
                <KeyRound className="w-4 h-4 text-amber-300 shrink-0" />
              )}
              <span>{checkingToken ? 'MEMERIKSA TOKEN...' : 'CEK TOKEN APP CHECK'}</span>
            </button>

            <a
              href={consoleAppCheckUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-sky-200/30 text-sky-100 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-sky-200 shrink-0" />
              <span>Firebase Console</span>
            </a>
          </div>
        </div>

        {/* Live Token Check Status Banner */}
        <div className="relative z-10 mt-6">
          {checkingToken ? (
            <div className="embossed-well rounded-2xl p-4 sm:p-5 flex items-center gap-3.5 border border-sky-300/35">
              <Loader2 className="w-6 h-6 text-amber-300 animate-spin shrink-0" />
              <div>
                <div className="text-sm font-extrabold text-white">
                  Menjalankan Verifikasi App Check (<code className="font-mono">getToken(appCheck, false)</code>)...
                </div>
                <p className="text-xs text-sky-200/85 mt-0.5">
                  Memeriksa ketersediaan token resmi dari provider{' '}
                  {appCheckDiag.providerLabel}. Harap tunggu sebentar.
                </p>
              </div>
            </div>
          ) : tokenVerified ? (
            <div className="rounded-2xl p-4 sm:p-5 bg-emerald-500/20 backdrop-blur-xl border border-emerald-300/55 shadow-[0_12px_28px_rgba(6,78,59,0.35)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-400 text-emerald-950 flex items-center justify-center shrink-0 shadow-lg">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-2 flex-wrap">
                    <span className="px-3 py-1 rounded-lg bg-emerald-500 text-white text-xs font-extrabold tracking-wide shadow">
                      TERVERIFIKASI (TOKEN BERHASIL DIPEROLEH)
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-100">
                      Provider: {appCheckDiag.providerLabel}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-50/90 mt-2 leading-relaxed">
                    Firebase App Check berhasil menerbitkan token aktif untuk domain{' '}
                    <code className="font-mono bg-emerald-950/50 px-1.5 py-0.5 rounded text-emerald-100">
                      {appCheckDiag.hostname || 'localhost'}
                    </code>
                    . Isi token disembunyikan dan tidak disimpan ke Firestore maupun{' '}
                    <code className="font-mono">localStorage</code>.
                  </p>
                </div>
              </div>
              <div className="embossed-well rounded-xl px-4 py-2.5 text-right shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                  Waktu Pemeriksaan
                </div>
                <div className="text-xs font-mono font-bold text-white mt-0.5">
                  {formatTimestampId(appCheckDiag.lastCheckedAt)}
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-2xl p-4 sm:p-5 backdrop-blur-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                tokenFailed
                  ? 'bg-rose-500/20 border-rose-300/60 shadow-[0_12px_28px_rgba(136,19,55,0.38)]'
                  : 'bg-amber-500/15 border-amber-300/45 shadow-[0_12px_28px_rgba(120,53,15,0.28)]'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg ${
                    tokenFailed
                      ? 'bg-rose-500 text-white'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {tokenFailed ? (
                    <XCircle className="w-6 h-6" />
                  ) : (
                    <ShieldAlert className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <div className="inline-flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-3 py-1 rounded-lg text-xs font-extrabold tracking-wide shadow ${
                        tokenFailed
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {tokenFailed ? 'GAGAL' : 'MENUNGGU PEMERIKSAAN TOKEN'}
                    </span>
                    <span className="text-[11px] font-semibold text-sky-100">
                      Provider: {appCheckDiag.providerLabel}
                    </span>
                  </div>
                  <p className="text-xs text-rose-50/95 mt-2 leading-relaxed">
                    {appCheckDiag.error ||
                      'Klik tombol CEK TOKEN APP CHECK untuk menjalankan verifikasi getToken(appCheck, false).'}
                  </p>
                </div>
              </div>
              <div className="embossed-well rounded-xl px-4 py-2.5 text-right shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200">
                  Waktu Pemeriksaan Terakhir
                </div>
                <div className="text-xs font-mono font-bold text-white mt-0.5">
                  {formatTimestampId(appCheckDiag.lastCheckedAt)}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 7 Component Status Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* 1. Status Firebase Connection */}
        <div className="embossed-card rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl glass-3d-tile text-sky-200 flex items-center justify-center shrink-0">
                {isOnline ? (
                  <Wifi className="w-5 h-5 text-emerald-300" />
                ) : (
                  <WifiOff className="w-5 h-5 text-rose-300" />
                )}
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
                  1. Status Firebase Connection
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {connDiag.appInitialized && isOnline
                    ? 'Terhubung (Instance Tunggal)'
                    : !isOnline
                    ? 'Koneksi Internet Terputus'
                    : 'Instance Belum Aktif'}
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase ${
                connDiag.appInitialized && isOnline
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/40'
                  : 'bg-rose-500/25 text-rose-200 border border-rose-300/40'
              }`}
            >
              {connDiag.appInitialized && isOnline ? 'Aktif' : 'Offline'}
            </span>
          </div>
          <div className="embossed-well rounded-2xl p-3 text-[11px] space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Project ID</span>
              <span className="font-mono font-bold text-white truncate">{connDiag.projectId}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Domain Host</span>
              <span className="font-mono text-sky-100 truncate">{connDiag.hostname || '-'}</span>
            </div>
          </div>
        </div>

        {/* 2. Status Firebase Authentication */}
        <div className="embossed-card rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl glass-3d-tile text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
                  2. Status Firebase Authentication
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {authStatusText}
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase ${
                isVerifiedStaff
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/40'
                  : firebaseUser
                  ? 'bg-sky-500/25 text-sky-100 border border-sky-300/40'
                  : 'bg-amber-500/25 text-amber-200 border border-amber-300/40'
              }`}
            >
              {isVerifiedStaff ? 'Staf' : firebaseUser ? 'Publik' : 'Tamu'}
            </span>
          </div>
          <div className="embossed-well rounded-2xl p-3 text-[11px] space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Akun Aktif</span>
              <span className="font-semibold text-white truncate">
                {firebaseUser?.email || (firebaseUser?.isAnonymous ? 'Sesi Anonim Publik' : 'Belum Login')}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Auth Ready</span>
              <span className="font-mono text-sky-100">{authReady ? 'Ya' : 'Memuat...'}</span>
            </div>
          </div>
        </div>

        {/* 3. Status Firebase App Check */}
        <div className="embossed-card rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl glass-3d-tile flex items-center justify-center shrink-0">
                <ShieldCheck
                  className={`w-5 h-5 ${
                    tokenVerified
                      ? 'text-emerald-300'
                      : appCheckDiag.configured
                      ? 'text-amber-300'
                      : 'text-rose-300'
                  }`}
                />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
                  3. Status Firebase App Check
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {appCheckDiag.configured
                    ? 'Terinisialisasi Sebelum Firestore'
                    : 'Menunggu Konfigurasi Site Key'}
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase ${
                tokenVerified
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/40'
                  : appCheckDiag.configured
                  ? 'bg-amber-500/25 text-amber-200 border border-amber-300/40'
                  : 'bg-rose-500/25 text-rose-200 border border-rose-300/40'
              }`}
            >
              {tokenVerified ? 'Verified' : appCheckDiag.configured ? 'Init OK' : 'Pending'}
            </span>
          </div>
          <div className="embossed-well rounded-2xl p-3 text-[11px] space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Inisialisasi Tunggal</span>
              <span className="font-semibold text-white">
                {appCheckDiag.configured ? 'Ya (1x via SDK Modular)' : 'Belum Aktif'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Auto-Refresh Token</span>
              <span className="font-mono text-sky-100">
                {appCheckDiag.autoRefreshEnabled ? 'true (Aktif)' : 'false'}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Status reCAPTCHA Enterprise / Provider */}
        <div className="embossed-card rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl glass-3d-tile text-sky-200 flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
                  4. Status reCAPTCHA Enterprise
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {recaptchaStatusText}
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase ${
                appCheckDiag.debugMode
                  ? 'bg-sky-500/25 text-sky-100 border border-sky-300/40'
                  : connDiag.siteKeyConfigured
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/40'
                  : 'bg-amber-500/25 text-amber-200 border border-amber-300/40'
              }`}
            >
              {appCheckDiag.debugMode
                ? 'Debug Dev'
                : connDiag.siteKeyConfigured
                ? 'Site Key Ada'
                : 'Kosong'}
            </span>
          </div>
          <div className="embossed-well rounded-2xl p-3 text-[11px] space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Env Variable</span>
              <span className="font-mono text-sky-100">
                VITE_FIREBASE_APPCHECK_SITE_KEY
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Provider Aktif</span>
              <span className="font-mono text-white truncate">
                {appCheckDiag.debugMode
                  ? 'ReCaptchaEnterprise + Debug Token (Dev)'
                  : 'ReCaptchaEnterpriseProvider'}
              </span>
            </div>
          </div>
        </div>

        {/* 5. Status Cloud Firestore */}
        <div className="embossed-card rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl glass-3d-tile text-sky-200 flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
                  5. Status Cloud Firestore
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {firestoreStatusText}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTestFirestoreConnection}
              disabled={testingFirestore}
              title="Uji ulang sinkronisasi Firestore"
              className="px-2.5 py-1 rounded-lg embossed-btn text-[10px] font-extrabold text-white flex items-center gap-1 shrink-0 disabled:opacity-60"
            >
              {testingFirestore ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              <span>Tes</span>
            </button>
          </div>
          <div className="embossed-well rounded-2xl p-3 text-[11px] space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Listener Aktif</span>
              <span className="font-mono font-bold text-white">
                {syncSnapshot.activeListeners} onSnapshot()
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Sumber Data</span>
              <span className="font-semibold text-sky-100">
                {syncSnapshot.fromCache ? 'Cache Offline Lokal' : 'Server Firestore Realtime'}
              </span>
            </div>
          </div>
        </div>

        {/* 6 & 7. Mode Environment + Waktu Pemeriksaan Terakhir */}
        <div className="embossed-card rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl glass-3d-tile text-amber-300 flex items-center justify-center shrink-0">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
                  6. Mode & 7. Waktu Audit
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {connDiag.mode === 'development'
                    ? 'Development (Debug Diizinkan)'
                    : 'Production (Strict Enterprise)'}
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase ${
                connDiag.mode === 'development'
                  ? 'bg-sky-500/25 text-sky-100 border border-sky-300/40'
                  : 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/40'
              }`}
            >
              {connDiag.mode === 'development' ? 'DEV' : 'PROD'}
            </span>
          </div>
          <div className="embossed-well rounded-2xl p-3 text-[11px] space-y-1">
            <div className="flex justify-between gap-2 items-center">
              <span className="text-sky-200/75 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>Cek Terakhir</span>
              </span>
              <span className="font-mono font-bold text-white">
                {formatTimestampId(appCheckDiag.lastCheckedAt)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-sky-200/75">Debug Provider</span>
              <span className="font-semibold text-sky-100">
                {connDiag.mode === 'development'
                  ? appCheckDiag.debugMode
                    ? 'Aktif (Dev Saja)'
                    : 'Siap (Dev Saja)'
                  : 'Dinonaktifkan Permanen'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section E: Informasi Hasil Pemeriksaan + Safeguards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 embossed-surface rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-sky-200/20">
            <div className="flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-amber-300" />
              <h2 className="text-base font-extrabold text-white">
                Informasi Hasil Pemeriksaan App Check
              </h2>
            </div>
            <span className="text-[11px] font-mono text-sky-200/80">
              getToken(appCheck, false)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="embossed-well rounded-2xl p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                App Check Provider
              </div>
              <div className="font-extrabold text-white text-sm">
                {appCheckDiag.providerLabel}
              </div>
              <div className="text-[11px] text-sky-200/80">
                {connDiag.mode === 'development'
                  ? 'Development memakai Debug Provider terpisah (tanpa script reCAPTCHA Enterprise).'
                  : 'Production hanya memakai ReCaptchaEnterpriseProvider.'}
              </div>
            </div>

            <div className="embossed-well rounded-2xl p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                Status Inisialisasi App Check
              </div>
              <div className="font-extrabold text-white text-sm">
                {appCheckDiag.configured
                  ? 'Aktif (Diinisialisasi 1x Sebelum Firestore)'
                  : 'Belum Terinisialisasi'}
              </div>
              <div className="text-[11px] text-sky-200/80">
                isTokenAutoRefreshEnabled: {appCheckDiag.autoRefreshEnabled ? 'true' : 'false'}
              </div>
            </div>

            <div className="embossed-well rounded-2xl p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                Status Perolehan Token
              </div>
              <div
                className={`font-extrabold text-sm ${
                  tokenVerified
                    ? 'text-emerald-300'
                    : tokenFailed
                    ? 'text-rose-300'
                    : 'text-amber-300'
                }`}
              >
                {tokenVerified
                  ? 'TERVERIFIKASI (TOKEN BERHASIL DIPEROLEH)'
                  : tokenFailed
                  ? 'GAGAL'
                  : 'BELUM DIPERIKSA'}
              </div>
              <div className="text-[11px] text-sky-200/80">
                {tokenVerified
                  ? `Masa berlaku token s/d ${formatTimestampId(appCheckDiag.tokenExpireAt)}${
                      appCheckDiag.tokenByteLength
                        ? ` · Panjang token: ${appCheckDiag.tokenByteLength} karakter (isi disembunyikan)`
                        : ''
                    }`
                  : 'Isi token rahasia tidak pernah ditampilkan, disimpan ke Firestore, atau ditulis ke localStorage.'}
              </div>
            </div>

            <div className="embossed-well rounded-2xl p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                Environment Aplikasi & Database
              </div>
              <div className="font-extrabold text-white text-sm">
                {connDiag.mode === 'development' ? 'Development (Vite Dev)' : 'Production (Vite Build)'}
              </div>
              <div className="text-[11px] text-sky-200/80 font-mono truncate" title={connDiag.databaseId}>
                DB: {connDiag.databaseId}
              </div>
            </div>

            <div className="sm:col-span-2 embossed-well rounded-2xl p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                Pesan Error / Diagnosis Terakhir
              </div>
              {appCheckDiag.error ? (
                <div className="text-xs font-semibold text-rose-200 leading-relaxed flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>{appCheckDiag.error}</span>
                </div>
              ) : (
                <div className="text-xs font-semibold text-emerald-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>
                    Tidak ada error App Check terdeteksi. Sinkronisasi Firestore berjalan normal tanpa gangguan.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Section F Warning + Enforcement Safety Checklist */}
        <div className="embossed-surface rounded-3xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 pb-3 border-b border-sky-200/20">
              <Server className="w-5 h-5 text-amber-300 shrink-0" />
              <h2 className="text-base font-extrabold text-white">
                Panduan Verifikasi Server & Enforcement
              </h2>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-400/15 border border-amber-300/40 text-xs text-amber-50 space-y-1.5 leading-relaxed">
              <div className="font-extrabold text-amber-200 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Penting Sebelum Mengaktifkan Enforce</span>
              </div>
              <p>
                Berhasil memperoleh token di browser berarti SDK klien bekerja, namun{' '}
                <strong>belum membuktikan permintaan server sudah tercatat sebagai Verified Request</strong>.
              </p>
            </div>

            <ol className="list-decimal list-inside space-y-2 text-xs text-sky-100/90 leading-relaxed">
              <li>
                Pastikan tombol <strong>CEK TOKEN APP CHECK</strong> berstatus{' '}
                <span className="text-emerald-300 font-bold">TERVERIFIKASI</span>.
              </li>
              <li>
                Lakukan aktivitas membaca/menyimpan data Firestore di aplikasi EDU SMART.
              </li>
              <li>
                Buka <strong>Firebase Console → App Check → Cloud Firestore → Metrics</strong> dan
                pastikan grafik <em>Verified requests</em> meningkat signifikan (tanpa <em>Unverified</em> dari versi web terbaru).
              </li>
              <li>
                Enforcement sengaja <strong>belum diaktifkan otomatis</strong> oleh sistem agar pengguna aktif tidak terputus sebelum verifikasi server tuntas.
              </li>
            </ol>
          </div>

          <a
            href={consoleMetricsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="embossed-btn w-full py-3 px-4 rounded-2xl text-white text-xs font-extrabold flex items-center justify-center gap-2"
          >
            <ExternalLink className="w-4 h-4 text-amber-300" />
            <span>Pantau Metrics di Firebase Console</span>
          </a>
        </div>
      </section>
    </div>
  );
};
