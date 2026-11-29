import { deleteApp, FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  AppCheck,
  getToken as getAppCheckToken,
  initializeAppCheck,
  onTokenChanged,
  ReCaptchaEnterpriseProvider,
} from 'firebase/app-check';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInAnonymously,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  onSnapshotsInSync,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { syncTracker } from './services/syncStatusTracker';

const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// =========================================================
// FIREBASE APP CHECK (reCAPTCHA ENTERPRISE · BEFORE FIRESTORE)
// =========================================================
const globalAppCheckScope = globalThis as typeof globalThis & {
  __edusmartAppCheckInstance?: AppCheck;
  __edusmartAppCheckTokenListenerAttached?: boolean;
};

let appCheckInstance: AppCheck | null = globalAppCheckScope.__edusmartAppCheckInstance ?? null;
let appCheckDebugActive = false;

const configuredSiteKey = (
  import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY ||
  (firebaseConfig as { recaptchaSiteKey?: string }).recaptchaSiteKey ||
  ''
).trim();

function decodeAppCheckTokenExpiry(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    return typeof payload.exp === 'number' ? new Date(payload.exp * 1000).toISOString() : null;
  } catch {
    return null;
  }
}

function formatAppCheckError(err: unknown, debugModeActive = false): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('appCheck/recaptcha-error')) {
    return 'Verifikasi reCAPTCHA Enterprise gagal. Pastikan Site Key valid dan domain aplikasi terdaftar pada reCAPTCHA Enterprise di Google Cloud.';
  }
  if (raw.includes('appCheck/fetch-status-error') || raw.includes('403')) {
    if (debugModeActive) {
      return 'Server Firebase App Check menolak Debug Token (HTTP 403). Buka Browser Console (F12), salin UUID "Firebase App Check debug token: ...", lalu daftarkan pada Firebase Console → App Check → Apps → Manage debug tokens untuk proyek ini.';
    }
    return 'Server Firebase App Check menolak token/site key. Periksa kesesuaian Site Key reCAPTCHA Enterprise dengan project Firebase.';
  }
  if (raw.includes('appCheck/throttled')) {
    return 'Permintaan token App Check dibatasi sementara (throttled). Tunggu beberapa saat lalu coba cek kembali.';
  }
  if (raw.includes('appCheck/fetch-network-error') || raw.toLowerCase().includes('network')) {
    return 'Gagal menghubungi server verifikasi App Check karena gangguan jaringan.';
  }
  return raw;
}

const isDevRuntime = Boolean(
  __EDU_SMART_IS_DEV_SERVER__ &&
    import.meta.env.DEV &&
    !import.meta.env.PROD &&
    import.meta.env.MODE === 'development'
);

function initAppCheckBeforeFirestore(firebaseApp: FirebaseApp): AppCheck | null {
  if (typeof window === 'undefined') {
    return null;
  }

  // 1. Mekanisme Debug Token resmi Firebase HANYA pada Vite dev server, dibuang total dari build production
  if (__EDU_SMART_IS_DEV_SERVER__ && import.meta.env.DEV && !import.meta.env.PROD) {
    if (typeof self !== 'undefined') {
      const rawDebugToken = String(import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN ?? '')
        .replace(/^['"]|['"]$/g, '')
        .trim();
      if (rawDebugToken.toLowerCase() === 'false' || rawDebugToken === '0') {
        appCheckDebugActive = false;
      } else {
        (
          self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string }
        ).FIREBASE_APPCHECK_DEBUG_TOKEN =
          rawDebugToken && rawDebugToken.toLowerCase() !== 'true' ? rawDebugToken : true;
        appCheckDebugActive = true;
      }
    }
  } else {
    appCheckDebugActive = false;
  }

  const activeProviderType: 'debug' | 'enterprise' =
    __EDU_SMART_IS_DEV_SERVER__ && import.meta.env.DEV && !import.meta.env.PROD && appCheckDebugActive
      ? 'debug'
      : 'enterprise';

  // 2. Pastikan initializeAppCheck hanya dilakukan satu kali saja
  if (appCheckInstance) {
    syncTracker.setAppCheckConfigured(true, activeProviderType, appCheckDebugActive);
    return appCheckInstance;
  }

  // 3. reCAPTCHA Enterprise Site Key wajib tersedia sebelum memanggil ReCaptchaEnterpriseProvider
  if (!configuredSiteKey) {
    const setupMsg =
      __EDU_SMART_IS_DEV_SERVER__ && import.meta.env.DEV && !import.meta.env.PROD && appCheckDebugActive
        ? 'Site Key reCAPTCHA Enterprise (VITE_FIREBASE_APPCHECK_SITE_KEY) belum diisi. Pasang Site Key agar App Check dapat menginisialisasi ReCaptchaEnterpriseProvider dan memproses Debug Token resmi di development.'
        : 'Environment variable VITE_FIREBASE_APPCHECK_SITE_KEY belum diisi. Tambahkan Site Key reCAPTCHA Enterprise untuk mengaktifkan verifikasi App Check pada production.';
    console.warn(`[EDU SMART · App Check] ${setupMsg}`);
    syncTracker.setAppCheckConfigured(false, 'none', appCheckDebugActive);
    syncTracker.setAppCheckStatus({
      verified: false,
      error: setupMsg,
    });
    return null;
  }

  try {
    // Gunakan ReCaptchaEnterpriseProvider resmi. Pada development dengan debug token aktif,
    // Firebase App Check SDK otomatis menggunakan Debug Token resmi sebelum memanggil provider.
    const provider = new ReCaptchaEnterpriseProvider(configuredSiteKey);

    const instance = initializeAppCheck(firebaseApp, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
    appCheckInstance = instance;
    globalAppCheckScope.__edusmartAppCheckInstance = instance;
    syncTracker.setAppCheckConfigured(true, activeProviderType, appCheckDebugActive);

    if (__EDU_SMART_IS_DEV_SERVER__ && import.meta.env.DEV && !import.meta.env.PROD && appCheckDebugActive) {
      console.info(
        `[EDU SMART · App Check] Mode Debug Development aktif pada project "${firebaseApp.options.projectId}". Periksa baris "Firebase App Check debug token: ..." di Console browser ini lalu daftarkan pada Firebase Console → App Check → Apps → Manage debug tokens.`
      );
    }

    if (!globalAppCheckScope.__edusmartAppCheckTokenListenerAttached) {
      globalAppCheckScope.__edusmartAppCheckTokenListenerAttached = true;
      onTokenChanged(
        instance,
        (tokenResult) => {
          const hasToken = Boolean(tokenResult.token && tokenResult.token.length > 0);
          syncTracker.setAppCheckStatus({
            verified: hasToken,
            tokenExpireAt: hasToken ? decodeAppCheckTokenExpiry(tokenResult.token) : null,
            lastCheckedAt: new Date().toISOString(),
            error: hasToken ? null : 'Token App Check belum tersedia.',
          });
        },
        (error) => {
          const message = formatAppCheckError(error, appCheckDebugActive);
          console.warn('[EDU SMART · App Check] Gagal memperbarui token:', message);
          syncTracker.setAppCheckStatus({
            verified: false,
            lastCheckedAt: new Date().toISOString(),
            error: message,
          });
        }
      );
    }

    return instance;
  } catch (err) {
    const message = formatAppCheckError(err, appCheckDebugActive);
    console.warn('[EDU SMART · App Check] Inisialisasi ditangguhkan:', message);
    syncTracker.setAppCheckConfigured(false, 'none', appCheckDebugActive);
    syncTracker.setAppCheckStatus({
      verified: false,
      lastCheckedAt: new Date().toISOString(),
      error: message,
    });
    return null;
  }
}

// CRITICAL: Initialize App Check BEFORE Firestore & Auth are created or used
initAppCheckBeforeFirestore(app);

// CRITICAL: Always bind the named Enterprise Firestore database from firebase-applet-config.json
const firestoreDbId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-edumerdekalmspla-d1a665c4-3745-4781-83f5-b14e6b479929';

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        experimentalAutoDetectLongPolling: true,
      },
      firestoreDbId
    );
  } catch {
    try {
      // Fallback jika IndexedDB persistence dibatasi oleh iframe/browser privat
      return initializeFirestore(
        app,
        {
          experimentalAutoDetectLongPolling: true,
        },
        firestoreDbId
      );
    } catch {
      // Fallback saat Vite HMR atau instance Firestore sudah terinisialisasi
      return getFirestore(app, firestoreDbId);
    }
  }
}

export const db: Firestore = createFirestoreInstance();
export const auth = getAuth(app);

export function isAppCheckActive(): boolean {
  return Boolean(appCheckInstance);
}

export interface AppCheckCheckResult {
  configured: boolean;
  provider: 'enterprise' | 'debug' | 'none';
  providerLabel: string;
  debugMode: boolean;
  autoRefreshEnabled: boolean;
  mode: 'development' | 'production';
  verified: boolean;
  tokenByteLength: number | null;
  tokenExpireAt: string | null;
  lastCheckedAt: string;
  projectId: string;
  appId: string;
  databaseId: string;
  hostname: string;
  error: string | null;
}

export interface FirebaseConnectionDiagnostics {
  appInitialized: boolean;
  firestoreInitialized: boolean;
  authInitialized: boolean;
  projectId: string;
  authDomain: string;
  appId: string;
  databaseId: string;
  mode: 'development' | 'production';
  siteKeyConfigured: boolean;
  appCheckInitialized: boolean;
  debugProviderActive: boolean;
  autoRefreshEnabled: boolean;
  providerLabel: string;
  hostname: string;
}

function getResolvedProviderType(): 'enterprise' | 'debug' | 'none' {
  if (!appCheckInstance) return 'none';
  return appCheckDebugActive ? 'debug' : 'enterprise';
}

function getResolvedProviderLabel(): string {
  if (!appCheckInstance) {
    return appCheckDebugActive
      ? 'Debug Provider (Development · Menunggu Inisialisasi)'
      : 'Belum Terkonfigurasi';
  }
  return appCheckDebugActive
    ? 'Debug Provider (Development)'
    : 'reCAPTCHA Enterprise';
}

export function getFirebaseConnectionDiagnostics(): FirebaseConnectionDiagnostics {
  return {
    appInitialized: Boolean(app),
    firestoreInitialized: Boolean(db),
    authInitialized: Boolean(auth),
    projectId: firebaseConfig.projectId,
    authDomain: firebaseConfig.authDomain,
    appId: firebaseConfig.appId,
    databaseId: firestoreDbId,
    mode: isDevRuntime ? 'development' : 'production',
    siteKeyConfigured: Boolean(configuredSiteKey),
    appCheckInitialized: Boolean(appCheckInstance),
    debugProviderActive: appCheckDebugActive,
    autoRefreshEnabled: Boolean(appCheckInstance),
    providerLabel: getResolvedProviderLabel(),
    hostname: typeof window !== 'undefined' ? window.location.hostname : '',
  };
}

export function getAppCheckDiagnostics(): AppCheckCheckResult {
  const snap = syncTracker.getSnapshot();
  const debugActive = snap.appCheckDebugMode || appCheckDebugActive;
  return {
    configured: Boolean(appCheckInstance),
    provider: getResolvedProviderType(),
    providerLabel: getResolvedProviderLabel(),
    debugMode: debugActive,
    autoRefreshEnabled: Boolean(appCheckInstance),
    mode: isDevRuntime ? 'development' : 'production',
    verified: snap.appCheckVerified,
    tokenByteLength: null,
    tokenExpireAt: snap.appCheckTokenExpireAt,
    lastCheckedAt: snap.appCheckLastCheckedAt || new Date().toISOString(),
    projectId: firebaseConfig.projectId,
    appId: firebaseConfig.appId,
    databaseId: firestoreDbId,
    hostname: typeof window !== 'undefined' ? window.location.hostname : '',
    error: snap.appCheckError,
  };
}

export async function checkAppCheckStatus(forceRefresh = false): Promise<AppCheckCheckResult> {
  const checkedAt = new Date().toISOString();
  if (!appCheckInstance) {
    const errMsg = isDevRuntime
      ? 'Debug Provider App Check belum aktif. Pastikan VITE_FIREBASE_APPCHECK_DEBUG_TOKEN tidak bernilai false.'
      : 'Site Key reCAPTCHA Enterprise belum dikonfigurasi (VITE_FIREBASE_APPCHECK_SITE_KEY kosong).';
    syncTracker.setAppCheckStatus({
      verified: false,
      lastCheckedAt: checkedAt,
      error: errMsg,
    });
    return {
      ...getAppCheckDiagnostics(),
      verified: false,
      tokenByteLength: null,
      lastCheckedAt: checkedAt,
      error: errMsg,
    };
  }

  try {
    const res = await getAppCheckToken(appCheckInstance, forceRefresh);
    const expireIso = res.token ? decodeAppCheckTokenExpiry(res.token) : null;
    const verified = Boolean(res.token && res.token.length > 0);
    // Hanya catat panjang byte token untuk audit diagnostik; jangan pernah simpan atau tampilkan token penuh
    const tokenByteLength = res.token ? res.token.length : null;
    syncTracker.setAppCheckStatus({
      verified,
      tokenExpireAt: expireIso,
      lastCheckedAt: checkedAt,
      error: verified
        ? null
        : appCheckDebugActive
        ? 'Token App Check kosong dari Debug Provider.'
        : 'Token App Check kosong dari penyedia reCAPTCHA Enterprise.',
    });
    return {
      ...getAppCheckDiagnostics(),
      verified,
      tokenByteLength,
      tokenExpireAt: expireIso,
      lastCheckedAt: checkedAt,
      error: verified
        ? null
        : appCheckDebugActive
        ? 'Token App Check kosong dari Debug Provider.'
        : 'Token App Check kosong dari penyedia reCAPTCHA Enterprise.',
    };
  } catch (err) {
    const msg = formatAppCheckError(err, appCheckDebugActive);
    syncTracker.setAppCheckStatus({
      verified: false,
      lastCheckedAt: checkedAt,
      error: msg,
    });
    return {
      ...getAppCheckDiagnostics(),
      verified: false,
      tokenByteLength: null,
      lastCheckedAt: checkedAt,
      error: msg,
    };
  }
}

if (typeof window !== 'undefined' && appCheckInstance) {
  void checkAppCheckStatus(false).catch(() => {
    // Error status already captured inside checkAppCheckStatus
  });
}

// Track snapshot sync completion and online/offline transitions cleanly
if (typeof window !== 'undefined') {
  onSnapshotsInSync(db, () => {
    if (navigator.onLine) {
      syncTracker.reportSyncSuccess();
    }
  });
  window.addEventListener('online', () => {
    syncTracker.setOnlineState(true);
    void reconnectFirestore();
  });
  window.addEventListener('offline', () => {
    syncTracker.setOnlineState(false);
  });
}

// =========================================================
// FIREBASE ANONYMOUS AUTH HELPER FOR LIMITED PUBLIC READS
// =========================================================
let anonSignInPromise: Promise<{ ok: boolean; user: User | null; blockedByConsole?: boolean }> | null =
  null;

export async function ensureAnonymousAuthSession(): Promise<{
  ok: boolean;
  user: User | null;
  blockedByConsole?: boolean;
}> {
  if (auth.currentUser) {
    syncTracker.setAuthFlags({
      isAnonymousSession: auth.currentUser.isAnonymous,
      anonymousAuthBlocked: false,
    });
    return { ok: true, user: auth.currentUser };
  }

  if (anonSignInPromise) {
    return anonSignInPromise;
  }

  anonSignInPromise = (async () => {
    try {
      const cred = await signInAnonymously(auth);
      syncTracker.setAuthFlags({
        isAnonymousSession: true,
        anonymousAuthBlocked: false,
      });
      return { ok: true, user: cred.user };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const blocked =
        code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation';
      syncTracker.setAuthFlags({
        isAnonymousSession: false,
        anonymousAuthBlocked: blocked,
      });
      return { ok: false, user: null, blockedByConsole: blocked };
    } finally {
      anonSignInPromise = null;
    }
  })();

  return anonSignInPromise;
}

export async function reconnectFirestore(): Promise<boolean> {
  try {
    await enableNetwork(db);
    if (!auth.currentUser) {
      await ensureAnonymousAuthSession();
    }
    if (auth.currentUser) {
      const ok = await testConnection();
      if (!ok) {
        return false;
      }
    }
    syncTracker.clearError();
    syncTracker.reportSyncSuccess();
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    syncTracker.reportSyncError(msg);
    return false;
  }
}

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
];

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const googleDriveProvider = new GoogleAuthProvider();
googleDriveProvider.setCustomParameters({ prompt: 'consent' });
GOOGLE_DRIVE_SCOPES.forEach((scope) => googleDriveProvider.addScope(scope));

export const googleSheetsProvider = new GoogleAuthProvider();
googleSheetsProvider.setCustomParameters({ prompt: 'consent' });
GOOGLE_DRIVE_SCOPES.forEach((scope) => googleSheetsProvider.addScope(scope));

// In-memory cache only (never persisted to localStorage or sessionStorage)
let cachedDriveAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedDriveAccessToken = null;
    syncTracker.setAuthFlags({ isAnonymousSession: false });
  } else {
    syncTracker.setAuthFlags({ isAnonymousSession: user.isAnonymous });
  }
});

export function getCachedDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function clearCachedDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

export async function connectGoogleDriveOAuth(): Promise<{
  accessToken: string;
  email: string | null;
  displayName: string | null;
}> {
  const result = await signInWithPopup(auth, googleDriveProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Gagal mendapatkan token akses Google Drive dari popup login.');
  }
  cachedDriveAccessToken = credential.accessToken;
  return {
    accessToken: credential.accessToken,
    email: result.user.email,
    displayName: result.user.displayName,
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  syncTracker.reportSyncError(errInfo.error);
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (!auth.currentUser) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    syncTracker.clearError();
    syncTracker.setOnlineState(true);
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const code = (error as { code?: string })?.code || '';
    if (
      code === 'unavailable' ||
      msg.includes('the client is offline') ||
      msg.includes('Could not reach Cloud Firestore backend')
    ) {
      syncTracker.setOnlineState(false);
    }
    return false;
  }
}

export async function provisionFirebaseUserWithPassword(
  email: string,
  password: string,
  displayName?: string
): Promise<{
  status: 'created' | 'already-exists' | 'provider-disabled' | 'error';
  message: string;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return {
      status: 'error',
      message: 'Alamat email sekolah yang valid wajib diisi untuk membuat password Firebase Auth.',
    };
  }
  if (!password || password.length < 8) {
    return {
      status: 'error',
      message: 'Password minimal harus terdiri dari 8 karakter.',
    };
  }

  let secondaryApp: FirebaseApp | null = null;
  try {
    secondaryApp = initializeApp(firebaseConfig, `staff-provision-${Date.now()}`);
    const secondaryAuth = getAuth(secondaryApp);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);
    if (displayName?.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
    }
    await sendEmailVerification(cred.user).catch(() => {});
    await signOut(secondaryAuth).catch(() => {});
    return {
      status: 'created',
      message: `Akun & password Firebase Auth untuk ${cleanEmail} berhasil dibuat. Email verifikasi telah dikirim.`,
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return {
        status: 'already-exists',
        message: `Email ${cleanEmail} sudah terdaftar di Firebase Auth. Gunakan tombol Reset Password pada kolom Password untuk mengirim tautan ubah password ke email tersebut.`,
      };
    }
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      return {
        status: 'provider-disabled',
        message:
          'Provider Email/Password belum diaktifkan di Firebase Console. Buka Firebase Console → Authentication → Sign-in method → aktifkan Email/Password.',
      };
    }
    if (code === 'auth/weak-password') {
      return {
        status: 'error',
        message: 'Password terlalu lemah. Gunakan kombinasi huruf dan angka minimal 8 karakter.',
      };
    }
    return {
      status: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Gagal membuat akun password di Firebase Authentication.',
    };
  } finally {
    if (secondaryApp) {
      await deleteApp(secondaryApp).catch(() => {});
    }
  }
}
