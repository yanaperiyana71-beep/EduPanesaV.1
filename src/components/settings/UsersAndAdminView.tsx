import React, { useEffect, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  UserCog,
  ShieldCheck,
  Plus,
  Pencil,
  Trash2,
  LogIn,
  CheckCircle2,
  XCircle,
  Loader2,
  FileSpreadsheet,
  Users,
  RefreshCw,
  UserCheck,
  ShieldAlert,
  KeyRound,
  Mail,
  Eye,
  EyeOff,
} from 'lucide-react';
import { TeacherAccount } from '../../types';
import { auth, provisionFirebaseUserWithPassword } from '../../firebase';
import { exportAccountsToExcel } from '../../utils/excelHelper';
import { sanitizeImageUrl } from '../../utils/googleDrive';
import { normalizeUsername, sanitizeTeachersForStorage } from '../../utils/storage';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  removeDocumentById,
  removeStaffRegistryEntry,
  saveStaffRegistryEntry,
  saveTeacherRecord,
  syncSchoolStaffAccessLists,
  updateCurrentUserRole,
} from '../../services/firestoreGradingService';
import {
  GradingRole,
  StaffRegistryEntry,
  TeacherRecord,
  UserAccount,
} from '../../types/grading';
import { useFirestoreSync } from '../../context/FirestoreSyncContext';
import { AppCheckStatusModal } from '../AppCheckStatusModal';

interface UsersAndAdminViewProps {
  localTeachers: TeacherAccount[];
  onUpdateLocalTeachers: (updated: TeacherAccount[]) => void;
  onOpenAccountSecurity?: () => void;
}

export const UsersAndAdminView: React.FC<UsersAndAdminViewProps> = ({
  localTeachers,
  onUpdateLocalTeachers,
  onOpenAccountSecurity,
}) => {
  const [activeTab, setActiveTab] = useState<'local_accounts' | 'cloud_rbac'>(
    'local_accounts'
  );

  // Local Teacher & Admin Accounts Form (zero passwords persisted in state/storage)
  const [editingLocalId, setEditingLocalId] = useState<string | null>(null);
  const [localName, setLocalName] = useState('');
  const [localEmail, setLocalEmail] = useState('');
  const [localRole, setLocalRole] = useState<TeacherAccount['role']>('Guru Mata Pelajaran');
  const [localSubject, setLocalSubject] = useState('');
  const [localUsername, setLocalUsername] = useState('');
  const [localPassword, setLocalPassword] = useState('');
  const [showLocalPassword, setShowLocalPassword] = useState(false);
  const [savingLocal, setSavingLocal] = useState(false);

  // Cloud Firestore Users & Teachers from shared live sync
  const {
    authReady,
    syncSnapshot,
    firebaseUser,
    isVerifiedStaff,
    isBootAdmin,
    userAccount,
    school,
    schoolUsers: cloudUsers,
    staffRegistry,
    teachers: cloudTeachers,
    classes: cloudClasses,
    subjects: cloudSubjects,
    signingIn,
    signInWithGoogle,
  } = useFirestoreSync();

  const isActualAdmin = Boolean(
    firebaseUser && !firebaseUser.isAnonymous && (isBootAdmin || userAccount?.role === 'admin')
  );
  const [showAppCheckModal, setShowAppCheckModal] = useState(false);

  // Registered Staff Allowlist Form (/staffRegistry) with explicit least-privilege assignments
  const [regEmail, setRegEmail] = useState('');
  const [regName, setRegName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regRole, setRegRole] = useState<'guru' | 'wali_kelas'>('guru');
  const [regClassIds, setRegClassIds] = useState<string[]>([]);
  const [regSubjectIds, setRegSubjectIds] = useState<string[]>([]);
  const [regHomeroomClassId, setRegHomeroomClassId] = useState<string>('');
  const [editingRegistryEmail, setEditingRegistryEmail] = useState<string | null>(null);
  const [savingRegistry, setSavingRegistry] = useState(false);
  const [syncingAccess, setSyncingAccess] = useState(false);

  // Cloud Teacher Form with explicit least-privilege scope
  const [cTchName, setCTchName] = useState('');
  const [cTchEmail, setCTchEmail] = useState('');
  const [cTchPassword, setCTchPassword] = useState('');
  const [showCTchPassword, setShowCTchPassword] = useState(false);
  const [savingCloudTeacher, setSavingCloudTeacher] = useState(false);
  const [cTchRole, setCTchRole] = useState<GradingRole>('guru');
  const [cTchClassIds, setCTchClassIds] = useState<string[]>([]);
  const [cTchSubjectIds, setCTchSubjectIds] = useState<string[]>([]);
  const [cTchHomeroomClassId, setCTchHomeroomClassId] = useState<string>('');
  const [cTchEditId, setCTchEditId] = useState<string | null>(null);

  // Delete Confirm & Toast
  const [deleteTarget, setDeleteTarget] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleSelection = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  const activeAdminEmail = (firebaseUser?.email || userAccount?.email || '').trim().toLowerCase();

  const upsertLocalTeacherFromCloud = (params: {
    name: string;
    email: string;
    role: GradingRole;
    username?: string;
  }) => {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) return;

    const derivedUsername = normalizeUsername(params.username || cleanEmail.split('@')[0] || '');
    const mappedRole: TeacherAccount['role'] =
      params.role === 'admin'
        ? 'Admin'
        : params.role === 'wali_kelas'
        ? 'Wali Kelas'
        : 'Guru Mata Pelajaran';

    const existingIdx = localTeachers.findIndex(
      (t) => t.email.toLowerCase() === cleanEmail
    );

    if (existingIdx >= 0) {
      const updated = localTeachers.map((t, idx) =>
        idx === existingIdx
          ? {
              ...t,
              name: params.name.trim() || t.name,
              username: t.username || derivedUsername,
              role: mappedRole,
            }
          : t
      );
      onUpdateLocalTeachers(sanitizeTeachersForStorage(updated));
    } else {
      const nextTeacher: TeacherAccount = {
        id: `tch-cloud-${Date.now()}`,
        nip: '-',
        name: params.name.trim(),
        email: cleanEmail,
        username: derivedUsername || cleanEmail.split('@')[0],
        subjectCode: 'UMUM',
        subjectName: mappedRole,
        role: mappedRole,
        schoolName: school?.name || 'SMP Negeri 1 Merdeka Belajar',
        avatar:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        status: 'Aktif',
      };
      onUpdateLocalTeachers(sanitizeTeachersForStorage([...localTeachers, nextTeacher]));
    }
  };

  const handleSendResetPassword = async (email: string, labelName?: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setToast({
        type: 'error',
        message: 'Akun ini belum memiliki alamat email Firebase Auth yang valid.',
      });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setToast({
        type: 'success',
        message: `Tautan ubah/reset password dikirim ke ${cleanEmail}${labelName ? ` (${labelName})` : ''}.`,
      });
    } catch {
      setToast({
        type: 'error',
        message: `Gagal mengirim tautan reset password ke ${cleanEmail}. Pastikan email terdaftar di Firebase Authentication.`,
      });
    }
  };

  const handleSaveLocalTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isActualAdmin) return;
    if (!localName.trim() || (!localUsername.trim() && !localEmail.trim())) {
      setToast({
        type: 'error',
        message: 'Nama Lengkap serta Username atau Email wajib diisi.',
      });
      return;
    }

    const cleanUsername = normalizeUsername(
      localUsername.trim() || localEmail.trim().split('@')[0] || ''
    );
    const cleanEmail = (
      localEmail.trim() || `${cleanUsername || 'guru'}@guru.smp.belajar.id`
    ).toLowerCase();

    if (localPassword && localPassword.length < 8) {
      setToast({
        type: 'error',
        message: 'Password minimal harus terdiri dari 8 karakter.',
      });
      return;
    }

    if (localPassword && !cleanEmail.includes('@')) {
      setToast({
        type: 'error',
        message: 'Email sekolah yang valid wajib diisi untuk mengatur password login.',
      });
      return;
    }

    setSavingLocal(true);
    let authFeedback = '';

    try {
      if (localPassword) {
        const res = await provisionFirebaseUserWithPassword(
          cleanEmail,
          localPassword,
          localName.trim()
        );
        if (res.status === 'error') {
          setToast({ type: 'error', message: res.message });
          setSavingLocal(false);
          return;
        }
        authFeedback = ` ${res.message}`;
      }

      const subjText = localSubject.trim() || 'Semua Mapel';
      const existing = localTeachers.find((t) => t.id === editingLocalId);
      const nextItem: TeacherAccount = {
        id: editingLocalId || `tch-local-${Date.now()}`,
        name: localName.trim(),
        nip: existing?.nip || '-',
        email: cleanEmail,
        role: localRole,
        subjectCode: subjText.slice(0, 5).toUpperCase(),
        subjectName: subjText,
        schoolName: school?.name || 'SMP Negeri 1 Merdeka Belajar',
        avatar:
          sanitizeImageUrl(existing?.avatar) ||
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        status: 'Aktif',
        username: cleanUsername || cleanEmail.split('@')[0],
      };

      if (editingLocalId) {
        onUpdateLocalTeachers(
          sanitizeTeachersForStorage(
            localTeachers.map((t) => (t.id === editingLocalId ? nextItem : t))
          )
        );
        setToast({
          type: 'success',
          message: `Akun ${nextItem.name} (Username: ${nextItem.username}) diperbarui.${authFeedback}`,
        });
      } else {
        onUpdateLocalTeachers(sanitizeTeachersForStorage([...localTeachers, nextItem]));
        setToast({
          type: 'success',
          message: `Akun ${nextItem.role} baru ditambahkan (Username: ${nextItem.username}).${authFeedback}`,
        });
      }

      setEditingLocalId(null);
      setLocalName('');
      setLocalEmail('');
      setLocalSubject('');
      setLocalUsername('');
      setLocalPassword('');
      setShowLocalPassword(false);
    } finally {
      setSavingLocal(false);
    }
  };

  const handleSaveCloudTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isActualAdmin || !school || !cTchName.trim() || !cTchEmail.trim().includes('@')) {
      setToast({
        type: 'error',
        message: 'Nama Lengkap dan Email Akun yang valid wajib diisi oleh Admin.',
      });
      return;
    }

    if (cTchPassword && cTchPassword.length < 8) {
      setToast({
        type: 'error',
        message: 'Password minimal harus terdiri dari 8 karakter.',
      });
      return;
    }

    const cleanEmail = cTchEmail.trim().toLowerCase();
    const existingCloud = cloudTeachers.find((ct) => ct.id === cTchEditId);
    const fallbackNip =
      existingCloud?.nip && existingCloud.nip.trim().length >= 2
        ? existingCloud.nip.trim()
        : cleanEmail.split('@')[0].slice(0, 30) || 'STAFF';

    setSavingCloudTeacher(true);
    let authFeedback = '';
    try {
      if (cTchPassword) {
        const res = await provisionFirebaseUserWithPassword(
          cleanEmail,
          cTchPassword,
          cTchName.trim()
        );
        if (res.status === 'error') {
          setToast({ type: 'error', message: res.message });
          setSavingCloudTeacher(false);
          return;
        }
        authFeedback = ` ${res.message}`;
      }

      const id = cTchEditId || `tch-${Date.now()}`;
      const assignedClasses = [...cTchClassIds];
      const assignedSubjects = [...cTchSubjectIds];
      const homeroomId = cTchRole === 'wali_kelas' ? cTchHomeroomClassId : '';

      await saveTeacherRecord(
        {
          id,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids: school.staffUids || [school.ownerUid],
          staffEmails: school.staffEmails || [],
          nip: fallbackNip,
          name: cTchName.trim(),
          email: cleanEmail,
          role: cTchRole,
          subjectIds: assignedSubjects,
          classIds: assignedClasses,
          homeroomClassId: homeroomId,
          status: 'Aktif',
        },
        !cTchEditId
      );
      await saveStaffRegistryEntry(
        {
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          email: cleanEmail,
          displayName: cTchName.trim(),
          nip: fallbackNip,
          role: cTchRole,
          assignedClassIds: assignedClasses,
          assignedSubjectIds: assignedSubjects,
          homeroomClassId: homeroomId,
          status: 'Aktif',
        },
        school
      );
      upsertLocalTeacherFromCloud({
        name: cTchName,
        email: cleanEmail,
        role: cTchRole,
      });

      setCTchEditId(null);
      setCTchName('');
      setCTchEmail('');
      setCTchPassword('');
      setShowCTchPassword(false);
      setCTchClassIds([]);
      setCTchSubjectIds([]);
      setCTchHomeroomClassId('');
      setToast({
        type: 'success',
        message: `Pengguna Guru/Admin Cloud tersimpan.${authFeedback}`,
      });
    } catch (err) {
      setToast({ type: 'error', message: (err as Error).message });
    } finally {
      setSavingCloudTeacher(false);
    }
  };

  const handleAddStaffRegistry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school || !isActualAdmin) return;
    const emailLower = regEmail.trim().toLowerCase();
    if (!emailLower || !emailLower.includes('@') || !regName.trim()) {
      setToast({
        type: 'error',
        message: 'Nama Lengkap dan Email Google/Login yang valid wajib diisi.',
      });
      return;
    }
    if (regPassword && regPassword.length < 8) {
      setToast({
        type: 'error',
        message: 'Password minimal harus terdiri dari 8 karakter.',
      });
      return;
    }

    setSavingRegistry(true);
    let authFeedback = '';
    try {
      if (regPassword) {
        const res = await provisionFirebaseUserWithPassword(
          emailLower,
          regPassword,
          regName.trim()
        );
        if (res.status === 'error') {
          setToast({ type: 'error', message: res.message });
          setSavingRegistry(false);
          return;
        }
        authFeedback = ` ${res.message}`;
      }

      const existingReg = staffRegistry.find(
        (sr) => sr.email.toLowerCase() === emailLower
      );
      const fallbackNip =
        existingReg?.nip && existingReg.nip.trim().length >= 2
          ? existingReg.nip.trim()
          : emailLower.split('@')[0].slice(0, 30) || 'STAFF';

      const assignedClasses =
        regRole === 'wali_kelas' && regHomeroomClassId && !regClassIds.includes(regHomeroomClassId)
          ? [...regClassIds, regHomeroomClassId]
          : [...regClassIds];

      await saveStaffRegistryEntry(
        {
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          email: emailLower,
          displayName: regName.trim(),
          nip: fallbackNip,
          role: regRole,
          assignedClassIds: assignedClasses,
          assignedSubjectIds: [...regSubjectIds],
          homeroomClassId: regRole === 'wali_kelas' ? regHomeroomClassId : '',
          status: 'Aktif',
        },
        school
      );
      upsertLocalTeacherFromCloud({
        name: regName,
        email: emailLower,
        role: regRole,
      });
      setEditingRegistryEmail(null);
      setRegEmail('');
      setRegName('');
      setRegPassword('');
      setShowRegPassword(false);
      setRegClassIds([]);
      setRegSubjectIds([]);
      setRegHomeroomClassId('');
      setToast({
        type: 'success',
        message: `Akun ${emailLower} didaftarkan sebagai Staf (${regRole.replace('_', ' ')}).${authFeedback}`,
      });
    } catch (err) {
      setToast({ type: 'error', message: (err as Error).message });
    } finally {
      setSavingRegistry(false);
    }
  };

  const handleToggleRegistryStatus = async (entry: StaffRegistryEntry) => {
    if (!school || !isActualAdmin) return;
    const nextStatus = entry.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    try {
      await saveStaffRegistryEntry(
        {
          schoolId: entry.schoolId,
          schoolOwnerUid: entry.schoolOwnerUid,
          email: entry.email,
          displayName: entry.displayName,
          nip: entry.nip,
          role: entry.role,
          assignedClassIds: entry.assignedClassIds,
          assignedSubjectIds: entry.assignedSubjectIds,
          homeroomClassId: entry.homeroomClassId,
          status: nextStatus,
        },
        school
      );
      setToast({
        type: 'success',
        message: `Status izin masuk ${entry.email} diubah menjadi ${nextStatus}.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: (err as Error).message });
    }
  };

  const handleForceSyncAccess = async () => {
    if (!school || !isActualAdmin) return;
    setSyncingAccess(true);
    try {
      const merged = await syncSchoolStaffAccessLists(school);
      setToast({
        type: 'success',
        message: `Hak baca/tulis Cloud disinkronkan untuk ${merged.length} akun staf terdaftar.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: (err as Error).message });
    } finally {
      setSyncingAccess(false);
    }
  };

  const handleChangeCloudUserRole = async (userAcc: UserAccount, nextRole: GradingRole) => {
    if (!isActualAdmin) return;
    try {
      await updateCurrentUserRole(userAcc.uid, nextRole);
      setToast({
        type: 'success',
        message: `Hak akses ${userAcc.displayName} diubah menjadi ${nextRole.toUpperCase()}.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: (err as Error).message });
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle();
      setToast({ type: 'success', message: 'Berhasil terhubung ke Cloud Firestore.' });
    } catch (err) {
      setToast({ type: 'error', message: (err as Error).message });
    }
  };

  if (authReady && !isActualAdmin) {
    return (
      <div className="max-w-3xl mx-auto embossed-surface rounded-3xl p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl embossed-raised flex items-center justify-center mx-auto text-amber-300">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-white">Akses Khusus Administrator</h2>
        <p className="text-xs sm:text-sm text-sky-100/85 max-w-lg mx-auto leading-relaxed">
          Manajemen Pengguna Guru, Wali Kelas, &amp; RBAC Cloud Firestore hanya tersedia untuk akun Administrator.
        </p>
        {(!firebaseUser || firebaseUser.isAnonymous) && (
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleSignIn()}
            className="embossed-btn px-5 py-2.5 rounded-2xl text-white text-xs font-bold inline-flex items-center gap-2"
          >
            {signingIn ? (
              <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
            ) : (
              <LogIn className="w-4 h-4 text-amber-300" />
            )}
            <span>Masuk Google Admin</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-800">
      {/* Banner */}
      <div className="bg-[#0f1f3d] text-white rounded-2xl shadow-xl border-b-4 border-amber-400 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-[#0f1f3d] flex items-center justify-center shrink-0">
            <UserCog className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              MENU SETTING · MANAJEMEN PENGGUNA
            </span>
            <h1 className="text-xl font-extrabold">Pengguna Guru, Wali Kelas & Admin</h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Kelola akun login portal Guru/Admin serta hak akses berbasis peran di Cloud Firestore
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {onOpenAccountSecurity && (
            <button
              type="button"
              onClick={onOpenAccountSecurity}
              className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border bg-white/10 border-white/20 text-amber-200 hover:bg-white/20 transition-colors"
            >
              <KeyRound className="w-4 h-4" />
              <span>Ubah Password / Username Saya</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAppCheckModal(true)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              syncSnapshot.appCheckConfigured && syncSnapshot.appCheckVerified
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                : 'bg-white/10 border-white/20 text-amber-200 hover:bg-white/20'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {syncSnapshot.appCheckVerified ? 'App Check Aktif' : 'Cek App Check'}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('local_accounts')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeTab === 'local_accounts'
                ? 'bg-amber-400 text-[#0f1f3d]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Akun Guru & Admin ({localTeachers.length})
          </button>
          <button
            onClick={() => setActiveTab('cloud_rbac')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeTab === 'cloud_rbac'
                ? 'bg-amber-400 text-[#0f1f3d]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Hak Akses Cloud Firestore
          </button>
        </div>
      </div>

      {activeTab === 'local_accounts' && (
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0f1f3d]">
              <Users className="w-4 h-4 text-amber-500" />
              <span>Daftar Pengguna Guru, Wali Kelas & Admin Portal</span>
            </div>
            <button
              onClick={() => exportAccountsToExcel(localTeachers, [])}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
          </div>

          <div className="p-6 space-y-6">
            <form
              onSubmit={(e) => void handleSaveLocalTeacher(e)}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
            >
              <input
                type="text"
                placeholder="Nama Lengkap & Gelar *"
                value={localName}
                onChange={(e) => setLocalName(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none"
              />
              <select
                value={localRole}
                onChange={(e) =>
                  setLocalRole(e.target.value as TeacherAccount['role'])
                }
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold outline-none"
              >
                <option value="Admin">Admin</option>
                <option value="Administrator">Administrator</option>
                <option value="Guru Mata Pelajaran">Guru Mata Pelajaran</option>
                <option value="Wali Kelas">Wali Kelas</option>
                <option value="Kepala Sekolah">Kepala Sekolah</option>
              </select>
              <input
                type="text"
                placeholder="Mata Pelajaran / Tugas"
                value={localSubject}
                onChange={(e) => setLocalSubject(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none"
              />
              <input
                type="email"
                placeholder="Email Sekolah *"
                value={localEmail}
                onChange={(e) => setLocalEmail(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none"
              />
              <input
                type="text"
                placeholder="Username Login *"
                value={localUsername}
                onChange={(e) => setLocalUsername(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono outline-none"
              />
              <div className="relative">
                <input
                  type={showLocalPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Password (Min. 8 karakter)"
                  value={localPassword}
                  onChange={(e) => setLocalPassword(e.target.value)}
                  className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 bg-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLocalPassword((p) => !p)}
                  aria-label={showLocalPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f1f3d]"
                >
                  {showLocalPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-slate-500">
                  Password didaftarkan langsung ke Firebase Authentication (tidak disimpan di browser/database). Kosongkan jika memakai Reset Password atau Google.
                </span>
                <div className="flex gap-2 shrink-0">
                  {editingLocalId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLocalId(null);
                        setLocalName('');
                        setLocalEmail('');
                        setLocalSubject('');
                        setLocalUsername('');
                        setLocalPassword('');
                        setShowLocalPassword(false);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-200 text-slate-700 font-bold"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingLocal}
                    className="px-5 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#172e59] text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {savingLocal ? (
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    ) : (
                      <Plus className="w-4 h-4 text-amber-400" />
                    )}
                    <span>{editingLocalId ? 'Simpan' : 'Tambah Akun'}</span>
                  </button>
                </div>
              </div>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#0f1f3d] text-white">
                  <tr>
                    <th className="px-4 py-3">Nama &amp; Email</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Mapel / Tugas</th>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Password</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {localTeachers.map((t) => {
                    const effectiveUsername =
                      t.username || t.email.split('@')[0] || '-';
                    const isSelfAccount =
                      Boolean(activeAdminEmail) && t.email.toLowerCase() === activeAdminEmail;
                    return (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#0f1f3d]">{t.name}</div>
                        <div className="text-[11px] text-slate-500">{t.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            t.role === 'Admin' || t.role === 'Administrator'
                              ? 'bg-[#0f1f3d] text-amber-300'
                              : t.role === 'Wali Kelas'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-sky-100 text-sky-900'
                          }`}
                        >
                          {t.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">{t.subjectName}</td>
                      <td className="px-4 py-3 font-mono font-bold text-[#0f1f3d]">
                        {effectiveUsername}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <span className="font-mono text-slate-500 tracking-wider">••••••••</span>
                          {isSelfAccount && onOpenAccountSecurity ? (
                            <button
                              type="button"
                              onClick={onOpenAccountSecurity}
                              className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-[10px] font-bold"
                            >
                              Ubah
                            </button>
                          ) : t.email.includes('@') ? (
                            <button
                              type="button"
                              onClick={() => void handleSendResetPassword(t.email, t.name)}
                              className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-[10px] font-bold"
                            >
                              Reset
                            </button>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleSendResetPassword(t.email, t.name)}
                          title="Kirim Email Ubah / Reset Password"
                          className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 inline-flex align-middle"
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingLocalId(t.id);
                            setLocalName(t.name);
                            setLocalEmail(t.email);
                            setLocalRole(t.role);
                            setLocalSubject(t.subjectName);
                            setLocalUsername(effectiveUsername);
                            setLocalPassword('');
                            setShowLocalPassword(false);
                          }}
                          title="Edit Akun, Username & Password"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 inline-flex align-middle"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            setDeleteTarget({
                              title: 'Hapus Akun Guru/Admin',
                              message: `Hapus akun "${t.name}" dari daftar pengguna portal?`,
                              onConfirm: () => {
                                onUpdateLocalTeachers(
                                  sanitizeTeachersForStorage(
                                    localTeachers.filter((x) => x.id !== t.id)
                                  )
                                );
                                setToast({
                                  type: 'success',
                                  message: `Akun ${t.name} dihapus.`,
                                });
                              },
                            })
                          }
                          title="Hapus Akun"
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 inline-flex align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'cloud_rbac' && (
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden p-6 space-y-6">
          {!isVerifiedStaff || !firebaseUser || !school ? (
            <div className="py-10 text-center space-y-4">
              <ShieldCheck className="w-12 h-12 text-amber-500 mx-auto" />
              <div>
                <h3 className="text-base font-bold text-[#0f1f3d]">
                  Hubungkan Akun Google Admin untuk Kelola RBAC Cloud
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Pengaturan peran Admin, Guru, dan Wali Kelas di Cloud Firestore memerlukan sesi Google terverifikasi.
                </p>
              </div>
              <button
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="px-5 py-2.5 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold inline-flex items-center gap-2"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                ) : (
                  <LogIn className="w-4 h-4 text-amber-400" />
                )}
                <span>Masuk dengan Google</span>
              </button>
            </div>
          ) : (
            <>
              {/* Registered Staff Allowlist (/staffRegistry) */}
              {isActualAdmin && (
                <div className="space-y-4 pb-6 border-b border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#0f1f3d] flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-amber-500" />
                        <span>
                          Daftar Akun Staf & Guru Terdaftar (Izin Masuk Staf · Kecuali Admin)
                        </span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Hanya email Google berstatus <strong>Aktif</strong> di daftar ini yang dapat login lewat tombol <em>Masuk Staf (Admin / Guru)</em>, kecuali Admin utama (<strong>{BOOTSTRAPPED_ADMIN_EMAIL}</strong>).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleForceSyncAccess}
                      disabled={syncingAccess}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0f1f3d] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      {syncingAccess ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                      )}
                      <span>Sinkronkan Izin Dokumen</span>
                    </button>
                  </div>

                  {/* Admin Exempt Notice */}
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-amber-950">
                      <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        <strong>Admin Utama (Pengecualian Permanen):</strong>{' '}
                        <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
                          {BOOTSTRAPPED_ADMIN_EMAIL}
                        </code>
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#0f1f3d] text-amber-300 text-[10px] font-extrabold uppercase shrink-0">
                      Selalu Diizinkan
                    </span>
                  </div>

                  {/* Add / Edit Registered Staff Email Form */}
                  <form
                    onSubmit={handleAddStaffRegistry}
                    className="space-y-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                      <input
                        type="email"
                        placeholder="Email Google / Login Staf *"
                        value={regEmail}
                        disabled={Boolean(editingRegistryEmail)}
                        onChange={(e) => setRegEmail(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none disabled:bg-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="Nama Lengkap & Gelar *"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none"
                      />
                      <div className="relative">
                        <input
                          type={showRegPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Password (Min. 8 Kar)"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 bg-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword((p) => !p)}
                          aria-label={showRegPassword ? 'Sembunyikan password' : 'Lihat password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f1f3d]"
                        >
                          {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <select
                        value={regRole}
                        onChange={(e) =>
                          setRegRole(e.target.value as 'guru' | 'wali_kelas')
                        }
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold outline-none"
                      >
                        <option value="guru">Guru Mapel</option>
                        <option value="wali_kelas">Wali Kelas</option>
                      </select>
                      <div className="flex gap-1.5">
                        {editingRegistryEmail && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRegistryEmail(null);
                              setRegEmail('');
                              setRegName('');
                              setRegPassword('');
                              setShowRegPassword(false);
                              setRegClassIds([]);
                              setRegSubjectIds([]);
                              setRegHomeroomClassId('');
                            }}
                            className="px-3 py-2 rounded-xl bg-slate-200 text-slate-700 font-bold"
                          >
                            Batal
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={savingRegistry}
                          className="flex-1 px-4 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#172e59] text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          {savingRegistry ? (
                            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                          ) : (
                            <Plus className="w-4 h-4 text-amber-400" />
                          )}
                          <span>{editingRegistryEmail ? 'Simpan Scope' : 'Daftarkan Staf'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Explicit Least-Privilege Class & Subject Scope */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                      <div>
                        <div className="text-[11px] font-bold text-[#0f1f3d] mb-1.5">
                          Kelas yang Diampu ({regClassIds.length} dipilih):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {cloudClasses.map((c) => (
                            <label
                              key={c.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer text-[11px] font-semibold ${
                                regClassIds.includes(c.id)
                                  ? 'bg-[#0f1f3d] text-white border-[#0f1f3d]'
                                  : 'bg-white text-slate-700 border-slate-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={regClassIds.includes(c.id)}
                                onChange={() =>
                                  setRegClassIds((prev) => toggleSelection(prev, c.id))
                                }
                                className="sr-only"
                              />
                              <span>Kelas {c.name}</span>
                            </label>
                          ))}
                        </div>
                        {regRole === 'wali_kelas' && (
                          <div className="mt-2">
                            <label className="block text-[11px] font-bold text-amber-800 mb-1">
                              Kelas Perwalian Khusus (Wali Kelas):
                            </label>
                            <select
                              value={regHomeroomClassId}
                              onChange={(e) => setRegHomeroomClassId(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold outline-none"
                            >
                              <option value="">-- Pilih Kelas Perwalian --</option>
                              {cloudClasses.map((c) => (
                                <option key={c.id} value={c.id}>
                                  Kelas {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-[11px] font-bold text-[#0f1f3d] mb-1.5">
                          Mata Pelajaran yang Diampu ({regSubjectIds.length} dipilih):
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                          {cloudSubjects.map((s) => (
                            <label
                              key={s.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer text-[11px] font-semibold ${
                                regSubjectIds.includes(s.id)
                                  ? 'bg-sky-700 text-white border-sky-700'
                                  : 'bg-white text-slate-700 border-slate-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={regSubjectIds.includes(s.id)}
                                onChange={() =>
                                  setRegSubjectIds((prev) => toggleSelection(prev, s.id))
                                }
                                className="sr-only"
                              />
                              <span>{s.name}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  </form>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#0f1f3d] text-white">
                        <tr>
                          <th className="px-4 py-2.5">Nama &amp; Username</th>
                          <th className="px-4 py-2.5">Email Terdaftar</th>
                          <th className="px-4 py-2.5">Peran &amp; Scope</th>
                          <th className="px-4 py-2.5">Password</th>
                          <th className="px-4 py-2.5">Status Akun</th>
                          <th className="px-4 py-2.5 text-right">Izin Masuk &amp; Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {staffRegistry.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-5 text-center text-slate-400"
                            >
                              Belum ada staf/guru non-admin yang didaftarkan.
                            </td>
                          </tr>
                        ) : (
                          staffRegistry.map((entry) => (
                            <tr key={entry.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5">
                                <div className="font-bold text-[#0f1f3d]">
                                  {entry.displayName}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  Username: {entry.email.split('@')[0] || '-'}
                                </div>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-700">
                                {entry.email}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="uppercase font-bold text-amber-700">
                                  {entry.role.replace('_', ' ')}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {(entry.assignedClassIds || []).length} kelas · {(entry.assignedSubjectIds || []).length} mapel
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-2 whitespace-nowrap">
                                  <span className="font-mono text-slate-500 tracking-wider">••••••••</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleSendResetPassword(entry.email, entry.displayName)
                                    }
                                    className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-[10px] font-bold"
                                  >
                                    Reset
                                  </button>
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                {entry.activatedUid ? (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                    Sudah Aktivasi Login
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                                    Menunggu Login Pertama
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleSendResetPassword(entry.email, entry.displayName)
                                  }
                                  title="Kirim Email Reset Password"
                                  className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 inline-flex align-middle"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingRegistryEmail(entry.email);
                                    setRegEmail(entry.email);
                                    setRegName(entry.displayName);
                                    setRegPassword('');
                                    setShowRegPassword(false);
                                    setRegRole(entry.role === 'wali_kelas' ? 'wali_kelas' : 'guru');
                                    setRegClassIds(entry.assignedClassIds || []);
                                    setRegSubjectIds(entry.assignedSubjectIds || []);
                                    setRegHomeroomClassId(entry.homeroomClassId || '');
                                  }}
                                  title="Edit Akun & Scope Kelas/Mapel"
                                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 inline-flex align-middle"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleRegistryStatus(entry)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                    entry.status === 'Aktif'
                                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                      : 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                                  }`}
                                >
                                  {entry.status}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      title: 'Cabut Izin Masuk Staf',
                                      message: `Hapus ${entry.email} dari daftar Staf Terdaftar? Akun tersebut tidak akan bisa masuk lagi.`,
                                      onConfirm: async () => {
                                        await removeStaffRegistryEntry(entry.id, school);
                                        setToast({
                                          type: 'success',
                                          message: `Izin masuk ${entry.email} dicabut.`,
                                        });
                                      },
                                    })
                                  }
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 inline-flex align-middle"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Cloud Auth Users RBAC Table */}
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-[#0f1f3d]">
                  Akun Google yang Pernah Login di Sekolah ({school.name})
                </h3>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#0f1f3d] text-white">
                      <tr>
                        <th className="px-4 py-3">Nama Pengguna</th>
                        <th className="px-4 py-3">Email Google</th>
                        <th className="px-4 py-3">Peran RBAC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cloudUsers.map((u) => (
                        <tr key={u.uid} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-bold text-[#0f1f3d]">
                            {u.displayName}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{u.email}</td>
                          <td className="px-4 py-3">
                            <select
                              value={u.role}
                              disabled={u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()}
                              onChange={(e) =>
                                handleChangeCloudUserRole(
                                  u,
                                  e.target.value as GradingRole
                                )
                              }
                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold outline-none disabled:bg-slate-100"
                            >
                              <option value="admin">Admin</option>
                              <option value="guru">Guru</option>
                              <option value="wali_kelas">Wali Kelas</option>
                              <option value="siswa">Siswa</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Cloud Teachers Directory */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <h3 className="text-sm font-extrabold text-[#0f1f3d]">
                  Direktori Guru &amp; Admin Firestore ({cloudTeachers.length})
                </h3>
                <form
                  onSubmit={handleSaveCloudTeacher}
                  className="space-y-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                    <input
                      type="text"
                      placeholder="Nama Lengkap *"
                      value={cTchName}
                      onChange={(e) => setCTchName(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none"
                    />
                    <input
                      type="email"
                      placeholder="Email Akun *"
                      value={cTchEmail}
                      onChange={(e) => setCTchEmail(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none"
                    />
                    <div className="relative">
                      <input
                        type={showCTchPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Password (Min. 8 Kar)"
                        value={cTchPassword}
                        onChange={(e) => setCTchPassword(e.target.value)}
                        className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 bg-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCTchPassword((p) => !p)}
                        aria-label={showCTchPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f1f3d]"
                      >
                        {showCTchPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <select
                      value={cTchRole}
                      onChange={(e) => setCTchRole(e.target.value as GradingRole)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold outline-none"
                    >
                      <option value="guru">Guru</option>
                      <option value="wali_kelas">Wali Kelas</option>
                      <option value="admin">Admin</option>
                    </select>
                    <div className="flex gap-1.5">
                      {cTchEditId && (
                        <button
                          type="button"
                          onClick={() => {
                            setCTchEditId(null);
                            setCTchName('');
                            setCTchEmail('');
                            setCTchPassword('');
                            setShowCTchPassword(false);
                            setCTchClassIds([]);
                            setCTchSubjectIds([]);
                            setCTchHomeroomClassId('');
                          }}
                          className="px-3 py-2 rounded-xl bg-slate-200 text-slate-700 font-bold"
                        >
                          Batal
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={savingCloudTeacher}
                        className="flex-1 px-4 py-2 rounded-xl bg-[#0f1f3d] text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        {savingCloudTeacher ? (
                          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                        ) : (
                          <Plus className="w-4 h-4 text-amber-400" />
                        )}
                        <span>{cTchEditId ? 'Update' : 'Tambah'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                    <div>
                      <div className="text-[11px] font-bold text-[#0f1f3d] mb-1">
                        Kelas Ampuan ({cTchClassIds.length}):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {cloudClasses.map((c) => (
                          <label
                            key={c.id}
                            className={`inline-flex items-center px-2 py-0.5 rounded-lg border cursor-pointer text-[11px] font-semibold ${
                              cTchClassIds.includes(c.id)
                                ? 'bg-[#0f1f3d] text-white border-[#0f1f3d]'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={cTchClassIds.includes(c.id)}
                              onChange={() =>
                                setCTchClassIds((prev) => toggleSelection(prev, c.id))
                              }
                              className="sr-only"
                            />
                            <span>Kelas {c.name}</span>
                          </label>
                        ))}
                      </div>
                      {cTchRole === 'wali_kelas' && (
                        <select
                          value={cTchHomeroomClassId}
                          onChange={(e) => setCTchHomeroomClassId(e.target.value)}
                          className="mt-2 px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs font-bold outline-none"
                        >
                          <option value="">-- Kelas Perwalian --</option>
                          {cloudClasses.map((c) => (
                            <option key={c.id} value={c.id}>
                              Kelas {c.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <div className="text-[11px] font-bold text-[#0f1f3d] mb-1">
                        Mata Pelajaran ({cTchSubjectIds.length}):
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                        {cloudSubjects.map((s) => (
                          <label
                            key={s.id}
                            className={`inline-flex items-center px-2 py-0.5 rounded-lg border cursor-pointer text-[11px] font-semibold ${
                              cTchSubjectIds.includes(s.id)
                                ? 'bg-sky-700 text-white border-sky-700'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={cTchSubjectIds.includes(s.id)}
                              onChange={() =>
                                setCTchSubjectIds((prev) => toggleSelection(prev, s.id))
                              }
                              className="sr-only"
                            />
                            <span>{s.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </form>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#0f1f3d] text-white">
                      <tr>
                        <th className="px-4 py-2.5">Nama &amp; Email</th>
                        <th className="px-4 py-2.5">Username</th>
                        <th className="px-4 py-2.5">Peran</th>
                        <th className="px-4 py-2.5">Password</th>
                        <th className="px-4 py-2.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cloudTeachers.map((ct) => {
                        const isSelfCloud =
                          Boolean(activeAdminEmail) &&
                          (ct.email || '').toLowerCase() === activeAdminEmail;
                        return (
                        <tr key={ct.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5">
                            <div className="font-bold text-[#0f1f3d]">{ct.name}</div>
                            <div className="text-[11px] text-slate-500">{ct.email || '-'}</div>
                          </td>
                          <td className="px-4 py-2.5 font-mono font-bold text-[#0f1f3d]">
                            {ct.email ? ct.email.split('@')[0] : '-'}
                          </td>
                          <td className="px-4 py-2.5 uppercase font-bold text-amber-700">
                            {ct.role.replace('_', ' ')}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <span className="font-mono text-slate-500 tracking-wider">••••••••</span>
                              {isSelfCloud && onOpenAccountSecurity ? (
                                <button
                                  type="button"
                                  onClick={onOpenAccountSecurity}
                                  className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-[10px] font-bold"
                                >
                                  Ubah
                                </button>
                              ) : ct.email && ct.email.includes('@') ? (
                                <button
                                  type="button"
                                  onClick={() => void handleSendResetPassword(ct.email || '', ct.name)}
                                  className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-[10px] font-bold"
                                >
                                  Reset
                                </button>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                            {ct.email && ct.email.includes('@') && (
                              <button
                                type="button"
                                onClick={() => void handleSendResetPassword(ct.email || '', ct.name)}
                                title="Kirim Email Reset Password"
                                className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 inline-flex align-middle"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setCTchEditId(ct.id);
                                setCTchName(ct.name);
                                setCTchEmail(ct.email || '');
                                setCTchPassword('');
                                setShowCTchPassword(false);
                                setCTchRole(ct.role);
                                setCTchClassIds(ct.classIds || []);
                                setCTchSubjectIds(ct.subjectIds || []);
                                setCTchHomeroomClassId(ct.homeroomClassId || '');
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 inline-flex align-middle"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus Guru Cloud',
                                  message: `Hapus ${ct.name} dari Cloud Firestore?`,
                                  onConfirm: async () => {
                                    await removeDocumentById('teachers', ct.id);
                                    setToast({
                                      type: 'success',
                                      message: 'Guru Cloud dihapus.',
                                    });
                                  },
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 inline-flex align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border-t-4 border-rose-500">
            <h3 className="text-base font-extrabold text-[#0f1f3d]">
              {deleteTarget.title}
            </h3>
            <p className="text-xs text-slate-600">{deleteTarget.message}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  await deleteTarget.onConfirm();
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-3 text-xs font-bold ${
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
          <span>{toast.message}</span>
        </div>
      )}

      <AppCheckStatusModal
        isOpen={showAppCheckModal}
        onClose={() => setShowAppCheckModal(false)}
      />
    </div>
  );
};
