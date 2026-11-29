import React, { useEffect, useMemo, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  LogIn,
  Mail,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  XCircle,
  Loader2,
} from 'lucide-react';
import { Student, TeacherAccount } from '../../types';
import { auth } from '../../firebase';
import { exportAccountsToExcel } from '../../utils/excelHelper';
import { sanitizeImageUrl } from '../../utils/googleDrive';
import {
  normalizeUsername,
  sanitizeStudentsForStorage,
  sanitizeTeachersForStorage,
} from '../../utils/storage';
import { sound } from '../../utils/audio';
import { useFirestoreSync } from '../../context/FirestoreSyncContext';

interface EduMerdekaAccountsViewProps {
  teachers: TeacherAccount[];
  students: Student[];
  onUpdateTeachers: (updated: TeacherAccount[]) => void;
  onUpdateStudents: (updated: Student[]) => void;
  onOpenAccountSecurity?: () => void;
}

const CLASS_OPTIONS = [
  'Kelas VII-A',
  'Kelas VII-B',
  'Kelas VII-C',
  'Kelas VIII-A',
  'Kelas VIII-B',
  'Kelas VIII-C',
  'Kelas IX-A',
  'Kelas IX-B',
  'Kelas IX-C',
];

export const EduMerdekaAccountsView: React.FC<EduMerdekaAccountsViewProps> = ({
  teachers,
  students,
  onUpdateTeachers,
  onUpdateStudents,
  onOpenAccountSecurity,
}) => {
  const { authReady, firebaseUser, isBootAdmin, userAccount, signingIn, signInWithGoogle } =
    useFirestoreSync();
  const isActualAdmin = Boolean(
    firebaseUser && !firebaseUser.isAnonymous && (isBootAdmin || userAccount?.role === 'admin')
  );

  const [activeTab, setActiveTab] = useState<'staff' | 'students'>('staff');
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');

  // Form states for Admin & Guru
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [tName, setTName] = useState('');
  const [tNip, setTNip] = useState('');
  const [tRole, setTRole] = useState<TeacherAccount['role']>('Guru Mata Pelajaran');
  const [tSubject, setTSubject] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tUsername, setTUsername] = useState('');

  // Form states for Siswa Fase D
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [sName, setSName] = useState('');
  const [sNisn, setSNisn] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sClassGroup, setSClassGroup] = useState('Kelas VII-A');
  const [sGender, setSGender] = useState<'L' | 'P'>('L');
  const [sUsername, setSUsername] = useState('');

  // Feedback UI
  const [deleteTarget, setDeleteTarget] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const resetTeacherForm = () => {
    setEditingTeacherId(null);
    setTName('');
    setTNip('');
    setTRole('Guru Mata Pelajaran');
    setTSubject('');
    setTEmail('');
    setTUsername('');
  };

  const resetStudentForm = () => {
    setEditingStudentId(null);
    setSName('');
    setSNisn('');
    setSEmail('');
    setSClassGroup('Kelas VII-A');
    setSGender('L');
    setSUsername('');
  };

  const handleSendPasswordReset = async (email: string, name: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setToast({
        type: 'error',
        message: `Akun ${name} belum memiliki alamat email Firebase Auth yang valid.`,
      });
      sound.playWrong();
      return;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      sound.playCorrect();
      setToast({
        type: 'success',
        message: `Tautan ubah/reset password dikirim ke ${cleanEmail} (${name}).`,
      });
    } catch {
      sound.playWrong();
      setToast({
        type: 'error',
        message: `Gagal mengirim reset password ke ${cleanEmail}. Pastikan email terdaftar di Firebase Authentication.`,
      });
    }
  };

  const handleSaveTeacherAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isActualAdmin) return;
    if (!tName.trim() || (!tUsername.trim() && !tEmail.trim())) {
      setToast({ type: 'error', message: 'Nama lengkap dan Username atau Email wajib diisi.' });
      sound.playWrong();
      return;
    }

    const cleanUsername =
      normalizeUsername(tUsername) || tEmail.trim().split('@')[0] || 'staff';

    const duplicate = teachers.find(
      (t) =>
        t.id !== editingTeacherId &&
        (t.username || t.email.split('@')[0]).toLowerCase() === cleanUsername.toLowerCase()
    );
    if (duplicate) {
      setToast({
        type: 'error',
        message: `Username "${cleanUsername}" sudah dipakai oleh ${duplicate.name}.`,
      });
      sound.playWrong();
      return;
    }

    const existing = teachers.find((t) => t.id === editingTeacherId);
    const subjText = tSubject.trim() || 'Guru Mata Pelajaran';
    const cleanEmail = (tEmail.trim() || `${cleanUsername}@guru.smp.belajar.id`).toLowerCase();

    const nextTeacher: TeacherAccount = {
      id: editingTeacherId || `tch-${Date.now()}`,
      nip: tNip.trim() || existing?.nip || '-',
      name: tName.trim(),
      email: cleanEmail,
      username: cleanUsername,
      subjectCode: existing?.subjectCode || subjText.slice(0, 5).toUpperCase(),
      subjectName: subjText,
      role: tRole,
      schoolName: existing?.schoolName || 'SMP Negeri 1 Merdeka Belajar',
      avatar:
        sanitizeImageUrl(existing?.avatar) ||
        'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80',
      phone: existing?.phone || '-',
      status: existing?.status || 'Aktif',
    };

    if (editingTeacherId) {
      onUpdateTeachers(
        sanitizeTeachersForStorage(
          teachers.map((t) => (t.id === editingTeacherId ? nextTeacher : t))
        )
      );
      setToast({
        type: 'success',
        message: `Akun ${nextTeacher.name} (${cleanEmail}) diperbarui.`,
      });
    } else {
      onUpdateTeachers(sanitizeTeachersForStorage([...teachers, nextTeacher]));
      setToast({
        type: 'success',
        message: `Akun EduMerdeka baru untuk ${nextTeacher.name} ditambahkan.`,
      });
    }

    sound.playCorrect();
    resetTeacherForm();
  };

  const handleSaveStudentAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isActualAdmin) return;
    if (!sName.trim() || !sNisn.trim()) {
      setToast({ type: 'error', message: 'Nama lengkap dan NISN siswa wajib diisi.' });
      sound.playWrong();
      return;
    }

    const cleanUsername = sUsername.trim() || sNisn.trim();
    const cleanEmail = sEmail.trim().toLowerCase();

    const duplicate = students.find(
      (s) =>
        s.id !== editingStudentId &&
        ((s.username || s.nisn).toLowerCase() === cleanUsername.toLowerCase() ||
          s.nisn.trim() === sNisn.trim())
    );
    if (duplicate) {
      setToast({
        type: 'error',
        message: `NISN atau Username "${cleanUsername}" sudah digunakan oleh ${duplicate.name}.`,
      });
      sound.playWrong();
      return;
    }

    const existing = students.find((s) => s.id === editingStudentId);

    const nextStudent: Student = {
      id: editingStudentId || `std-${Date.now()}`,
      nisn: sNisn.trim(),
      name: sName.trim(),
      username: cleanUsername,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      gender: sGender,
      classGroup: sClassGroup.trim() || 'Kelas VII-A',
      schoolName: existing?.schoolName || 'SMP Negeri 1 Merdeka Belajar',
      avatar:
        sanitizeImageUrl(existing?.avatar) ||
        `https://images.unsplash.com/photo-${
          sGender === 'P' ? '1534528741775-53994a69daeb' : '1539571696357-5a69c17a67c6'
        }?auto=format&fit=crop&w=150&q=80`,
      xp: existing?.xp ?? 200,
      level: existing?.level ?? 1,
      streakDays: existing?.streakDays ?? 1,
      badges: existing?.badges ?? ['badge-explorer'],
      completedTpIds: existing?.completedTpIds ?? [],
      grades: existing?.grades ?? {},
    };

    if (editingStudentId) {
      onUpdateStudents(
        sanitizeStudentsForStorage(
          students.map((s) => (s.id === editingStudentId ? nextStudent : s))
        )
      );
      setToast({
        type: 'success',
        message: `Akun siswa ${nextStudent.name} diperbarui.`,
      });
    } else {
      onUpdateStudents(sanitizeStudentsForStorage([...students, nextStudent]));
      setToast({
        type: 'success',
        message: `Akun siswa EduMerdeka Fase D untuk ${nextStudent.name} ditambahkan.`,
      });
    }

    sound.playCorrect();
    resetStudentForm();
  };

  const availableClasses = useMemo(() => {
    const set = new Set<string>(CLASS_OPTIONS);
    students.forEach((s) => {
      if (s.classGroup) set.add(s.classGroup);
    });
    return Array.from(set);
  }, [students]);

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.nip.toLowerCase().includes(q) ||
        (t.username || '').toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.role.toLowerCase().includes(q) ||
        t.subjectName.toLowerCase().includes(q)
    );
  }, [teachers, searchQuery]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchClass = classFilter === 'ALL' || s.classGroup === classFilter;
      if (!matchClass) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        (s.username || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        s.classGroup.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, classFilter]);

  if (authReady && !isActualAdmin) {
    return (
      <div className="max-w-3xl mx-auto embossed-surface rounded-3xl p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl embossed-raised flex items-center justify-center mx-auto text-amber-300">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-white">Akses Khusus Administrator</h2>
        <p className="text-xs sm:text-sm text-sky-100/85 max-w-lg mx-auto leading-relaxed">
          Halaman Manajemen Akun EduMerdeka SMP Fase D hanya dapat diakses oleh Administrator terautentikasi.
        </p>
        {(!firebaseUser || firebaseUser.isAnonymous) && (
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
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
    <div className="space-y-6 text-slate-50 max-w-6xl mx-auto">
      {/* Top 3D Blue Glassmorphism Hero */}
      <section className="embossed-surface rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-amber-400/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl embossed-raised text-amber-300 flex items-center justify-center shrink-0">
              <KeyRound className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300 block">
                MENU SETTING · MANAJEMEN IDENTITAS AKUN
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1 tracking-tight">
                Akun EduMerdeka SMP Fase D
              </h1>
              <p className="text-xs sm:text-sm text-sky-100/85 mt-1 leading-relaxed max-w-2xl">
                Kelola <strong className="text-white">Email Login, Username, dan Identitas</strong> untuk seluruh akun{' '}
                <span className="text-amber-200 font-semibold">Admin, Guru, dan Siswa SMP Fase D</span>. Autentikasi &amp; kata sandi dikelola aman melalui Firebase Authentication.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenAccountSecurity && (
              <button
                type="button"
                onClick={onOpenAccountSecurity}
                className="embossed-btn px-4 py-2.5 rounded-2xl text-amber-200 hover:text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-amber-300" />
                <span>Ubah Password / Username Saya</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                exportAccountsToExcel(teachers, students);
                setToast({
                  type: 'success',
                  message: 'Daftar identitas akun berhasil diexport ke Excel (tanpa data kata sandi).',
                });
              }}
              className="embossed-btn px-4 py-2.5 rounded-2xl text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        {/* Summary Stats & Role Tab Switcher */}
        <div className="relative z-10 mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-5 border-t border-sky-200/20">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('staff');
                setSearchQuery('');
              }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'staff'
                  ? 'embossed-raised text-white'
                  : 'bg-white/10 text-sky-100/85 hover:bg-white/15'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              <span>Admin &amp; Guru ({teachers.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('students');
                setSearchQuery('');
              }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'students'
                  ? 'embossed-raised text-white'
                  : 'bg-white/10 text-sky-100/85 hover:bg-white/15'
              }`}
            >
              <UserCheck className="w-4 h-4 text-sky-200" />
              <span>Siswa SMP Fase D ({students.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {activeTab === 'students' && (
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter Kelas Siswa"
                className="px-3 py-2 rounded-xl embossed-well text-xs font-semibold text-white outline-none"
              >
                <option value="ALL" className="bg-slate-900 text-white">
                  Semua Kelas
                </option>
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls} className="bg-slate-900 text-white">
                    {cls}
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-sky-200/75 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'staff'
                    ? 'Cari nama, NIP, atau email...'
                    : 'Cari nama, NISN, atau email...'
                }
                className="w-full pl-8 pr-3 py-2 rounded-xl embossed-well text-xs text-white placeholder:text-sky-200/55 outline-none focus:ring-2 focus:ring-sky-300/40"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Card */}
      {activeTab === 'staff' ? (
        <section className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden text-slate-800">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0f1f3d]">
              <GraduationCap className="w-4 h-4 text-amber-500" />
              <span>Daftar Akun Admin &amp; Guru EduMerdeka SMP Fase D</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              Menampilkan {filteredTeachers.length} dari {teachers.length} akun
            </span>
          </div>

          <div className="p-6 space-y-6">
            {/* Form Tambah / Edit Akun Admin & Guru */}
            <form
              onSubmit={handleSaveTeacherAccount}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0f1f3d] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                  <span>
                    {editingTeacherId
                      ? 'Edit Identitas & Email Login Admin/Guru'
                      : 'Tambah Akun EduMerdeka (Admin / Guru)'}
                  </span>
                </h2>
                {editingTeacherId && (
                  <button
                    type="button"
                    onClick={resetTeacherForm}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Nama Lengkap &amp; Gelar *
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Budi Santoso, S.Pd."
                    value={tName}
                    onChange={(e) => setTName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    NIP / NUPTK (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: 19850101 201001 1 001"
                    value={tNip}
                    onChange={(e) => setTNip(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">Peran Akun</label>
                  <select
                    value={tRole}
                    onChange={(e) => setTRole(e.target.value as TeacherAccount['role'])}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold outline-none focus:border-sky-500"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Administrator">Administrator</option>
                    <option value="Guru Mata Pelajaran">Guru Mata Pelajaran</option>
                    <option value="Wali Kelas">Wali Kelas</option>
                    <option value="Kepala Sekolah">Kepala Sekolah</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Mata Pelajaran / Tugas
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Matematika / IPA"
                    value={tSubject}
                    onChange={(e) => setTSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-600">
                    Email Login Firebase Auth *
                  </label>
                  <input
                    type="email"
                    placeholder="nama@guru.smp.belajar.id"
                    value={tEmail}
                    onChange={(e) => setTEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Username Login *
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: budi.santoso"
                    value={tUsername}
                    onChange={(e) => setTUsername(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full px-4 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#172e59] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-amber-400" />
                    <span>{editingTeacherId ? 'Simpan Perubahan' : 'Tambah Akun'}</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Table Akun Admin & Guru */}
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#0f1f3d] text-white">
                  <tr>
                    <th className="px-4 py-3">Nama &amp; Email</th>
                    <th className="px-4 py-3">NIP</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Autentikasi</th>
                    <th className="px-4 py-3 text-right">Aksi &amp; Reset Password</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTeachers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Tidak ada akun Admin/Guru yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredTeachers.map((t) => {
                      const effectiveUsername =
                        t.username || t.email.split('@')[0];

                      return (
                        <tr key={t.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-bold text-[#0f1f3d]">{t.name}</div>
                            <div className="text-[11px] text-slate-500">{t.email}</div>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                            {t.nip}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase whitespace-nowrap ${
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
                          <td className="px-4 py-3">
                            <code className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono font-bold text-[#0f1f3d]">
                              {effectiveUsername}
                            </code>
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                              Firebase Auth
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void handleSendPasswordReset(t.email, t.name)}
                              title="Kirim Email Ubah / Reset Password"
                              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 inline-flex align-middle"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTeacherId(t.id);
                                setTName(t.name);
                                setTNip(t.nip);
                                setTRole(t.role);
                                setTSubject(t.subjectName);
                                setTEmail(t.email);
                                setTUsername(effectiveUsername);
                              }}
                              title="Edit NIP, Username & Email"
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 inline-flex align-middle"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus Akun EduMerdeka',
                                  message: `Hapus akun "${t.name}" (${t.email}) dari daftar EduMerdeka SMP Fase D?`,
                                  onConfirm: () => {
                                    onUpdateTeachers(teachers.filter((item) => item.id !== t.id));
                                    if (editingTeacherId === t.id) resetTeacherForm();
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
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden text-slate-800">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0f1f3d]">
              <Users className="w-4 h-4 text-sky-600" />
              <span>Daftar Akun Siswa EduMerdeka SMP Fase D (Kelas VII - IX)</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              Menampilkan {filteredStudents.length} dari {students.length} siswa
            </span>
          </div>

          <div className="p-6 space-y-6">
            {/* Form Tambah / Edit Akun Siswa */}
            <form
              onSubmit={handleSaveStudentAccount}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0f1f3d] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-sky-600" />
                  <span>
                    {editingStudentId
                      ? 'Edit Identitas & Email Login Siswa Fase D'
                      : 'Tambah Akun Siswa EduMerdeka SMP Fase D'}
                  </span>
                </h2>
                {editingStudentId && (
                  <button
                    type="button"
                    onClick={resetStudentForm}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Nama Lengkap Siswa *
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Nadia Az-Zahra"
                    value={sName}
                    onChange={(e) => setSName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">NISN Siswa *</label>
                  <input
                    type="text"
                    placeholder="Contoh: 0089123406"
                    value={sNisn}
                    onChange={(e) => setSNisn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Kelas Rombel (Fase D)
                  </label>
                  <select
                    value={sClassGroup}
                    onChange={(e) => setSClassGroup(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold outline-none focus:border-sky-500"
                  >
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">Jenis Kelamin</label>
                  <select
                    value={sGender}
                    onChange={(e) => setSGender(e.target.value as 'L' | 'P')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold outline-none focus:border-sky-500"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-600">
                    Email Login Siswa (Google / Firebase Auth)
                  </label>
                  <input
                    type="email"
                    placeholder="siswa@smp.belajar.id"
                    value={sEmail}
                    onChange={(e) => setSEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Username Identitas *
                  </label>
                  <input
                    type="text"
                    placeholder="Default: NISN"
                    value={sUsername}
                    onChange={(e) => setSUsername(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full px-4 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#172e59] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-amber-400" />
                    <span>
                      {editingStudentId ? 'Simpan Perubahan' : 'Tambah Siswa'}
                    </span>
                  </button>
                </div>
              </div>
            </form>

            {/* Table Akun Siswa */}
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#0f1f3d] text-white">
                  <tr>
                    <th className="px-4 py-3">Nama Siswa</th>
                    <th className="px-4 py-3">NISN</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Email Login</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Tidak ada akun siswa EduMerdeka Fase D yang cocok.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const effectiveUsername = s.username || s.nisn;

                      return (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-bold text-[#0f1f3d]">{s.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {s.gender === 'P' ? 'Perempuan' : 'Laki-laki'} · Lv.{s.level}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600">{s.nisn}</td>
                          <td className="px-4 py-3">
                            <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[10px] font-bold">
                              {s.classGroup}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <code className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono font-bold text-[#0f1f3d]">
                              {effectiveUsername}
                            </code>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600">
                            {s.email || <span className="text-slate-400 italic">Belum diatur</span>}
                          </td>
                          <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                            {s.email && (
                              <button
                                type="button"
                                onClick={() => void handleSendPasswordReset(s.email || '', s.name)}
                                title="Kirim Email Reset Password Siswa"
                                className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 inline-flex align-middle"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStudentId(s.id);
                                setSName(s.name);
                                setSNisn(s.nisn);
                                setSEmail(s.email || '');
                                setSClassGroup(s.classGroup);
                                setSGender(s.gender);
                                setSUsername(effectiveUsername);
                              }}
                              title="Edit Identitas & Email"
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 inline-flex align-middle"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus Akun Siswa Fase D',
                                  message: `Hapus akun "${s.name}" (Username: ${effectiveUsername})?`,
                                  onConfirm: () => {
                                    onUpdateStudents(students.filter((item) => item.id !== s.id));
                                    if (editingStudentId === s.id) resetStudentForm();
                                    setToast({
                                      type: 'success',
                                      message: `Akun siswa ${s.name} dihapus.`,
                                    });
                                  },
                                })
                              }
                              title="Hapus Akun Siswa"
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 inline-flex align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border-t-4 border-rose-500 text-slate-800">
            <h3 className="text-base font-extrabold text-[#0f1f3d]">{deleteTarget.title}</h3>
            <p className="text-xs text-slate-600">{deleteTarget.message}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteTarget.onConfirm();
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
    </div>
  );
};
