/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Subject, Student, TeacherAccount } from './types';
import {
  loadStoredSubjects,
  saveStoredSubjects,
  loadStoredStudents,
  saveStoredStudents,
  loadStoredTeachers,
  saveStoredTeachers,
  normalizeUsername,
  sanitizeTeachersForStorage,
  recordQuizCompletion,
  resetAllData,
  purgeLegacyAuthStorage,
} from './utils/storage';
import { INITIAL_TEACHERS } from './data/mockData';
import { sound } from './utils/audio';
import { useFirestoreSync } from './context/FirestoreSyncContext';
import { sanitizeImageUrl } from './utils/googleDrive';

// Components
import { Sidebar } from './components/Sidebar';
import { SubjectGrid } from './components/SubjectGrid';
import { TPDetailView } from './components/TPDetailView';
import { TeacherDashboard } from './components/TeacherDashboard';
import { LeaderboardView } from './components/LeaderboardView';
import { StudentReportView } from './components/StudentReportView';
import { LiveQuizModal } from './components/LiveQuizModal';
import { StudentReportCardModal } from './components/StudentReportCardModal';
import { ThreeDAuthModal } from './components/ThreeDAuthModal';
import { GradingWorkspace } from './components/grading/GradingWorkspace';
import { DatabaseBackupSettingsView } from './components/settings/DatabaseBackupSettingsView';
import { ExamParticipantsView } from './components/settings/ExamParticipantsView';
import { UsersAndAdminView } from './components/settings/UsersAndAdminView';
import { EduMerdekaAccountsView } from './components/settings/EduMerdekaAccountsView';
import { SecurityAuditView } from './components/settings/SecurityAuditView';
import { SyncStatusBadge } from './components/SyncStatusBadge';
import { Lock, LogIn, ShieldAlert, Sparkles } from 'lucide-react';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';

export default function App() {
  useEffect(() => {
    purgeLegacyAuthStorage();
  }, []);

  const {
    authReady,
    firebaseUser,
    isVerifiedUser,
    isVerifiedStaff,
    isVerifiedStudent,
    isBootAdmin,
    userAccount,
    school,
    teachers: cloudTeachers,
    staffRegistry,
    students: cloudStudents,
    signOutCloud,
  } = useFirestoreSync();

  const [subjects, setSubjects] = useState<Subject[]>(() => loadStoredSubjects());
  const [students, setStudents] = useState<Student[]>(() => loadStoredStudents());
  const [teachers, setTeachers] = useState<TeacherAccount[]>(() => loadStoredTeachers());
  const [previewModeRole, setPreviewModeRole] = useState<'guru' | 'siswa'>('guru');
  const [activeNav, setActiveNav] = useState<string>('subjects');

  // Selected item navigation
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [selectedTpId, setSelectedTpId] = useState<string | null>(null);

  // Modals
  const [isLiveQuizOpen, setIsLiveQuizOpen] = useState(false);
  const [isReportCardModalOpen, setIsReportCardModalOpen] = useState(false);
  const [isAuth3DModalOpen, setIsAuth3DModalOpen] = useState(false);
  const [targetReportStudent, setTargetReportStudent] = useState<Student | null>(null);
  const [showFactoryResetModal, setShowFactoryResetModal] = useState(false);

  // Sound settings
  const [isMuted, setIsMuted] = useState(false);

  // Verified Authorization States derived strictly from Firebase Auth + /users/{uid}
  const isAuthenticatedUser = Boolean(
    isVerifiedUser && firebaseUser && !firebaseUser.isAnonymous && userAccount
  );
  const isActualAdmin = Boolean(
    isAuthenticatedUser && (isBootAdmin || userAccount?.role === 'admin')
  );
  const isStaffMember = Boolean(isAuthenticatedUser && isVerifiedStaff);
  const isStudentMember = Boolean(isAuthenticatedUser && isVerifiedStudent);

  // Only verified staff may toggle between Guru & Siswa preview
  const currentRole: 'guru' | 'siswa' = isStaffMember ? previewModeRole : 'siswa';

  // Match logged-in student record when applicable
  const matchedStudent = useMemo(() => {
    if (!isAuthenticatedUser || !userAccount) return students[0];
    const emailLower = (firebaseUser?.email || userAccount.email || '').trim().toLowerCase();
    const cloudStudentMatch = cloudStudents.find(
      (cs) =>
        cs.id === userAccount.studentId ||
        (emailLower && cs.studentEmail?.toLowerCase() === emailLower)
    );
    const localMatch = students.find(
      (s) =>
        (emailLower && s.email?.toLowerCase() === emailLower) ||
        (cloudStudentMatch && s.nisn === cloudStudentMatch.nisn) ||
        s.id === userAccount.studentId
    );
    if (localMatch) return localMatch;
    if (cloudStudentMatch) {
      return {
        ...students[0],
        id: cloudStudentMatch.id,
        nisn: cloudStudentMatch.nisn,
        name: cloudStudentMatch.name,
        email: cloudStudentMatch.studentEmail,
        gender: cloudStudentMatch.gender,
        classGroup: `Kelas ${cloudStudentMatch.className || 'VII-A'}`,
        schoolName: school?.name || 'SMP Negeri 1 Merdeka Belajar',
      };
    }
    return students[0];
  }, [isAuthenticatedUser, userAccount, firebaseUser?.email, cloudStudents, students, school?.name]);

  const currentStudent = matchedStudent;

  // Derived active user summary for UI
  const currentUser = useMemo(() => {
    const schoolTitle = school?.name || 'SMP Negeri 1 Merdeka Belajar';
    if (!isAuthenticatedUser || !userAccount) {
      return {
        name: 'Tamu / Peninjau',
        idNumber: '-',
        role: 'siswa' as const,
        school: schoolTitle,
        avatar: DEFAULT_AVATAR,
      };
    }

    if (isStaffMember && currentRole === 'guru') {
      const emailLower = (userAccount.email || '').toLowerCase();
      const matchedTeacher = teachers.find(
        (t) => t.email.toLowerCase() === emailLower
      );
      const matchedCloudTeacher = cloudTeachers.find(
        (ct) => (ct.email || '').toLowerCase() === emailLower
      );
      const matchedRegistry = staffRegistry.find(
        (sr) => sr.email.toLowerCase() === emailLower
      );
      return {
        name:
          userAccount.displayName ||
          matchedTeacher?.name ||
          matchedCloudTeacher?.name ||
          matchedRegistry?.displayName ||
          'Staf EDU SMART',
        idNumber: matchedTeacher?.username || userAccount.email || '-',
        role: 'guru' as const,
        school: schoolTitle,
        avatar:
          sanitizeImageUrl(firebaseUser?.photoURL) ||
          sanitizeImageUrl(matchedTeacher?.avatar) ||
          DEFAULT_AVATAR,
      };
    }

    return {
      name: isStudentMember
        ? currentStudent.name || userAccount.displayName
        : userAccount.displayName || currentStudent.name,
      idNumber: currentStudent.nisn || userAccount.email || '-',
      role: 'siswa' as const,
      school: schoolTitle,
      avatar:
        sanitizeImageUrl(firebaseUser?.photoURL) ||
        sanitizeImageUrl(currentStudent.avatar) ||
        DEFAULT_AVATAR,
    };
  }, [
    isAuthenticatedUser,
    userAccount,
    isStaffMember,
    isStudentMember,
    currentRole,
    school?.name,
    teachers,
    cloudTeachers,
    staffRegistry,
    firebaseUser?.photoURL,
    currentStudent,
  ]);

  // Keep local teacher directory synced with cloud staff email mappings for Username login resolution
  useEffect(() => {
    if (!isStaffMember) return;
    if (cloudTeachers.length === 0 && staffRegistry.length === 0) return;

    setTeachers((prev) => {
      let changed = false;
      const nextList = [...prev];

      const mergeRecord = (rec: {
        email?: string;
        nip?: string;
        name: string;
        role: 'admin' | 'guru' | 'wali_kelas' | 'siswa';
      }) => {
        if (rec.role === 'siswa') return;
        const emailLower = (rec.email || '').trim().toLowerCase();
        if (!emailLower || !emailLower.includes('@')) return;

        const normUsername = normalizeUsername(emailLower.split('@')[0] || '');
        const mappedRole: TeacherAccount['role'] =
          rec.role === 'admin'
            ? 'Admin'
            : rec.role === 'wali_kelas'
            ? 'Wali Kelas'
            : 'Guru Mata Pelajaran';

        const idx = nextList.findIndex((t) => t.email.toLowerCase() === emailLower);
        if (idx >= 0) {
          const existing = nextList[idx];
          if (!existing.username || existing.name !== (rec.name || existing.name)) {
            nextList[idx] = {
              ...existing,
              username: existing.username || normUsername,
              name: rec.name || existing.name,
              role: mappedRole,
            };
            changed = true;
          }
        } else {
          nextList.push({
            id: `tch-sync-${emailLower}`,
            nip: (rec.nip || '').trim() || '-',
            name: rec.name,
            email: emailLower,
            username: normUsername,
            subjectCode: 'UMUM',
            subjectName: mappedRole,
            role: mappedRole,
            schoolName: school?.name || 'SMP Negeri 1 Merdeka Belajar',
            avatar: DEFAULT_AVATAR,
            status: 'Aktif',
          });
          changed = true;
        }
      };

      cloudTeachers.forEach((ct) =>
        mergeRecord({ email: ct.email, nip: ct.nip, name: ct.name, role: ct.role })
      );
      staffRegistry.forEach((sr) =>
        mergeRecord({
          email: sr.email,
          nip: sr.nip,
          name: sr.displayName,
          role: sr.role,
        })
      );

      if (!changed) return prev;
      const sanitized = sanitizeTeachersForStorage(nextList);
      saveStoredTeachers(sanitized);
      return sanitized;
    });
  }, [isStaffMember, cloudTeachers, staffRegistry, school?.name]);

  // Reset restricted nav when user logs out or role changes
  useEffect(() => {
    if (!authReady) return;
    if (!isAuthenticatedUser) {
      if (activeNav !== 'subjects' && activeNav !== 'grading') {
        setActiveNav('subjects');
      }
      return;
    }
    const adminOnlyNavs = new Set([
      'settings_backup',
      'users_admin',
      'edumerdeka_accounts',
      'security_audit',
    ]);
    const staffOnlyNavs = new Set(['teacher', 'exam_participants']);
    if (adminOnlyNavs.has(activeNav) && !isActualAdmin) {
      setActiveNav('subjects');
    } else if (staffOnlyNavs.has(activeNav) && !isStaffMember) {
      setActiveNav('subjects');
    }
  }, [authReady, isAuthenticatedUser, isActualAdmin, isStaffMember, activeNav]);

  // Save subjects whenever they change
  const handleUpdateSubjects = (updatedSubjects: Subject[]) => {
    if (!isStaffMember) return;
    setSubjects(updatedSubjects);
    saveStoredSubjects(updatedSubjects);
    if (selectedSubject) {
      const refreshed = updatedSubjects.find((s) => s.id === selectedSubject.id);
      if (refreshed) setSelectedSubject(refreshed);
    }
  };

  const handleUpdateTeachers = (updatedTeachers: TeacherAccount[]) => {
    if (!isActualAdmin) return;
    const sanitized = sanitizeTeachersForStorage(updatedTeachers);
    setTeachers(sanitized);
    saveStoredTeachers(sanitized);
  };

  // Resolve NIP / Username / NISN -> registered Firebase Auth email without exposing account lists
  const resolveLoginIdentifier = (
    rawInput: string,
    role: 'admin' | 'guru' | 'siswa'
  ): string => {
    const trimmed = rawInput.trim().toLowerCase();
    if (!trimmed) return '';
    if (trimmed.includes('@')) return trimmed;

    const compact = trimmed.replace(/\s+/g, '');

    if (role === 'siswa') {
      const localMatch = students.find(
        (s) =>
          s.nisn.replace(/\s+/g, '').toLowerCase() === compact ||
          (s.username || '').replace(/\s+/g, '').toLowerCase() === compact ||
          (s.email || '').toLowerCase() === trimmed
      );
      if (localMatch?.email) return localMatch.email.trim().toLowerCase();

      const cloudMatch = cloudStudents.find(
        (cs) =>
          cs.nisn.replace(/\s+/g, '').toLowerCase() === compact ||
          (cs.studentEmail || '').toLowerCase() === trimmed
      );
      return (cloudMatch?.studentEmail || '').trim().toLowerCase();
    }

    const teacherCandidates: Array<{
      nip?: string;
      username?: string;
      email?: string;
      isAdmin?: boolean;
    }> = [
      ...teachers.map((t) => ({
        nip: t.nip,
        username: t.username,
        email: t.email,
        isAdmin: t.role === 'Admin' || t.role === 'Administrator',
      })),
      ...cloudTeachers.map((ct) => ({
        nip: ct.nip,
        username: ct.email ? ct.email.split('@')[0] : '',
        email: ct.email,
        isAdmin: ct.role === 'admin',
      })),
      ...staffRegistry.map((sr) => ({
        nip: sr.nip,
        username: sr.email ? sr.email.split('@')[0] : '',
        email: sr.email,
        isAdmin: false,
      })),
      ...INITIAL_TEACHERS.map((t) => ({
        nip: t.nip,
        username: t.username,
        email: t.email,
        isAdmin: t.role === 'Admin' || t.role === 'Administrator',
      })),
    ];

    const matchingCandidates = teacherCandidates.filter((item) => {
      if (!item.email || !item.email.includes('@')) return false;
      const itemNip = (item.nip || '').replace(/\s+/g, '').toLowerCase();
      const itemUsername = (item.username || '').replace(/\s+/g, '').toLowerCase();
      return (
        (itemUsername && itemUsername === compact) ||
        (itemNip && itemNip === compact) ||
        item.email.toLowerCase() === trimmed
      );
    });

    if (role === 'admin') {
      const preferredAdmin = matchingCandidates.find((c) => c.isAdmin);
      if (preferredAdmin?.email) return preferredAdmin.email.trim().toLowerCase();
    }

    return (matchingCandidates[0]?.email || '').trim().toLowerCase();
  };

  const handleUpdateOwnStaffUsername = async (newUsername: string) => {
    if (!isActualAdmin || !userAccount) {
      throw new Error('Hanya Administrator yang dapat mengubah Username staf.');
    }
    const normalizedUsername = normalizeUsername(newUsername);
    const emailLower = (firebaseUser?.email || userAccount.email || '').trim().toLowerCase();
    if (!emailLower || !normalizedUsername) {
      throw new Error('Data akun atau Username tidak valid.');
    }

    const updatedLocal = teachers.some((t) => t.email.toLowerCase() === emailLower)
      ? teachers.map((t) =>
          t.email.toLowerCase() === emailLower
            ? { ...t, username: normalizedUsername }
            : t
        )
      : [
          ...teachers,
          {
            id: `tch-admin-${Date.now()}`,
            nip: '-',
            name: userAccount.displayName || 'Administrator',
            email: emailLower,
            username: normalizedUsername,
            subjectCode: 'ADM',
            subjectName: 'Administrator Sekolah',
            role: 'Admin' as const,
            schoolName: school?.name || 'SMP Negeri 1 Merdeka Belajar',
            avatar: DEFAULT_AVATAR,
            status: 'Aktif' as const,
          },
        ];

    handleUpdateTeachers(updatedLocal);
  };

  const handleUpdateStudents = (updatedStudents: Student[]) => {
    if (!isStaffMember) return;
    setStudents(updatedStudents);
    saveStoredStudents(updatedStudents);
  };

  const handleToggleRole = () => {
    if (!isStaffMember) return;
    setPreviewModeRole((prev) => {
      const nextRole = prev === 'guru' ? 'siswa' : 'guru';
      setActiveNav(nextRole === 'guru' ? 'teacher' : 'subjects');
      return nextRole;
    });
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    sound.setMuted(nextMuted);
  };

  const handleSelectSubject = (subject: Subject) => {
    setSelectedSubject(subject);
    if (subject.tpList.length > 0) {
      setSelectedTpId(subject.tpList[0].id);
    } else {
      setSelectedTpId(null);
    }
  };

  const handleSelectTP = (subject: Subject, tpId: string) => {
    setSelectedSubject(subject);
    setSelectedTpId(tpId);
  };

  const handleRecordQuizScore = (score: number, earnedXp: number) => {
    if (!isAuthenticatedUser || !selectedSubject || !selectedTpId) return;

    const { updatedStudents } = recordQuizCompletion(
      currentStudent.id,
      selectedSubject.id,
      selectedTpId,
      selectedSubject.name,
      score,
      earnedXp
    );
    setStudents(updatedStudents);
  };

  const handleAwardXp = (earnedXp: number) => {
    if (!isAuthenticatedUser) return;
    const updated = students.map((std) => {
      if (std.id !== currentStudent.id) return std;
      const newXp = std.xp + earnedXp;
      const newLevel = Math.max(std.level, Math.floor(newXp / 200) + 1);
      return {
        ...std,
        xp: newXp,
        level: newLevel,
      };
    });
    setStudents(updated);
    saveStoredStudents(updated);
  };

  const handleOpenStudentReport = (student: Student) => {
    if (!isAuthenticatedUser) return;
    if (isStudentMember && student.id !== currentStudent.id && student.nisn !== currentStudent.nisn) {
      return;
    }
    setTargetReportStudent(student);
    setIsReportCardModalOpen(true);
  };

  const performFactoryReset = () => {
    if (!isActualAdmin) return;
    const { subjects: resetSubs, students: resetStds, teachers: resetTchs } = resetAllData();
    setSubjects(resetSubs);
    setStudents(resetStds);
    setTeachers(resetTchs);
    setSelectedSubject(null);
    setSelectedTpId(null);
  };

  const handleRestoreLocalData = (data: {
    subjects: Subject[];
    students: Student[];
    teachers: TeacherAccount[];
  }) => {
    if (!isActualAdmin) return;
    setSubjects(data.subjects);
    saveStoredSubjects(data.subjects);
    setStudents(data.students);
    saveStoredStudents(data.students);
    setTeachers(data.teachers);
    saveStoredTeachers(data.teachers);
    setSelectedSubject(null);
    setSelectedTpId(null);
  };

  const activeTp = selectedSubject?.tpList.find((t) => t.id === selectedTpId) || null;

  const navLabelMap: Record<string, string> = {
    subjects: '11 Mata Pelajaran',
    leaderboard: 'Peringkat Siswa',
    report: 'Rapor Nilai Otomatis',
    grading: 'EDU SMART – Pengolahan Nilai',
    teacher: 'Dashboard Guru',
    settings_backup: 'Pengaturan & Cadangan Database',
    exam_participants: 'Peserta Ujian',
    users_admin: 'Pengguna Guru & Admin',
    edumerdeka_accounts: 'Akun EduMerdeka SMP Fase D',
    security_audit: 'Audit Keamanan Aplikasi',
  };

  const renderProtectedGate = (title: string, description: string, isAdminOnly = false) => (
    <div className="max-w-2xl mx-auto embossed-surface rounded-3xl p-8 text-center space-y-4">
      <div className="w-16 h-16 rounded-2xl embossed-raised flex items-center justify-center mx-auto text-amber-300">
        {isAdminOnly ? <ShieldAlert className="w-8 h-8" /> : <Lock className="w-8 h-8" />}
      </div>
      <h2 className="text-xl font-extrabold text-white">{title}</h2>
      <p className="text-xs sm:text-sm text-sky-100/85 max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {!isAuthenticatedUser && (
        <button
          type="button"
          onClick={() => setIsAuth3DModalOpen(true)}
          className="embossed-btn px-5 py-2.5 rounded-2xl text-white text-xs font-bold inline-flex items-center gap-2"
        >
          <LogIn className="w-4 h-4 text-amber-300" />
          <span>Masuk Akun Terverifikasi</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent text-slate-50 flex flex-col md:flex-row">
      {/* Left Sidebar Navigation (Desktop) & Mobile Drawer */}
      <Sidebar
        currentRole={currentRole}
        onToggleRole={handleToggleRole}
        activeNav={activeNav}
        onSelectNav={(nav) => {
          setActiveNav(nav);
          setSelectedSubject(null);
          setSelectedTpId(null);
        }}
        student={currentStudent}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onOpenLiveModal={() => setIsLiveQuizOpen(true)}
        isLoggedIn={isAuthenticatedUser}
        isActualAdmin={isActualAdmin}
        isVerifiedStaff={isStaffMember}
        canToggleStudentPreview={isStaffMember}
        onOpenAuth3DModal={() => setIsAuth3DModalOpen(true)}
        currentUser={currentUser}
      />

      {/* Right Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Embossed 3D Blue Glass Workspace Breadcrumb Header */}
        <header className="hidden md:flex no-print sticky top-0 z-20 h-16 px-6 lg:px-8 embossed-topbar items-center justify-between gap-8">
          <div className="flex items-center gap-2 text-xs text-sky-200/80 min-w-0 truncate">
            <span className="font-bold text-white whitespace-nowrap">EduMerdeka</span>
            <span aria-hidden="true">/</span>
            {selectedSubject && activeTp ? (
              <>
                <button
                  onClick={() => {
                    setSelectedSubject(null);
                    setSelectedTpId(null);
                  }}
                  className="hover:text-white transition-colors whitespace-nowrap"
                >
                  11 Mata Pelajaran
                </button>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-sky-100 truncate">{selectedSubject.name}</span>
                <span aria-hidden="true">/</span>
                <span className="font-bold text-amber-300 whitespace-nowrap">{activeTp.code}</span>
              </>
            ) : (
              <span className="font-bold text-sky-100 whitespace-nowrap">
                {navLabelMap[activeNav] || 'Beranda'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <SyncStatusBadge compact />
            <span className="text-xs text-sky-100/80 hidden lg:inline truncate max-w-[240px]">
              {currentUser.school}
            </span>
            {isAuthenticatedUser && (
              <button
                onClick={() => setIsLiveQuizOpen(true)}
                className="px-4 py-2 rounded-xl embossed-btn text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Kuis Live</span>
              </button>
            )}
          </div>
        </header>

        {/* Guest Mode Notification Bar (when unauthenticated) */}
        {!isAuthenticatedUser && (
          <div className="no-print bg-sky-950/75 backdrop-blur-xl border-b border-sky-200/25 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-between">
            <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <LogIn className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  Anda sedang mengakses mode publik (Tamu). Masuk dengan akun terverifikasi untuk mengakses rapor, kuis, dan pengelolaan nilai.
                </span>
              </div>
              <button
                onClick={() => setIsAuth3DModalOpen(true)}
                className="px-4 py-1.5 embossed-btn text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-300" />
                <span>Masuk Akun</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {selectedSubject && activeTp ? (
            <TPDetailView
              subject={selectedSubject}
              tp={activeTp}
              student={currentStudent}
              currentRole={currentRole}
              onBack={() => {
                setSelectedSubject(null);
                setSelectedTpId(null);
              }}
              onRecordQuizScore={handleRecordQuizScore}
              onSelectOtherTP={(tpId) => setSelectedTpId(tpId)}
            />
          ) : (
            <>
              {activeNav === 'subjects' && (
                <SubjectGrid
                  subjects={subjects}
                  student={currentStudent}
                  onSelectSubject={handleSelectSubject}
                  onSelectTP={handleSelectTP}
                />
              )}

              {activeNav === 'teacher' &&
                (isStaffMember ? (
                  <TeacherDashboard
                    subjects={subjects}
                    students={students}
                    teachers={teachers}
                    onUpdateSubjects={handleUpdateSubjects}
                    onUpdateStudents={handleUpdateStudents}
                    onUpdateTeachers={handleUpdateTeachers}
                    onOpenReportModal={handleOpenStudentReport}
                    onLaunchLiveQuiz={() => setIsLiveQuizOpen(true)}
                    onSelectTP={handleSelectTP}
                  />
                ) : (
                  renderProtectedGate(
                    'Akses Staf & Guru Diperlukan',
                    'Dashboard Guru dan pengelolaan materi hanya dapat diakses oleh Admin, Guru, atau Wali Kelas terverifikasi.'
                  )
                ))}

              {activeNav === 'leaderboard' &&
                (isAuthenticatedUser ? (
                  <LeaderboardView
                    students={isStudentMember ? [currentStudent] : students}
                    currentStudent={currentStudent}
                    onOpenLiveQuiz={() => setIsLiveQuizOpen(true)}
                  />
                ) : (
                  renderProtectedGate(
                    'Login Diperlukan',
                    'Silakan masuk dengan akun terverifikasi untuk melihat papan peringkat belajar.'
                  )
                ))}

              {activeNav === 'report' &&
                (isAuthenticatedUser ? (
                  <StudentReportView
                    student={currentStudent}
                    subjects={subjects}
                    onOpenOfficialReportModal={() => handleOpenStudentReport(currentStudent)}
                    onSelectTP={handleSelectTP}
                  />
                ) : (
                  renderProtectedGate(
                    'Login Diperlukan',
                    'Silakan masuk dengan akun siswa atau staf terverifikasi untuk membuka rapor nilai otomatis.'
                  )
                ))}

              {activeNav === 'grading' && <GradingWorkspace />}

              {activeNav === 'settings_backup' &&
                (isActualAdmin ? (
                  <DatabaseBackupSettingsView
                    subjects={subjects}
                    students={students}
                    teachers={teachers}
                    isMuted={isMuted}
                    onToggleMute={handleToggleMute}
                    onRestoreLocalData={handleRestoreLocalData}
                    onFactoryReset={performFactoryReset}
                    onClose={() => setActiveNav('subjects')}
                  />
                ) : (
                  renderProtectedGate(
                    'Akses Khusus Administrator',
                    'Pengaturan sistem dan cadangan database hanya dapat diakses oleh Administrator.',
                    true
                  )
                ))}

              {activeNav === 'exam_participants' &&
                (isStaffMember ? (
                  <ExamParticipantsView
                    localStudents={students}
                    onUpdateLocalStudents={handleUpdateStudents}
                  />
                ) : (
                  renderProtectedGate(
                    'Akses Staf Diperlukan',
                    'Data peserta ujian hanya tersedia bagi staf dan guru terverifikasi.'
                  )
                ))}

              {activeNav === 'users_admin' &&
                (isActualAdmin ? (
                  <UsersAndAdminView
                    localTeachers={teachers}
                    onUpdateLocalTeachers={handleUpdateTeachers}
                    onOpenAccountSecurity={() => setIsAuth3DModalOpen(true)}
                  />
                ) : (
                  renderProtectedGate(
                    'Akses Khusus Administrator',
                    'Manajemen Pengguna Guru, Wali Kelas, & RBAC hanya dapat diakses oleh Administrator.',
                    true
                  )
                ))}

              {activeNav === 'edumerdeka_accounts' &&
                (isActualAdmin ? (
                  <EduMerdekaAccountsView
                    teachers={teachers}
                    students={students}
                    onUpdateTeachers={handleUpdateTeachers}
                    onUpdateStudents={handleUpdateStudents}
                    onOpenAccountSecurity={() => setIsAuth3DModalOpen(true)}
                  />
                ) : (
                  renderProtectedGate(
                    'Akses Khusus Administrator',
                    'Manajemen Identitas Akun EduMerdeka hanya dapat diakses oleh Administrator.',
                    true
                  )
                ))}

              {activeNav === 'security_audit' &&
                (isActualAdmin ? (
                  <SecurityAuditView />
                ) : (
                  renderProtectedGate(
                    'Akses Khusus Administrator',
                    'Halaman Audit Keamanan Aplikasi hanya dapat diakses oleh Administrator.',
                    true
                  )
                ))}
            </>
          )}
        </main>

        {/* Footer */}
        <footer className="no-print embossed-surface border-x-0 border-b-0 rounded-none mt-12 py-6 text-xs text-sky-100/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-white">EduMerdeka LMS</span> · Platform Pembelajaran Berbasis TP &amp; Penilaian Otomatis
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsAuth3DModalOpen(true)}
                className="text-sky-200 hover:text-white font-semibold flex items-center gap-1"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-300" />
                <span>{isAuthenticatedUser ? 'Kelola Akun' : 'Masuk Akun'}</span>
              </button>
              {isActualAdmin && (
                <>
                  <span aria-hidden="true" className="text-sky-200/35">·</span>
                  <button
                    onClick={() => setShowFactoryResetModal(true)}
                    className="text-sky-200/75 hover:text-rose-300 transition-colors"
                  >
                    Reset Data Bawaan
                  </button>
                </>
              )}
              <span aria-hidden="true" className="text-sky-200/35">·</span>
              <span>Versi Kurikulum Merdeka 2026/2027</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Inline Factory Reset Confirmation Modal (Admin only, zero window.confirm) */}
      {showFactoryResetModal && isActualAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="embossed-surface rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-extrabold text-white">Reset Data Lokal LMS?</h3>
            <p className="text-xs text-sky-100/85 leading-relaxed">
              Data lokal browser (11 mapel, TP, dan siswa lokal contoh) akan dikembalikan ke setelan awal. Data Cloud Firestore tetap aman.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFactoryResetModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  performFactoryReset();
                  setShowFactoryResetModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Ya, Reset Lokal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D Login & Account Management Modal */}
      <ThreeDAuthModal
        isOpen={isAuth3DModalOpen}
        onClose={() => setIsAuth3DModalOpen(false)}
        isLoggedIn={isAuthenticatedUser}
        currentRole={currentRole}
        currentUser={currentUser}
        teachers={isActualAdmin ? teachers : []}
        students={isStaffMember ? students : []}
        isActualAdmin={isActualAdmin}
        onResolveLoginIdentifier={resolveLoginIdentifier}
        onUpdateOwnStaffUsername={handleUpdateOwnStaffUsername}
        onAfterLogout={() => {
          setActiveNav('subjects');
          setSelectedSubject(null);
          setSelectedTpId(null);
        }}
      />

      {/* Live Classroom Quiz Modal */}
      {isAuthenticatedUser && (
        <LiveQuizModal
          isOpen={isLiveQuizOpen}
          onClose={() => setIsLiveQuizOpen(false)}
          subjects={subjects}
          currentRole={currentRole}
          onAwardStudentXp={handleAwardXp}
        />
      )}

      {/* Official Kurikulum Merdeka Report Card Modal */}
      {isAuthenticatedUser && targetReportStudent && (
        <StudentReportCardModal
          isOpen={isReportCardModalOpen}
          onClose={() => setIsReportCardModalOpen(false)}
          student={targetReportStudent}
          subjects={subjects}
        />
      )}
    </div>
  );
}
