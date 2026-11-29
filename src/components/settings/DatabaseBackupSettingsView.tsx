import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Database,
  Download,
  Upload,
  Cloud,
  HardDrive,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Loader2,
  LogIn,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  History,
  X,
  Trash2,
  RefreshCw,
  ExternalLink,
  Plus,
} from 'lucide-react';
import {
  clearCachedDriveAccessToken,
  connectGoogleDriveOAuth,
  getCachedDriveAccessToken,
} from '../../firebase';
import { Student, Subject, TeacherAccount } from '../../types';
import {
  exportSchoolBackupSnapshot,
  restoreSchoolBackupSnapshot,
  SchoolCloudBackupPayload,
} from '../../services/firestoreGradingService';
import {
  deleteBackupFileFromDrive,
  downloadBackupJsonFromDrive,
  DriveBackupFile,
  listBackupJsonFromDrive,
  uploadBackupJsonToDrive,
} from '../../utils/googleDriveBackup';
import { sanitizeExternalUrl } from '../../utils/googleDrive';
import { sanitizeStudentsForStorage, sanitizeTeachersForStorage } from '../../utils/storage';
import { useFirestoreSync } from '../../context/FirestoreSyncContext';

const EXAM_META_STORAGE_KEY = 'edusmart_exam_participants_meta_v1';
const AUTO_ARCHIVE_STORAGE_KEY = 'edusmart_auto_archives_v1';
const MAX_AUTO_ARCHIVES = 25;
const MAX_RESTORE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface UnifiedDatabaseBackupPayload {
  format: 'EDUSMART-UNIFIED-V1' | string;
  exportedAt: string;
  schoolName: string;
  schoolId: string;
  local?: {
    subjects: Subject[];
    students: Student[];
    teachers: TeacherAccount[];
    examParticipantsMeta?: Record<string, unknown>;
  };
  cloud?: SchoolCloudBackupPayload | null;
}

interface AutoArchiveSnapshot {
  id: string;
  createdAt: string;
  trigger: 'Otomatis' | 'Manual';
  sizeBytes: number;
  summary: {
    teachers: number;
    subjects: number;
    tps: number;
    students: number;
    assessments: number;
    scores: number;
  };
  payload: UnifiedDatabaseBackupPayload;
}

interface PendingRestoreAction {
  sourceLabel: string;
  exportedAt: string;
  cloudPayload: SchoolCloudBackupPayload | null;
  localPayload: {
    subjects: Subject[];
    students: Student[];
    teachers: TeacherAccount[];
    examParticipantsMeta?: Record<string, unknown>;
  } | null;
}

interface DatabaseBackupSettingsViewProps {
  subjects: Subject[];
  students: Student[];
  teachers: TeacherAccount[];
  isMuted: boolean;
  onToggleMute: () => void;
  onRestoreLocalData: (data: {
    subjects: Subject[];
    students: Student[];
    teachers: TeacherAccount[];
  }) => void;
  onFactoryReset: () => void;
  onClose?: () => void;
}

type BackupTab = 'download_json' | 'auto_archive' | 'storage_cache' | 'google_drive';

function sanitizeExamMeta(rawObj: unknown): Record<string, Record<string, unknown>> {
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return {};
  const cleaned: Record<string, Record<string, unknown>> = {};
  Object.entries(rawObj as Record<string, unknown>).forEach(([key, val]) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const clone = { ...(val as Record<string, unknown>) };
      delete clone.pin;
      delete clone.__proto__;
      cleaned[key] = clone;
    }
  });
  return cleaned;
}

function readExamMeta(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(EXAM_META_STORAGE_KEY);
    return raw ? sanitizeExamMeta(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

function readAutoArchives(): AutoArchiveSnapshot[] {
  try {
    const raw = localStorage.getItem(AUTO_ARCHIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAutoArchives(items: AutoArchiveSnapshot[]): void {
  try {
    localStorage.setItem(
      AUTO_ARCHIVE_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_AUTO_ARCHIVES))
    );
  } catch {
    // Trim older snapshots if quota is tight
    try {
      localStorage.setItem(AUTO_ARCHIVE_STORAGE_KEY, JSON.stringify(items.slice(0, 5)));
    } catch {
      // ignore if browser storage is full
    }
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DatabaseBackupSettingsView: React.FC<DatabaseBackupSettingsViewProps> = ({
  subjects,
  students,
  teachers,
  isMuted,
  onToggleMute,
  onRestoreLocalData,
  onFactoryReset,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<BackupTab>('download_json');

  // Shared Firebase & Firestore live state from centralized sync provider
  const {
    authReady,
    firebaseUser,
    isVerifiedStaff,
    isBootAdmin,
    userAccount,
    school,
    classes: cloudClasses,
    students: cloudStudents,
    subjects: cloudSubjects,
    teachers: cloudTeachers,
    assessments: cloudAssessments,
    scores: cloudScores,
    reportCards: cloudReportCards,
    signInWithGoogle,
  } = useFirestoreSync();

  const isActualAdmin = Boolean(
    firebaseUser && !firebaseUser.isAnonymous && (isBootAdmin || userAccount?.role === 'admin')
  );

  const [loadingCloud, setLoadingCloud] = useState(false);

  // Auto Archives
  const [archives, setArchives] = useState<AutoArchiveSnapshot[]>(() => readAutoArchives());

  // Storage & Cache metrics
  const [storageEstimate, setStorageEstimate] = useState<{
    usage?: number;
    quota?: number;
  } | null>(null);

  // Google Drive OAuth state (token kept strictly in memory)
  const [driveToken, setDriveToken] = useState<string | null>(() =>
    getCachedDriveAccessToken()
  );
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [confirmUploadToDrive, setConfirmUploadToDrive] = useState(false);
  const [deleteDriveTarget, setDeleteDriveTarget] = useState<DriveBackupFile | null>(null);

  // Confirmation Modals
  const [pendingRestore, setPendingRestore] = useState<PendingRestoreAction | null>(null);
  const [deleteArchiveTarget, setDeleteArchiveTarget] = useState<AutoArchiveSnapshot | null>(
    null
  );
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showClearCacheConfirm, setShowClearCacheConfirm] = useState(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  const schoolId = school?.id || 'smpn-1-merdeka';
  const schoolName = school?.name || 'SMP Negeri 1 Merdeka Belajar';

  // Clear cached Google Drive OAuth token on sign-out
  useEffect(() => {
    if (!isVerifiedStaff) {
      setDriveToken(null);
      clearCachedDriveAccessToken();
      setDriveFiles([]);
    }
  }, [isVerifiedStaff]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Storage quota estimation
  useEffect(() => {
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => setStorageEstimate({ usage: est.usage, quota: est.quota }))
        .catch(() => {});
    }
  }, [archives.length, subjects, students, teachers]);

  // Live merged database statistics (exact live counts, zero mock numbers)
  const dbCounts = useMemo(() => {
    const totalTeachers = Math.max(teachers.length, cloudTeachers.length);
    const totalSubjects = Math.max(subjects.length, cloudSubjects.length);
    const totalTps = subjects.reduce((acc, s) => acc + s.tpList.length, 0);
    const totalStudents = Math.max(students.length, cloudStudents.length);
    const totalAssessments = cloudAssessments.length;
    const totalScoresAndReports = cloudScores.length + cloudReportCards.length;
    const examParticipantsCount = Object.keys(readExamMeta()).length || totalStudents;
    const totalClasses =
      cloudClasses.length ||
      new Set(students.map((s) => s.classGroup).filter(Boolean)).size;

    return {
      totalTeachers,
      totalSubjects,
      totalTps,
      totalStudents,
      totalAssessments,
      totalScoresAndReports,
      examParticipantsCount,
      totalClasses,
    };
  }, [
    teachers.length,
    cloudTeachers.length,
    subjects,
    cloudSubjects.length,
    students,
    cloudStudents.length,
    cloudAssessments.length,
    cloudScores.length,
    cloudReportCards.length,
    cloudClasses.length,
  ]);

  const buildUnifiedPayload = useCallback(async (): Promise<UnifiedDatabaseBackupPayload> => {
    let cloudSnapshot: SchoolCloudBackupPayload | null = null;
    if (isActualAdmin && firebaseUser) {
      cloudSnapshot = await exportSchoolBackupSnapshot(
        schoolId,
        firebaseUser.uid,
        isBootAdmin,
        firebaseUser.email || ''
      );
    }

    return {
      format: 'EDUSMART-UNIFIED-V1',
      exportedAt: new Date().toISOString(),
      schoolName,
      schoolId,
      local: {
        subjects,
        students: sanitizeStudentsForStorage(students),
        teachers: sanitizeTeachersForStorage(teachers),
        examParticipantsMeta: readExamMeta(),
      },
      cloud: cloudSnapshot,
    };
  }, [isActualAdmin, firebaseUser, isBootAdmin, schoolId, schoolName, subjects, students, teachers]);

  const createAutoArchive = useCallback(
    async (trigger: 'Otomatis' | 'Manual') => {
      if (!isActualAdmin) return;
      const payload: UnifiedDatabaseBackupPayload = {
        format: 'EDUSMART-UNIFIED-V1',
        exportedAt: new Date().toISOString(),
        schoolName,
        schoolId,
        local: {
          subjects,
          students: sanitizeStudentsForStorage(students),
          teachers: sanitizeTeachersForStorage(teachers),
          examParticipantsMeta: readExamMeta(),
        },
        cloud: null,
      };
      const serialized = JSON.stringify(payload);
      const snap: AutoArchiveSnapshot = {
        id: `arc-${Date.now()}`,
        createdAt: payload.exportedAt,
        trigger,
        sizeBytes: new Blob([serialized]).size,
        summary: {
          teachers: dbCounts.totalTeachers,
          subjects: dbCounts.totalSubjects,
          tps: dbCounts.totalTps,
          students: dbCounts.totalStudents,
          assessments: dbCounts.totalAssessments,
          scores: dbCounts.totalScoresAndReports,
        },
        payload,
      };

      setArchives((prev) => {
        const next = [snap, ...prev].slice(0, MAX_AUTO_ARCHIVES);
        writeAutoArchives(next);
        return next;
      });

      if (trigger === 'Manual') {
        notify('success', 'Snapshot cadangan lokal baru berhasil dibuat & disimpan.');
      }
    },
    [isActualAdmin, schoolName, schoolId, subjects, students, teachers, dbCounts, notify]
  );

  // Automatic background auto-save snapshot when data changes (throttled to min 5 minutes, Admin only)
  useEffect(() => {
    if (!isActualAdmin) return;
    const latest = archives[0];
    const now = Date.now();
    const lastMs = latest ? new Date(latest.createdAt).getTime() : 0;
    if (!latest || now - lastMs > 5 * 60 * 1000) {
      void createAutoArchive('Otomatis');
    }
  }, [isActualAdmin, subjects, students, teachers, archives, createAutoArchive]);

  // Trigger download of full unified database JSON
  const handleDownloadFullJson = async () => {
    setLoadingCloud(true);
    try {
      const payload = await buildUnifiedPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Cadangan_Database_EDUSMART_${schoolId}_${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);

      const cloudCount = payload.cloud
        ? (payload.cloud.school ? 1 : 0) +
          Object.values(payload.cloud.collections).reduce((s, arr) => s + arr.length, 0)
        : 0;
      notify(
        'success',
        `Seluruh database berhasil diunduh (.json)${
          cloudCount > 0 ? ` — ${cloudCount} dokumen Cloud + data LMS lokal.` : '.'
        }`
      );
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoadingCloud(false);
    }
  };

  // Parse any supported JSON format (Unified V1, Cloud-only, or Local-only LMS)
  const parseBackupToPendingRestore = (
    rawObj: unknown,
    sourceLabel: string
  ): PendingRestoreAction | null => {
    if (!rawObj || typeof rawObj !== 'object') return null;
    const obj = rawObj as Record<string, unknown>;

    // Unified V1
    if (obj.format === 'EDUSMART-UNIFIED-V1') {
      const unified = obj as unknown as UnifiedDatabaseBackupPayload;
      return {
        sourceLabel,
        exportedAt: unified.exportedAt || new Date().toISOString(),
        cloudPayload: unified.cloud || null,
        localPayload:
          unified.local &&
          Array.isArray(unified.local.subjects) &&
          Array.isArray(unified.local.students) &&
          Array.isArray(unified.local.teachers)
            ? unified.local
            : null,
      };
    }

    // Cloud-only snapshot
    if (obj.collections && typeof obj.collections === 'object') {
      const cloudOnly = obj as unknown as SchoolCloudBackupPayload;
      return {
        sourceLabel,
        exportedAt: cloudOnly.exportedAt || new Date().toISOString(),
        cloudPayload: cloudOnly,
        localPayload: null,
      };
    }

    // Local-only LMS snapshot
    if (
      Array.isArray(obj.subjects) &&
      Array.isArray(obj.students) &&
      Array.isArray(obj.teachers)
    ) {
      return {
        sourceLabel,
        exportedAt: String(obj.exportedAt || new Date().toISOString()),
        cloudPayload: null,
        localPayload: {
          subjects: obj.subjects as Subject[],
          students: obj.students as Student[],
          teachers: obj.teachers as TeacherAccount[],
        },
      };
    }

    return null;
  };

  const handlePickJsonBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_RESTORE_FILE_BYTES) {
      notify('error', 'Ukuran berkas cadangan JSON melebihi batas aman 10 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result), (key, value) =>
          key === '__proto__' || key === 'constructor' || key === 'prototype' ? undefined : value
        );
        const action = parseBackupToPendingRestore(parsed, `Berkas "${file.name}"`);
        if (!action) {
          notify('error', 'Format berkas JSON bukan cadangan EDU SMART / EduMerdeka yang valid.');
          return;
        }
        setPendingRestore(action);
      } catch {
        notify('error', 'Gagal membaca isi berkas JSON cadangan.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || !isActualAdmin) return;
    setLoadingCloud(true);
    try {
      const notes: string[] = [];

      if (pendingRestore.localPayload) {
        onRestoreLocalData({
          subjects: pendingRestore.localPayload.subjects,
          students: sanitizeStudentsForStorage(pendingRestore.localPayload.students),
          teachers: sanitizeTeachersForStorage(pendingRestore.localPayload.teachers),
        });
        if (pendingRestore.localPayload.examParticipantsMeta) {
          localStorage.setItem(
            EXAM_META_STORAGE_KEY,
            JSON.stringify(sanitizeExamMeta(pendingRestore.localPayload.examParticipantsMeta))
          );
        }
        notes.push(
          `${pendingRestore.localPayload.subjects.length} mapel & ${pendingRestore.localPayload.students.length} siswa lokal`
        );
      }

      if (pendingRestore.cloudPayload) {
        if (!isActualAdmin || !firebaseUser) {
          throw new Error(
            'Berkas berisi data Cloud Firestore. Masuk dengan akun Administrator terlebih dahulu untuk memulihkan database Cloud.'
          );
        }
        const res = await restoreSchoolBackupSnapshot(
          schoolId,
          firebaseUser.uid,
          pendingRestore.cloudPayload
        );
        notes.push(`${res.restoredCount} dokumen Cloud Firestore`);
      }

      setPendingRestore(null);
      notify('success', `Pemulihan berhasil: ${notes.join(' + ')}.`);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoadingCloud(false);
    }
  };

  // Google Auth (Firestore)
  const handleConnectGoogleFirestore = async () => {
    setLoadingCloud(true);
    try {
      await signInWithGoogle();
      notify('success', 'Terhubung ke akun Google Cloud Firestore.');
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoadingCloud(false);
    }
  };

  // Google Drive OAuth + Actions
  const refreshDriveFiles = useCallback(
    async (tokenOverride?: string) => {
      const tok = tokenOverride || driveToken;
      if (!tok) return;
      setDriveLoading(true);
      try {
        const list = await listBackupJsonFromDrive(tok);
        setDriveFiles(list);
      } catch (err) {
        const msg = (err as Error).message;
        if (msg.includes('(401)')) {
          setDriveToken(null);
          clearCachedDriveAccessToken();
          notify('error', 'Sesi Google Drive berakhir. Silakan hubungkan kembali.');
        } else {
          notify('error', msg);
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [driveToken, notify]
  );

  const handleConnectGoogleDrive = async () => {
    setDriveLoading(true);
    try {
      const res = await connectGoogleDriveOAuth();
      setDriveToken(res.accessToken);
      notify('success', 'Google Drive berhasil terhubung. Memuat daftar cadangan...');
      await refreshDriveFiles(res.accessToken);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setDriveLoading(false);
    }
  };

  const handleConfirmUploadToDrive = async () => {
    if (!driveToken) return;
    setDriveLoading(true);
    try {
      const payload = await buildUnifiedPayload();
      const fileName = `Cadangan_Database_EDUSMART_${schoolId}_${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')
        .slice(0, 19)}.json`;
      await uploadBackupJsonToDrive(driveToken, fileName, payload);
      setConfirmUploadToDrive(false);
      notify('success', `Cadangan berhasil diunggah ke Google Drive: ${fileName}`);
      await refreshDriveFiles(driveToken);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setDriveLoading(false);
    }
  };

  const handleDownloadAndQueueRestoreFromDrive = async (file: DriveBackupFile) => {
    if (!driveToken) return;
    setDriveLoading(true);
    try {
      const rawJson = await downloadBackupJsonFromDrive(driveToken, file.id);
      const action = parseBackupToPendingRestore(
        rawJson,
        `Google Drive ("${file.name}")`
      );
      if (!action) {
        notify('error', 'Berkas di Google Drive bukan format cadangan EDU SMART yang valid.');
        return;
      }
      setPendingRestore(action);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setDriveLoading(false);
    }
  };

  const handleConfirmDeleteDriveFile = async () => {
    if (!driveToken || !deleteDriveTarget) return;
    setDriveLoading(true);
    try {
      await deleteBackupFileFromDrive(driveToken, deleteDriveTarget.id);
      const deletedName = deleteDriveTarget.name;
      setDeleteDriveTarget(null);
      notify('success', `File "${deletedName}" dihapus dari Google Drive.`);
      await refreshDriveFiles(driveToken);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setDriveLoading(false);
    }
  };

  // LocalStorage Cache Breakdown
  const localStorageBreakdown = useMemo(() => {
    const keys = [
      { key: 'edumerdeka_subjects_v1', label: 'Materi 11 Mata Pelajaran & TP' },
      { key: 'edumerdeka_students_v1', label: 'Data Siswa & Progres LMS' },
      { key: 'edumerdeka_teachers_v1', label: 'Direktori Guru & Admin Lokal' },
      { key: EXAM_META_STORAGE_KEY, label: 'Data Ruang, Sesi & PIN Peserta Ujian' },
      { key: AUTO_ARCHIVE_STORAGE_KEY, label: 'Arsip Snapshot Otomatis Lokal' },
    ];
    return keys.map((k) => {
      const val = localStorage.getItem(k.key) || '';
      const bytes = new Blob([val]).size;
      return { ...k, bytes };
    });
  }, [archives.length, subjects, students, teachers]);

  const totalLocalStorageBytes = localStorageBreakdown.reduce((s, x) => s + x.bytes, 0);

  if (authReady && !isActualAdmin) {
    return (
      <div className="bg-[#0B1221] text-slate-100 rounded-3xl border border-slate-700/70 shadow-2xl p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-white">Akses Khusus Administrator</h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
          Menu Pengaturan, Cadangan JSON, Google Drive Backup, dan Pemulihan Database hanya dapat diakses oleh Administrator.
        </p>
        {(!firebaseUser || firebaseUser.isAnonymous) && (
          <button
            type="button"
            disabled={loadingCloud}
            onClick={() => void handleConnectGoogleFirestore()}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-2"
          >
            {loadingCloud ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogIn className="w-4 h-4" />
            )}
            <span>Masuk Google Admin</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#0B1221] text-slate-100 rounded-3xl border border-slate-700/70 shadow-2xl overflow-hidden">
      {/* Top Modal-Style Header matching screenshot */}
      <div className="px-5 sm:px-7 py-5 border-b border-slate-800/90 flex items-center justify-between gap-4 bg-[#0D1629]">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                Pengaturan &amp; Cadangan Database
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-[11px] font-bold whitespace-nowrap">
                <CheckCircle2 className="w-3 h-3" />
                <span>Auto-Save Aktif</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {schoolName} · Penyimpanan Mandiri &amp; Pencegahan Ekstra
            </p>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            aria-label="Tutup Pengaturan Database"
            title="Tutup"
            className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Main Content Shell */}
      <div className="p-5 sm:p-7 space-y-6">
        {/* 4-Tab Bar */}
        <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-1.5 grid grid-cols-2 lg:grid-cols-4 gap-1.5">
          <button
            onClick={() => setActiveTab('download_json')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'download_json'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Unduh JSON</span>
          </button>

          <button
            onClick={() => setActiveTab('auto_archive')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap tabular-nums ${
              activeTab === 'auto_archive'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <History className="w-4 h-4 shrink-0" />
            <span>Arsip Otomatis ({archives.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('storage_cache')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'storage_cache'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <HardDrive className="w-4 h-4 shrink-0" />
            <span>Kapasitas &amp; Cache</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('google_drive');
              if (driveToken && driveFiles.length === 0) {
                void refreshDriveFiles(driveToken);
              }
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'google_drive'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Cloud className="w-4 h-4 shrink-0" />
            <span>Google Drive</span>
          </button>
        </div>

        {/* TAB 1: UNDUH JSON */}
        {activeTab === 'download_json' && (
          <div className="space-y-5">
            {/* Callout Card */}
            <div className="bg-[#0F1B33]/85 border border-blue-500/30 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <h2 className="text-sm sm:text-base font-extrabold text-white">
                    Tindakan Pencegahan Ekstra: Unduh Database Mandiri (JSON)
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold whitespace-nowrap">
                  100% Offline &amp; Aman
                </span>
              </div>

              <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                Selain sistem pengarsipan otomatis yang terus berjalan di latar belakang dan
                sinkronisasi Cloud Firestore, Anda dapat mengunduh salinan lengkap seluruh
                database sekolah ke penyimpanan lokal komputer atau ponsel Anda sebagai tindakan
                pencegahan ekstra jika terjadi kehilangan perangkat atau penghapusan cache browser.
              </p>

              {/* Contents Summary Box */}
              <div className="bg-[#080F1D]/90 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                  <Database className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Isi Database yang Disimpan dalam Berkas JSON:</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs font-semibold tabular-nums">
                  <div className="px-3.5 py-2 rounded-xl bg-[#0E1729] border border-slate-800 flex items-center gap-2.5 text-slate-200">
                    <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                    <span>{dbCounts.totalTeachers} Dewan Guru &amp; Admin</span>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0E1729] border border-slate-800 flex items-center gap-2.5 text-slate-200">
                    <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
                    <span>
                      {dbCounts.totalSubjects} Mapel &amp; {dbCounts.totalTps} Tujuan TP
                    </span>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0E1729] border border-slate-800 flex items-center gap-2.5 text-slate-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    <span>{dbCounts.totalStudents} Peserta Didik</span>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0E1729] border border-slate-800 flex items-center gap-2.5 text-slate-200">
                    <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                    <span>{dbCounts.totalAssessments} Instrumen Penilaian</span>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0E1729] border border-slate-800 flex items-center gap-2.5 text-slate-200">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                    <span>{dbCounts.totalScoresAndReports} Lembar Nilai &amp; Rapor</span>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0E1729] border border-slate-800 flex items-center gap-2.5 text-slate-200">
                    <span className="w-2 h-2 rounded-full bg-violet-400 shrink-0" />
                    <span>
                      {dbCounts.totalClasses} Rombel · {dbCounts.examParticipantsCount} Ujian
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom 2 Action Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              {/* Left: Unduh Seluruh Database (JSON) */}
              <div className="bg-[#0F172A]/90 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/15 border border-blue-500/35 text-blue-400 flex items-center justify-center">
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      Unduh Seluruh Database (JSON)
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Unduh berkas <span className="text-blue-400 font-bold">.json</span>{' '}
                      langsung ke folder Downloads perangkat Anda secara instan.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="px-3.5 py-2.5 rounded-xl bg-[#09101E] border border-slate-800 text-[11px] text-slate-400">
                    Format terstandarisasi EDU SMART · Dapat dibuka di teks editor &amp; dipulihkan
                    kapan saja.
                  </div>

                  <button
                    onClick={handleDownloadFullJson}
                    disabled={loadingCloud}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-60"
                  >
                    {loadingCloud ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>Unduh Seluruh Database (.json)</span>
                  </button>
                </div>
              </div>

              {/* Right: Pulihkan Database dari Berkas */}
              <div className="bg-[#0F172A]/90 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      Pulihkan Database dari Berkas
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Unggah berkas <span className="text-emerald-400 font-bold">.json</span>{' '}
                      cadangan untuk mengembalikan seluruh isi aplikasi.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/25 text-[11px] text-emerald-300">
                    Otomatis menggabungkan &amp; memperbarui seluruh data sekolah &amp; LMS.
                  </div>

                  <label className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all">
                    <Upload className="w-4 h-4" />
                    <span>Pilih Berkas JSON &amp; Pulihkan</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handlePickJsonBackupFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ARSIP OTOMATIS */}
        {activeTab === 'auto_archive' && (
          <div className="space-y-4">
            <div className="bg-[#0F172A]/90 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  Riwayat Snapshot Arsip Otomatis ({archives.length})
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Snapshot lokal dicatat secara berkala di browser sebagai titik pemulihan cepat
                  tanpa koneksi internet.
                </p>
              </div>
              <button
                onClick={() => void createAutoArchive('Manual')}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white text-xs font-bold flex items-center gap-2 shrink-0 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Snapshot Sekarang</span>
              </button>
            </div>

            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {archives.map((arc) => (
                <div
                  key={arc.id}
                  className="bg-[#0F172A]/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-white tabular-nums">
                        {new Date(arc.createdAt).toLocaleString('id-ID', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          arc.trigger === 'Manual'
                            ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {arc.trigger}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {formatBytes(arc.sizeBytes)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {arc.summary.subjects} Mapel ({arc.summary.tps} TP) · {arc.summary.students}{' '}
                      Siswa · {arc.summary.teachers} Guru
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        const blob = new Blob([JSON.stringify(arc.payload, null, 2)], {
                          type: 'application/json',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `Snapshot_EDUSMART_${arc.createdAt.slice(0, 10)}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh</span>
                    </button>
                    <button
                      onClick={() =>
                        setPendingRestore({
                          sourceLabel: `Snapshot Arsip (${new Date(
                            arc.createdAt
                          ).toLocaleString('id-ID')})`,
                          exportedAt: arc.createdAt,
                          cloudPayload: arc.payload.cloud || null,
                          localPayload: arc.payload.local || null,
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-bold"
                    >
                      Pulihkan
                    </button>
                    <button
                      onClick={() => setDeleteArchiveTarget(arc)}
                      aria-label="Hapus Snapshot"
                      className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: KAPASITAS & CACHE */}
        {activeTab === 'storage_cache' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Browser Storage & Cloud Connection */}
            <div className="bg-[#0F172A]/90 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-white">
                  Kapasitas Penyimpanan &amp; Sinkronisasi Cloud
                </h2>
                <span className="text-xs font-mono text-blue-300 tabular-nums">
                  {formatBytes(totalLocalStorageBytes)} terpakai lokal
                </span>
              </div>

              {storageEstimate?.quota && (
                <div className="p-3.5 rounded-xl bg-[#080F1D] border border-slate-800 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Kuota Penyimpanan Origin Browser:</span>
                    <span className="font-mono font-bold text-slate-200 tabular-nums">
                      {formatBytes(storageEstimate.usage || 0)} /{' '}
                      {formatBytes(storageEstimate.quota)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-emerald-400"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            2,
                            ((storageEstimate.usage || 0) / storageEstimate.quota) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {localStorageBreakdown.map((item) => (
                  <div
                    key={item.key}
                    className="px-3.5 py-2.5 rounded-xl bg-[#080F1D]/80 border border-slate-800 flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-300">{item.label}</span>
                    <span className="font-mono font-bold text-slate-200 tabular-nums">
                      {formatBytes(item.bytes)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Firestore Account Box */}
              <div className="p-4 rounded-xl bg-[#080F1D] border border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">
                    Cloud Firestore ({schoolId})
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {isVerifiedStaff && firebaseUser
                      ? `Terhubung sebagai ${firebaseUser.email}`
                      : 'Belum masuk akun Google Cloud'}
                  </div>
                </div>
                {!isVerifiedStaff || !firebaseUser ? (
                  <button
                    onClick={handleConnectGoogleFirestore}
                    disabled={loadingCloud}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Masuk Google</span>
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold shrink-0">
                    Online
                  </span>
                )}
              </div>
            </div>

            {/* Audio Preferences, Cache Cleaning & Factory Reset */}
            <div className="bg-[#0F172A]/90 border border-slate-800 rounded-2xl p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <h2 className="text-sm font-extrabold text-white">
                  Preferensi Sistem &amp; Pembersihan Cache
                </h2>

                <div className="p-4 rounded-xl bg-[#080F1D] border border-slate-800 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-white">
                      Efek Suara Interaktif &amp; Kuis
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Suara saat menjawab kuis, membalik flashcard, dan XP naik
                    </p>
                  </div>
                  <button
                    onClick={onToggleMute}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 ${
                      isMuted
                        ? 'bg-slate-800 text-slate-300 border border-slate-700'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    <span>{isMuted ? 'Suara Mati' : 'Suara Aktif'}</span>
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#080F1D] border border-slate-800 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-white">
                      Bersihkan Cache Arsip Otomatis Lama
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Menghapus arsip lama dan hanya menyisakan snapshot terbaru ({archives.length}{' '}
                      arsip saat ini)
                    </p>
                  </div>
                  <button
                    onClick={() => setShowClearCacheConfirm(true)}
                    disabled={archives.length <= 1}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold shrink-0 disabled:opacity-40"
                  >
                    Bersihkan
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800">
                <button
                  onClick={() => setShowResetConfirm(true)}
                  className="w-full py-3 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Kembalikan Data LMS Lokal ke Setelan Awal</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: GOOGLE DRIVE */}
        {activeTab === 'google_drive' && (
          <div className="bg-[#0F172A]/90 border border-slate-800 rounded-2xl p-6 space-y-5">
            {!driveToken ? (
              <div className="py-8 text-center max-w-md mx-auto space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-600/15 border border-blue-500/35 text-blue-400 flex items-center justify-center mx-auto">
                  <Cloud className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-extrabold text-white">
                    Simpan &amp; Pulihkan Cadangan ke Google Drive
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Masuk dengan akun Google Anda untuk mengunggah salinan database sekolah (.json)
                    langsung ke Google Drive pribadi/sekolah dan memulihkannya kapan saja.
                  </p>
                </div>

                {/* Official Google Sign-In Styled Button */}
                <button
                  onClick={handleConnectGoogleDrive}
                  disabled={driveLoading}
                  className="inline-flex items-center gap-3 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold shadow-lg transition-colors disabled:opacity-60"
                >
                  {driveLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  )}
                  <span>Sign in with Google untuk Google Drive</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-extrabold text-white">
                        Arsip Cadangan di Google Drive
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                        Terhubung
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {isVerifiedStaff && firebaseUser?.email
                        ? firebaseUser.email
                        : 'Akun Google Terverifikasi'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => void refreshDriveFiles()}
                      disabled={driveLoading}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${driveLoading ? 'animate-spin' : ''}`}
                      />
                      <span>Muat Ulang</span>
                    </button>
                    <button
                      onClick={() => setConfirmUploadToDrive(true)}
                      disabled={driveLoading}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white text-xs font-bold flex items-center gap-2"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Unggah Cadangan ke Google Drive</span>
                    </button>
                  </div>
                </div>

                {driveFiles.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                    <Cloud className="w-8 h-8 text-slate-600 mx-auto" />
                    <p>Belum ada berkas cadangan EDU SMART (.json) di Google Drive Anda.</p>
                    <p>Klik &ldquo;Unggah Cadangan ke Google Drive&rdquo; untuk membuat salinan pertama.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                    {driveFiles.map((file) => (
                      <div
                        key={file.id}
                        className="p-3.5 rounded-xl bg-[#080F1D] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{file.name}</div>
                          <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                            {file.modifiedTime
                              ? new Date(file.modifiedTime).toLocaleString('id-ID')
                              : '-'}{' '}
                            · {formatBytes(Number(file.size || 0))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {sanitizeExternalUrl(file.webViewLink || '') && (
                            <a
                              href={sanitizeExternalUrl(file.webViewLink || '')}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Buka</span>
                            </a>
                          )}
                          <button
                            onClick={() => void handleDownloadAndQueueRestoreFromDrive(file)}
                            disabled={driveLoading}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-bold"
                          >
                            Pulihkan
                          </button>
                          <button
                            onClick={() => setDeleteDriveTarget(file)}
                            aria-label="Hapus dari Drive"
                            className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/15"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Footer Bar matching screenshot */}
      <div className="px-5 sm:px-7 py-4 border-t border-slate-800/90 bg-[#0D1629] flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            Sistem EDU SMART · {schoolName} (Penyimpanan Otomatis &amp; Cadangan Ekstra)
          </span>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-colors"
          >
            Tutup
          </button>
        )}
      </div>

      {/* Confirmation Modal: Unified / Local / Cloud / Drive Restore */}
      {pendingRestore && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-slate-700 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />
              <h3 className="text-base font-extrabold text-white">
                Konfirmasi Pemulihan Database
              </h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Data dari <strong>{pendingRestore.sourceLabel}</strong> (dibuat{' '}
              <strong>
                {new Date(pendingRestore.exportedAt).toLocaleString('id-ID')}
              </strong>
              ) akan memulihkan{' '}
              {pendingRestore.localPayload
                ? `${pendingRestore.localPayload.subjects.length} mapel, ${pendingRestore.localPayload.students.length} siswa lokal`
                : ''}
              {pendingRestore.localPayload && pendingRestore.cloudPayload ? ' dan ' : ''}
              {pendingRestore.cloudPayload
                ? `${
                    pendingRestore.cloudPayload.collections.students?.length || 0
                  } siswa & ${
                    pendingRestore.cloudPayload.collections.scores?.length || 0
                  } lembar nilai Cloud Firestore`
                : ''}
              . Lanjutkan?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setPendingRestore(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Batal
              </button>
              <button
                onClick={() => void handleConfirmRestore()}
                disabled={loadingCloud}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                {loadingCloud && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Pulihkan Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Upload Backup to Google Drive */}
      {confirmUploadToDrive && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-slate-700 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-extrabold text-white">
              Unggah Cadangan Database ke Google Drive?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Aplikasi akan membuat 1 berkas cadangan JSON baru di Google Drive Anda yang
              berisi data sekolah <strong>{schoolName}</strong> (Cloud Firestore &amp; LMS
              lokal).
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmUploadToDrive(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Batal
              </button>
              <button
                onClick={() => void handleConfirmUploadToDrive()}
                disabled={driveLoading}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                {driveLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Unggah Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Backup File from Google Drive */}
      {deleteDriveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-rose-500/40 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-extrabold text-white">
              Hapus Cadangan dari Google Drive?
            </h3>
            <p className="text-xs text-slate-300">
              Berkas <strong>{deleteDriveTarget.name}</strong> akan dihapus permanen dari
              Google Drive Anda. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteDriveTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Batal
              </button>
              <button
                onClick={() => void handleConfirmDeleteDriveFile()}
                disabled={driveLoading}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                {driveLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Hapus File</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Single Local Auto Archive */}
      {deleteArchiveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-rose-500/40 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-extrabold text-white">Hapus Snapshot Arsip?</h3>
            <p className="text-xs text-slate-300">
              Snapshot tertanggal{' '}
              <strong>
                {new Date(deleteArchiveTarget.createdAt).toLocaleString('id-ID')}
              </strong>{' '}
              akan dihapus dari daftar arsip otomatis lokal.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteArchiveTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  const id = deleteArchiveTarget.id;
                  setArchives((prev) => {
                    const next = prev.filter((x) => x.id !== id);
                    writeAutoArchives(next);
                    return next;
                  });
                  setDeleteArchiveTarget(null);
                  notify('success', 'Snapshot arsip dihapus.');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Clear Old Auto-Archive Cache */}
      {showClearCacheConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-amber-500/40 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-extrabold text-white">
              Bersihkan Cache Arsip Otomatis?
            </h3>
            <p className="text-xs text-slate-300">
              {Math.max(0, archives.length - 1)} snapshot arsip lama akan dihapus untuk
              mengosongkan ruang browser. Snapshot terbaru tetap disimpan.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowClearCacheConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  setArchives((prev) => {
                    const next = prev.slice(0, 1);
                    writeAutoArchives(next);
                    return next;
                  });
                  setShowClearCacheConfirm(false);
                  notify('success', 'Cache arsip lama berhasil dibersihkan.');
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Bersihkan Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Factory Reset */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-rose-500/40 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-extrabold text-white">Reset Data Lokal LMS?</h3>
            <p className="text-xs text-slate-300">
              Data lokal browser (11 mapel, TP, siswa, guru contoh) akan dikembalikan ke setelan
              awal. Data di Cloud Firestore tetap aman.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  onFactoryReset();
                  setShowResetConfirm(false);
                  notify('success', 'Data lokal dikembalikan ke setelan awal.');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Ya, Reset Data Lokal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-3 text-xs font-bold ${
            toast.type === 'success'
              ? 'bg-[#0F172A] text-white border-emerald-400'
              : 'bg-rose-800 text-white border-rose-400'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-200 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};
