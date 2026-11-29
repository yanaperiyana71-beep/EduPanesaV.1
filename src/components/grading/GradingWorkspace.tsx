import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  GraduationCap,
  LayoutGrid,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  GradingRole,
  GradingSubSection,
} from '../../types/grading';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  buildGradeSettingId,
} from '../../services/firestoreGradingService';
import { useFirestoreSync } from '../../context/FirestoreSyncContext';
import { SyncStatusBadge } from '../SyncStatusBadge';
import { AppCheckStatusModal } from '../AppCheckStatusModal';
import { MasterDataManager } from './MasterDataManager';
import { AssessmentScoreGrid } from './AssessmentScoreGrid';
import { SummativeScoreGrid } from './SummativeScoreGrid';
import { RecapAndWeightsView } from './RecapAndWeightsView';
import { PrintAndExportView } from './PrintAndExportView';
import { SecurityAuditView } from '../settings/SecurityAuditView';
import { StaffAuthModal } from './StaffAuthModal';
import { sanitizeImageUrl } from '../../utils/googleDrive';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

interface ConfirmDialogState {
  title: string;
  message: string;
  onConfirm: () => Promise<void>;
}

export const GradingWorkspace: React.FC = () => {
  const {
    syncSnapshot,
    authReady,
    bootstrapping,
    signingIn,
    firebaseUser,
    isVerifiedStaff,
    userAccount,
    school,
    publicSummary,
    academicYears,
    semesters,
    classes,
    subjects,
    teachers,
    students,
    assessments,
    scores,
    gradeSettings,
    reportCards,
    authDeniedMessage,
    clearAuthDeniedMessage,
    signInWithGoogle,
    signOutCloud,
  } = useFirestoreSync();

  // Active Navigation & Role Perspective
  const [activeSub, setActiveSub] = useState<GradingSubSection>('dashboard');
  const [rolePerspective, setRolePerspective] = useState<GradingRole>('admin');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Shared Active Scope Filters
  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedSemesterId, setSelectedSemesterId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');

  // UI Notifications, Staff Login Modal, App Check Modal & Confirmation Modal
  const [toast, setToast] = useState<ToastState | null>(null);
  const [showAppCheckModal, setShowAppCheckModal] = useState(false);
  const [showStaffLoginModal, setShowStaffLoginModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const notify = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sync role perspective when userAccount changes
  useEffect(() => {
    if (userAccount?.role) {
      setRolePerspective(userAccount.role);
    }
  }, [userAccount?.role]);

  // Synchronize default scope selections once master data arrives
  useEffect(() => {
    if (!selectedYearId && academicYears.length > 0) {
      const active = academicYears.find((y) => y.isActive) || academicYears[0];
      setSelectedYearId(active.id);
    }
  }, [academicYears, selectedYearId]);

  useEffect(() => {
    if (!selectedSemesterId && semesters.length > 0) {
      const active = semesters.find((s) => s.isActive) || semesters[0];
      setSelectedSemesterId(active.id);
    }
  }, [semesters, selectedSemesterId]);

  useEffect(() => {
    if (!selectedClassId && classes.length > 0) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  useEffect(() => {
    if (!selectedSubjectId && subjects.length > 0) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const handleGoogleSignIn = async (emailHint?: string) => {
    try {
      await signInWithGoogle(emailHint);
      setShowStaffLoginModal(false);
      notify('success', 'Berhasil masuk dengan akun Google terdaftar.');
    } catch (err) {
      notify('error', (err as Error).message);
      throw err;
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOutCloud();
      notify('success', 'Anda telah keluar dari sesi staf & beralih ke mode pratinjau publik.');
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const openConfirmDelete = (
    title: string,
    message: string,
    onConfirm: () => Promise<void>
  ) => {
    setConfirmDialog({ title, message, onConfirm });
  };

  const isVerifiedStudent = Boolean(
    firebaseUser && !firebaseUser.isAnonymous && userAccount?.role === 'siswa'
  );

  const isActualAdmin =
    !isVerifiedStudent &&
    Boolean(
      userAccount?.role === 'admin' ||
        (firebaseUser?.emailVerified &&
          firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) ||
        school?.ownerUid === firebaseUser?.uid
    );

  const effectiveRole: GradingRole = isVerifiedStudent
    ? 'siswa'
    : isActualAdmin
    ? rolePerspective
    : userAccount?.role || 'guru';

  const activeSetting = gradeSettings.find(
    (g) => g.id === buildGradeSettingId(school?.id || '', selectedYearId, selectedSemesterId)
  );

  const subMenuGroups: Array<{
    group: string;
    items: Array<{ id: GradingSubSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      group: 'Ringkasan',
      items: [{ id: 'dashboard', label: 'Beranda Pengolahan Nilai', icon: LayoutGrid }],
    },
    {
      group: 'Data Master Sekolah (1–7)',
      items: [
        { id: 'school', label: '1. Identitas Sekolah', icon: Building2 },
        { id: 'years_semesters', label: '2–3. Tahun & Semester', icon: Calendar },
        { id: 'classes_subjects', label: '4–5. Kelas & Mapel', icon: BookOpen },
        { id: 'teachers', label: '6. Guru Mata Pelajaran', icon: UserCheck },
        { id: 'students', label: '7. Peserta Didik', icon: Users },
      ],
    },
    {
      group: 'Penilaian & Laporan (8–14)',
      items: [
        { id: 'ulangan', label: '8. Nilai Harian (Ulangan)', icon: ClipboardList },
        { id: 'tugas', label: '9. Nilai Tugas', icon: ClipboardCheck },
        { id: 'asts_asas', label: '10–11. ASTS & ASAS', icon: FileSpreadsheet },
        { id: 'recap_weights', label: '12. Rekap & Bobot Nilai', icon: Award },
        { id: 'ledger_report', label: '13–14. Cetak Leger & Rapor', icon: Printer },
      ],
    },
    ...(isActualAdmin
      ? [
          {
            group: 'Keamanan & Audit (Admin)',
            items: [
              {
                id: 'security_audit' as GradingSubSection,
                label: 'Audit Keamanan Aplikasi',
                icon: ShieldCheck,
              },
            ],
          },
        ]
      : []),
  ];

  // Public Live Dashboard when opened without Google Staff Login
  if (!authReady || bootstrapping) {
    return (
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-12 text-center text-[#0f1f3d] space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-amber-500 mx-auto" />
        <h3 className="text-base font-bold">Menyiapkan Sistem Pengolahan Nilai EDU SMART...</h3>
        <p className="text-xs text-slate-500">Menghubungkan ke Cloud Firestore & menyinkronkan data realtime.</p>
      </div>
    );
  }

  if (isVerifiedStudent && school && firebaseUser) {
    const ownClassId = students[0]?.classId || selectedClassId;
    return (
      <div className="space-y-5 max-w-5xl mx-auto">
        <div className="no-print bg-[#0f1f3d] text-white rounded-2xl shadow-xl border-b-4 border-amber-400 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center overflow-hidden shrink-0 border-2 border-amber-400">
              {sanitizeImageUrl(school.logoUrl) ? (
                <img
                  src={sanitizeImageUrl(school.logoUrl)}
                  alt={school.name}
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <GraduationCap className="w-6 h-6 text-[#0f1f3d]" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                EDU SMART · PORTAL RAPOR SISWA
              </span>
              <h1 className="text-lg font-extrabold truncate">{school.name}</h1>
              <p className="text-xs text-slate-300 truncate">
                {firebaseUser.displayName || userAccount?.displayName} ({firebaseUser.email})
              </p>
            </div>
          </div>

          <button
            onClick={handleGoogleSignOut}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white text-xs font-bold flex items-center gap-1.5 transition-colors self-start sm:self-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Cloud</span>
          </button>
        </div>

        <PrintAndExportView
          school={school}
          currentUid={firebaseUser.uid}
          currentUserEmail={firebaseUser.email || ''}
          activeRole="siswa"
          academicYears={academicYears}
          semesters={semesters}
          classes={classes}
          subjects={subjects}
          students={students}
          assessments={assessments}
          scores={scores}
          reportCards={reportCards}
          activeSetting={activeSetting}
          selectedYearId={selectedYearId}
          selectedSemesterId={selectedSemesterId}
          selectedClassId={ownClassId}
          selectedSubjectId={selectedSubjectId}
          onChangeYear={setSelectedYearId}
          onChangeSemester={setSelectedSemesterId}
          onChangeClass={setSelectedClassId}
          onChangeSubject={setSelectedSubjectId}
          onNotify={notify}
        />
      </div>
    );
  }

  if (!isVerifiedStaff || !school || !firebaseUser) {
    return (
      <div className="space-y-5 text-slate-800 max-w-5xl mx-auto">
        <div className="bg-[#0f1f3d] rounded-2xl shadow-2xl border-b-4 border-amber-400 p-6 sm:p-7 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-amber-400 text-[#0f1f3d] flex items-center justify-center shrink-0 shadow-lg">
              <GraduationCap className="w-8 h-8" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300">
                  EDU SMART · DASHBOARD PUBLIK REALTIME
                </span>
                <SyncStatusBadge />
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold mt-1 truncate">
                {publicSummary?.schoolName || 'SMP Negeri 1 Merdeka Belajar'}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                NPSN {publicSummary?.npsn || '20219876'} · Tahun Pelajaran{' '}
                {publicSummary?.academicYearName || '2025/2026'} · Semester{' '}
                {publicSummary?.semesterName || 'Ganjil'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowAppCheckModal(true)}
              className={`px-3.5 py-3 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                syncSnapshot.appCheckConfigured && syncSnapshot.appCheckVerified
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-white/10 border-white/20 text-amber-200 hover:bg-white/20'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{syncSnapshot.appCheckVerified ? 'App Check Aktif' : 'Cek App Check'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStaffLoginModal(true)}
              disabled={signingIn}
              className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0f1f3d] text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shrink-0 disabled:opacity-60 transition-colors"
            >
              {signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              <span>{signingIn ? 'Memverifikasi...' : 'Masuk Staf (Admin / Guru)'}</span>
            </button>
          </div>
        </div>

        {authDeniedMessage && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 flex items-start justify-between gap-3 shadow-sm text-xs">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-extrabold text-sm text-rose-800">
                  Akses Ditolak · Akun Belum Terdaftar sebagai Staf/Guru
                </div>
                <p className="leading-relaxed">{authDeniedMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearAuthDeniedMessage}
              aria-label="Tutup peringatan"
              className="p-1 rounded-lg text-rose-600 hover:bg-rose-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Real-time non-PII KPI cards updated live via Firestore onSnapshot() */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          {[
            {
              label: 'Kelas Aktif',
              value: publicSummary?.classCount ?? 3,
              sub: 'Rombel VII, VIII & IX',
              icon: Building2,
            },
            {
              label: 'Mata Pelajaran',
              value: publicSummary?.subjectCount ?? 11,
              sub: 'Kurikulum Merdeka',
              icon: BookOpen,
            },
            {
              label: 'Peserta Didik',
              value: publicSummary?.studentCount ?? 8,
              sub: 'Agregat Terdaftar',
              icon: Users,
            },
            {
              label: 'Penilaian & Lembar Nilai',
              value: publicSummary?.assessmentCount ?? 4,
              sub: `${publicSummary?.scoreSheetCount ?? 5} Lembar Nilai`,
              icon: ClipboardList,
            },
            {
              label: 'Rapor Difinalisasi',
              value: publicSummary?.reportFinalizedCount ?? 0,
              sub: 'Sinkron Otomatis',
              icon: Printer,
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="bg-white rounded-2xl p-4 shadow-md border border-slate-200 border-t-4 border-t-[#0f1f3d]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500">{kpi.label}</span>
                  <Icon className="w-4 h-4 text-amber-500 shrink-0" />
                </div>
                <div className="text-2xl font-extrabold text-[#0f1f3d] mt-1">
                  {kpi.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
              </div>
            );
          })}
        </div>

        {/* Security & Role Isolation Panel */}
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0f1f3d]/10 text-[#0f1f3d] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#0f1f3d]">
                  Dashboard Publik Live Sync · Data Siswa & Nilai Terlindungi
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Ringkasan statistik di atas tersinkronisasi otomatis secara realtime tanpa memerlukan login.
                  Demi keamanan privasi, daftar nama siswa, NISN, input nilai harian/sumatif, serta cetak rapor
                  terkunci secara ketat dan hanya dapat dibuka oleh <strong>Admin, Guru Mapel, atau Wali Kelas</strong> terautentikasi.
                </p>
              </div>
            </div>
          </div>

          {syncSnapshot.anonymousAuthBlocked && (
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
              <strong>Catatan Konfigurasi Firebase Console:</strong> Autentikasi Anonim belum diaktifkan pada proyek Firebase Anda.
              Aktifkan di <em>Firebase Console → Authentication → Sign-in method → Anonymous → Enable</em> agar pengunjung publik dapat menerima stream <code className="font-mono">onSnapshot()</code> langsung.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-bold text-[#0f1f3d] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-500" />
                <span>Isolasi PII Siswa & Rapor</span>
              </div>
              <p className="text-slate-600 mt-1">
                Hanya statistik agregat yang tampil di dashboard publik; data pribadi siswa & nilai terproteksi Security Rules.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-bold text-[#0f1f3d] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Live Sync Multi-Perangkat</span>
              </div>
              <p className="text-slate-600 mt-1">
                Perubahan oleh guru/admin otomatis langsung tampil lintas perangkat tanpa menekan tombol Refresh.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-bold text-[#0f1f3d] flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-sky-600" />
                <span>Masuk Staf Terdaftar (Kecuali Admin)</span>
              </div>
              <p className="text-slate-600 mt-1">
                Hanya email Google Guru & Wali Kelas yang didaftarkan oleh Admin sekolah yang dapat masuk (terkecuali Admin utama).
              </p>
            </div>
          </div>
        </div>

        {/* 3D Orange Glassmorphism Staff Sign-In Modal */}
        <StaffAuthModal
          isOpen={showStaffLoginModal}
          signingIn={signingIn}
          authDeniedMessage={authDeniedMessage}
          onClose={() => setShowStaffLoginModal(false)}
          onSignInWithGoogle={handleGoogleSignIn}
          onOpenAppCheckModal={() => setShowAppCheckModal(true)}
        />

        <AppCheckStatusModal
          isOpen={showAppCheckModal}
          onClose={() => setShowAppCheckModal(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Navy + White + Gold Workspace Header */}
      <div className="no-print bg-[#0f1f3d] text-white rounded-2xl shadow-xl border-b-4 border-amber-400 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center overflow-hidden shrink-0 border-2 border-amber-400">
            {sanitizeImageUrl(school.logoUrl) ? (
              <img src={sanitizeImageUrl(school.logoUrl)} alt={school.name} className="w-full h-full object-contain p-1" />
            ) : (
              <GraduationCap className="w-6 h-6 text-[#0f1f3d]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                EDU SMART · PENGOLAHAN NILAI
              </span>
              <SyncStatusBadge compact />
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold truncate">{school.name}</h1>
            <p className="text-xs text-slate-300 truncate">
              {firebaseUser.displayName} ({firebaseUser.email})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isActualAdmin ? (
            <div className="flex items-center gap-1.5 bg-[#162c54] p-1 rounded-xl border border-slate-600">
              <ShieldCheck className="w-4 h-4 text-amber-400 ml-1.5" />
              <select
                value={rolePerspective}
                onChange={(e) => setRolePerspective(e.target.value as GradingRole)}
                aria-label="Pilih Perspektif Hak Akses"
                className="bg-transparent text-xs font-bold text-white pr-2 py-1 outline-none"
              >
                <option value="admin" className="text-[#0f1f3d]">
                  Peran: Admin (Penuh)
                </option>
                <option value="guru" className="text-[#0f1f3d]">
                  Simulasi: Guru Mapel
                </option>
                <option value="wali_kelas" className="text-[#0f1f3d]">
                  Simulasi: Wali Kelas
                </option>
              </select>
            </div>
          ) : (
            <span className="px-3 py-1.5 rounded-xl bg-amber-400/20 text-amber-300 text-xs font-bold uppercase">
              Akses: {effectiveRole.replace('_', ' ')}
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowAppCheckModal(true)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              syncSnapshot.appCheckConfigured && syncSnapshot.appCheckVerified
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                : 'bg-white/10 border-white/20 text-amber-200 hover:bg-white/20'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{syncSnapshot.appCheckVerified ? 'App Check Aktif' : 'Cek App Check'}</span>
          </button>

          <button
            onClick={handleGoogleSignOut}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Cloud</span>
          </button>
        </div>
      </div>

      {/* Main Split: Left Sub-Menu + Right Active Module */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Sub-Menu Sidebar (Collapsible Embossed 3D Glass Effect) */}
        <aside
          className={`no-print embossed-sidebar rounded-3xl p-4 shrink-0 space-y-5 shadow-2xl transition-all duration-200 ${
            isSidebarCollapsed ? 'w-full lg:w-20' : 'w-full lg:w-72'
          }`}
        >
          <div className="flex items-center justify-between pb-2 border-b border-sky-200/20">
            {!isSidebarCollapsed && (
              <span className="text-xs font-extrabold text-sky-200 tracking-wider">
                MENU UTAMA
              </span>
            )}
            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              title={isSidebarCollapsed ? 'Perluas Menu' : 'Ciutkan Menu'}
              aria-label={isSidebarCollapsed ? 'Perluas Menu' : 'Ciutkan Menu'}
              className="w-8 h-8 rounded-xl embossed-btn text-sky-100 hover:text-white flex items-center justify-center shrink-0 mx-auto"
            >
              {isSidebarCollapsed ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                </svg>
              )}
            </button>
          </div>

          {subMenuGroups.map((grp) => (
            <div key={grp.group} className="space-y-1.5">
              {!isSidebarCollapsed && (
                <div className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-sky-200/75">
                  {grp.group}
                </div>
              )}
              <div className="space-y-1.5">
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSub === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveSub(item.id)}
                      title={isSidebarCollapsed ? item.label : undefined}
                      className={`w-full px-3 py-3 rounded-2xl text-xs font-bold flex items-center ${
                        isSidebarCollapsed ? 'justify-center' : 'justify-between'
                      } transition-all text-left ${
                        isActive
                          ? 'embossed-raised text-white font-extrabold shadow-lg ring-1 ring-sky-300/40'
                          : 'text-sky-100/80 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-amber-400 text-[#071636]'
                              : 'bg-white/10 text-sky-200'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        {!isSidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!isSidebarCollapsed && isActive && (
                        <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Active Section Panel */}
        <section className="flex-1 min-w-0 w-full">
          {activeSub === 'dashboard' && (
            <div className="space-y-5 text-slate-800">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Kelas Aktif', value: classes.length, sub: 'VII, VIII & IX', icon: Building2 },
                  { label: 'Mata Pelajaran', value: subjects.length, sub: 'Kurikulum Merdeka', icon: BookOpen },
                  { label: 'Peserta Didik', value: students.length, sub: 'Terdaftar di Firestore', icon: Users },
                  {
                    label: 'Kolom Penilaian',
                    value: assessments.length,
                    sub: `${scores.length} Lembar Nilai`,
                    icon: ClipboardList,
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <div
                      key={kpi.label}
                      className="bg-white rounded-2xl p-4 shadow-md border border-slate-200 border-t-4 border-t-[#0f1f3d]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-500">{kpi.label}</span>
                        <Icon className="w-4 h-4 text-amber-500" />
                      </div>
                      <div className="text-2xl font-extrabold text-[#0f1f3d] mt-1">{kpi.value}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Access 14 Feature Cards */}
              <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0f1f3d]">
                      Pintasan 14 Modul Pengolahan Nilai SMP
                    </h2>
                    <p className="text-xs text-slate-500">
                      Pilih modul untuk mulai menginput nilai, mengatur bobot, atau mencetak rapor & leger resmi.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {[
                    { id: 'school' as GradingSubSection, title: '1. Data Identitas Sekolah', desc: 'Profil sekolah, kepala sekolah & logo kop surat' },
                    { id: 'years_semesters' as GradingSubSection, title: '2–3. Tahun & Semester', desc: 'Tahun pelajaran & Semester Ganjil / Genap' },
                    { id: 'classes_subjects' as GradingSubSection, title: '4–5. Kelas & Mata Pelajaran', desc: 'Kelas VII, VIII, IX & KKTP mata pelajaran' },
                    { id: 'teachers' as GradingSubSection, title: '6. Guru Mata Pelajaran', desc: 'Penugasan guru mapel, wali kelas & hak akses' },
                    { id: 'students' as GradingSubSection, title: '7. Data Peserta Didik', desc: 'Roster siswa SMP dengan validasi NISN unik' },
                    { id: 'ulangan' as GradingSubSection, title: '8. Pengolahan Nilai Harian', desc: 'Input ulangan berkali-kali, tambah/edit/hapus' },
                    { id: 'tugas' as GradingSubSection, title: '9. Pengolahan Nilai Tugas', desc: 'Input tugas tak terbatas & rata-rata otomatis' },
                    { id: 'asts_asas' as GradingSubSection, title: '10–11. Pengolahan ASTS & ASAS', desc: 'Nilai sumatif tengah & akhir semester' },
                    { id: 'recap_weights' as GradingSubSection, title: '12. Rekapitulasi & Bobot Nilai', desc: 'Bobot 30/20/25/25, peringkat, predikat & filter' },
                    { id: 'ledger_report' as GradingSubSection, title: '13–14. Cetak Leger & Rapor', desc: 'A4 Landscape Leger, A4 Portrait Rapor, PDF & Excel' },
                  ].map((card) => (
                    <button
                      key={card.id}
                      onClick={() => setActiveSub(card.id)}
                      className="p-4 rounded-xl bg-slate-50 hover:bg-[#0f1f3d] hover:text-white border border-slate-200 text-left transition-all group"
                    >
                      <div className="text-xs font-extrabold text-[#0f1f3d] group-hover:text-amber-300">
                        {card.title}
                      </div>
                      <p className="text-[11px] text-slate-600 group-hover:text-slate-200 mt-1">
                        {card.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {(activeSub === 'school' ||
            activeSub === 'years_semesters' ||
            activeSub === 'classes_subjects' ||
            activeSub === 'teachers' ||
            activeSub === 'students') && (
            <MasterDataManager
              section={activeSub}
              school={school}
              academicYears={academicYears}
              semesters={semesters}
              classes={classes}
              subjects={subjects}
              teachers={teachers}
              students={students}
              activeRole={effectiveRole}
              onNotify={notify}
              onConfirmDelete={openConfirmDelete}
            />
          )}

          {(activeSub === 'ulangan' || activeSub === 'tugas') && (
            <AssessmentScoreGrid
              mode={activeSub}
              school={school}
              currentUid={firebaseUser.uid}
              activeRole={effectiveRole}
              assignedClassIds={userAccount?.assignedClassIds}
              assignedSubjectIds={userAccount?.assignedSubjectIds}
              academicYears={academicYears}
              semesters={semesters}
              classes={classes}
              subjects={subjects}
              students={students}
              assessments={assessments}
              scores={scores}
              reportCards={reportCards}
              selectedYearId={selectedYearId}
              selectedSemesterId={selectedSemesterId}
              selectedClassId={selectedClassId}
              selectedSubjectId={selectedSubjectId}
              onChangeYear={setSelectedYearId}
              onChangeSemester={setSelectedSemesterId}
              onChangeClass={setSelectedClassId}
              onChangeSubject={setSelectedSubjectId}
              onNotify={notify}
              onConfirmDelete={openConfirmDelete}
            />
          )}

          {activeSub === 'asts_asas' && (
            <SummativeScoreGrid
              school={school}
              currentUid={firebaseUser.uid}
              activeRole={effectiveRole}
              assignedClassIds={userAccount?.assignedClassIds}
              assignedSubjectIds={userAccount?.assignedSubjectIds}
              academicYears={academicYears}
              semesters={semesters}
              classes={classes}
              subjects={subjects}
              students={students}
              assessments={assessments}
              scores={scores}
              reportCards={reportCards}
              activeSetting={activeSetting}
              selectedYearId={selectedYearId}
              selectedSemesterId={selectedSemesterId}
              selectedClassId={selectedClassId}
              selectedSubjectId={selectedSubjectId}
              onChangeYear={setSelectedYearId}
              onChangeSemester={setSelectedSemesterId}
              onChangeClass={setSelectedClassId}
              onChangeSubject={setSelectedSubjectId}
              onNotify={notify}
            />
          )}

          {activeSub === 'recap_weights' && (
            <RecapAndWeightsView
              school={school}
              currentUid={firebaseUser.uid}
              activeRole={effectiveRole}
              academicYears={academicYears}
              semesters={semesters}
              classes={classes}
              subjects={subjects}
              students={students}
              assessments={assessments}
              scores={scores}
              activeSetting={activeSetting}
              selectedYearId={selectedYearId}
              selectedSemesterId={selectedSemesterId}
              selectedClassId={selectedClassId}
              selectedSubjectId={selectedSubjectId}
              onChangeYear={setSelectedYearId}
              onChangeSemester={setSelectedSemesterId}
              onChangeClass={setSelectedClassId}
              onChangeSubject={setSelectedSubjectId}
              onNotify={notify}
              onQuickJumpPrint={() => setActiveSub('ledger_report')}
            />
          )}

          {activeSub === 'ledger_report' && (
            <PrintAndExportView
              school={school}
              currentUid={firebaseUser.uid}
              currentUserEmail={firebaseUser.email || ''}
              activeRole={effectiveRole}
              homeroomClassId={userAccount?.homeroomClassId}
              academicYears={academicYears}
              semesters={semesters}
              classes={classes}
              subjects={subjects}
              students={students}
              assessments={assessments}
              scores={scores}
              reportCards={reportCards}
              activeSetting={activeSetting}
              selectedYearId={selectedYearId}
              selectedSemesterId={selectedSemesterId}
              selectedClassId={selectedClassId}
              selectedSubjectId={selectedSubjectId}
              onChangeYear={setSelectedYearId}
              onChangeSemester={setSelectedSemesterId}
              onChangeClass={setSelectedClassId}
              onChangeSubject={setSelectedSubjectId}
              onNotify={notify}
            />
          )}

          {activeSub === 'security_audit' && isActualAdmin && <SecurityAuditView />}
        </section>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`no-print fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-3 text-xs font-bold ${
            toast.type === 'success'
              ? 'bg-[#0f1f3d] text-white border-amber-400'
              : 'bg-rose-700 text-white border-rose-300'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-200 shrink-0" />
          )}
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDialog && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white text-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border-t-4 border-rose-500">
            <div className="p-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold text-[#0f1f3d]">{confirmDialog.title}</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{confirmDialog.message}</p>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setConfirmDialog(null)}
                disabled={confirmBusy}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmDialog.onConfirm();
                    setConfirmDialog(null);
                  } catch (err) {
                    notify('error', (err as Error).message);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                disabled={confirmBusy}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {confirmBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Hapus Data</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <AppCheckStatusModal
        isOpen={showAppCheckModal}
        onClose={() => setShowAppCheckModal(false)}
      />
    </div>
  );
};
