/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Subject, LearningObjective, Student, DriveResource, TPImage, QuizQuestion, TeacherAccount } from '../types';
import { DynamicIcon } from './DynamicIcon';
import {
  parseGoogleDriveUrl,
  parseYouTubeUrl,
  getDriveTypeInfo,
  sanitizeExternalUrl,
  sanitizeImageUrl,
} from '../utils/googleDrive';
import {
  downloadAccountTemplate,
  parseExcelAccountsFile,
  exportAccountsToExcel,
  ParsedAccountsResult,
  sanitizeSpreadsheetCell,
} from '../utils/excelHelper';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import {
  Plus,
  BookOpen,
  Award,
  Download,
  Printer,
  FileSpreadsheet,
  ExternalLink,
  Edit3,
  Trash2,
  Users,
  Sparkles,
  HardDrive,
  Video,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Play,
  Save,
  X,
  Upload,
  UserPlus,
  FileCheck,
  Search,
  LogIn,
  GraduationCap,
  UserCheck,
  CheckSquare,
  Square,
} from 'lucide-react';

interface TeacherDashboardProps {
  subjects: Subject[];
  students: Student[];
  teachers: TeacherAccount[];
  onUpdateSubjects: (updated: Subject[]) => void;
  onUpdateStudents: (updated: Student[]) => void;
  onUpdateTeachers: (updated: TeacherAccount[]) => void;
  onOpenReportModal: (student: Student) => void;
  onLaunchLiveQuiz: () => void;
  onSelectTP: (subject: Subject, tpId: string) => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  subjects,
  students,
  teachers,
  onUpdateSubjects,
  onUpdateStudents,
  onUpdateTeachers,
  onOpenReportModal,
  onLaunchLiveQuiz,
  onSelectTP,
}) => {
  const [activeTab, setActiveTab] = useState<'grading' | 'materials' | 'accounts'>('grading');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedMaterialSubject, setSelectedMaterialSubject] = useState<Subject>(subjects[0]);

  // Modal edit / add TP
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingTp, setEditingTp] = useState<LearningObjective | null>(null);

  // Form states for TP editor
  const [formCode, setFormCode] = useState('TP 1.2');
  const [formTitle, setFormTitle] = useState('');
  const [formCpSummary, setFormCpSummary] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formSemester, setFormSemester] = useState<1 | 2>(1);
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formVideoTitle, setFormVideoTitle] = useState('');
  const [formImages, setFormImages] = useState<TPImage[]>([]);
  const [formDriveResources, setFormDriveResources] = useState<DriveResource[]>([]);
  const [formQuizQuestions, setFormQuizQuestions] = useState<QuizQuestion[]>([]);

  // Temp input states for adding items in modal
  const [newDriveTitle, setNewDriveTitle] = useState('');
  const [newDriveUrl, setNewDriveUrl] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageTitle, setNewImageTitle] = useState('');
  const [newImageCaption, setNewImageCaption] = useState('');

  // Excel File Upload & Accounts Management States
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [excelPreviewData, setExcelPreviewData] = useState<ParsedAccountsResult | null>(null);
  const [isExcelPreviewOpen, setIsExcelPreviewOpen] = useState(false);
  const [isParsingExcel, setIsParsingExcel] = useState(false);
  const [accountFilter, setAccountFilter] = useState<'all' | 'guru' | 'siswa'>('all');
  const [accountSearch, setAccountSearch] = useState('');

  // Mode Hapus (Bulk Selection & Deletion Mode)
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);

  // Manual Account Modal state
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualRole, setManualRole] = useState<'guru' | 'siswa'>('siswa');
  const [manualName, setManualName] = useState('');
  const [manualId, setManualId] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualUsername, setManualUsername] = useState('');
  const [manualClassOrSubject, setManualClassOrSubject] = useState('');
  const [manualGender, setManualGender] = useState<'L' | 'P'>('L');

  // Inline feedback banner & confirmation dialog (avoid browser alert/confirm)
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => {
      setFeedbackMsg((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  // Handle Excel file chosen
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsParsingExcel(true);
      const parsed = await parseExcelAccountsFile(file);
      setExcelPreviewData(parsed);
      setIsExcelPreviewOpen(true);
      sound.playTick();
    } catch (err) {
      showFeedback('error', err instanceof Error ? err.message : 'Gagal membaca file Excel. Pastikan format kolom sesuai template.');
      sound.playWrong();
    } finally {
      setIsParsingExcel(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Commit imported accounts to state
  const handleCommitImport = () => {
    if (!excelPreviewData) return;

    if (excelPreviewData.students.length > 0) {
      const mergedStudents = [...students, ...excelPreviewData.students];
      onUpdateStudents(mergedStudents);
    }

    if (excelPreviewData.teachers.length > 0) {
      const mergedTeachers = [...teachers, ...excelPreviewData.teachers];
      onUpdateTeachers(mergedTeachers);
    }

    sound.playFanfare();
    confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    setIsExcelPreviewOpen(false);
    setExcelPreviewData(null);
  };

  // Handle Add Manual Account
  const handleSaveManualAccount = () => {
    if (!manualName.trim() || !manualId.trim()) {
      showFeedback('error', 'Nama lengkap dan NIP/NISN wajib diisi.');
      return;
    }

    if (manualRole === 'guru') {
      const cleanEmail = manualEmail.trim()
        ? manualEmail.trim().toLowerCase()
        : `${manualName.toLowerCase().replace(/[^a-z]/g, '')}@guru.smp.belajar.id`;
      const newTeacher: TeacherAccount = {
        id: `tch-${Date.now()}`,
        nip: manualId.trim(),
        name: manualName.trim(),
        email: cleanEmail,
        username: manualUsername.trim() || cleanEmail.split('@')[0] || manualId.trim(),
        subjectCode: (manualClassOrSubject || 'IPA').slice(0, 5).toUpperCase(),
        subjectName: manualClassOrSubject || 'Guru Mata Pelajaran',
        role: 'Guru Mata Pelajaran',
        schoolName: 'SMP Negeri 1 Merdeka Belajar',
        avatar: `https://images.unsplash.com/photo-${manualGender === 'P' ? '1573496359142-b8d87734a5a2' : '1507003211169-0a1dd7228f2d'}?auto=format&fit=crop&w=150&q=80`,
        status: 'Aktif',
      };
      onUpdateTeachers([...teachers, newTeacher]);
    } else {
      const cleanEmail = manualEmail.trim()
        ? manualEmail.trim().toLowerCase()
        : `${manualId.trim()}@siswa.belajar.id`;
      const newStudent: Student = {
        id: `std-${Date.now()}`,
        nisn: manualId.trim(),
        name: manualName.trim(),
        username: manualUsername.trim() || manualId.trim() || manualName.toLowerCase().replace(/[^a-z0-9]/g, ''),
        email: cleanEmail,
        gender: manualGender,
        classGroup: manualClassOrSubject || 'Kelas VII-A',
        schoolName: 'SMP Negeri 1 Merdeka Belajar',
        avatar: `https://images.unsplash.com/photo-${manualGender === 'P' ? '1534528741775-53994a69daeb' : '1539571696357-5a69c17a67c6'}?auto=format&fit=crop&w=150&q=80`,
        xp: 200,
        level: 1,
        streakDays: 1,
        badges: ['badge-explorer'],
        completedTpIds: [],
        grades: {},
      };
      onUpdateStudents([...students, newStudent]);
    }

    sound.playCorrect();
    showFeedback('success', `Akun ${manualRole === 'guru' ? 'Guru' : 'Siswa'} "${manualName.trim()}" berhasil ditambahkan.`);
    setIsManualModalOpen(false);
    setManualName('');
    setManualId('');
    setManualEmail('');
    setManualUsername('');
    setManualClassOrSubject('');
  };

  // Delete single accounts
  const handleDeleteTeacher = (id: string) => {
    setConfirmModal({
      title: 'Hapus Akun Guru',
      message: 'Apakah Anda yakin ingin menghapus akun guru ini?',
      onConfirm: () => {
        onUpdateTeachers(teachers.filter((t) => t.id !== id));
        setSelectedAccountIds((prev) => prev.filter((item) => item !== id));
        sound.playTick();
        showFeedback('success', 'Akun guru berhasil dihapus.');
      },
    });
  };

  const handleDeleteStudent = (id: string) => {
    setConfirmModal({
      title: 'Hapus Akun Siswa',
      message: 'Apakah Anda yakin ingin menghapus akun siswa ini?',
      onConfirm: () => {
        onUpdateStudents(students.filter((s) => s.id !== id));
        setSelectedAccountIds((prev) => prev.filter((item) => item !== id));
        sound.playTick();
        showFeedback('success', 'Akun siswa berhasil dihapus.');
      },
    });
  };

  // Toggle single account selection for Mode Hapus
  const handleToggleSelectAccount = (id: string) => {
    sound.playTick();
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Filtered accounts helper for Select All
  const getFilteredAccountIds = () => {
    const teacherIds = (accountFilter === 'all' || accountFilter === 'guru')
      ? teachers
          .filter(
            (t) =>
              t.name.toLowerCase().includes(accountSearch.toLowerCase()) ||
              t.nip.toLowerCase().includes(accountSearch.toLowerCase()) ||
              t.subjectName.toLowerCase().includes(accountSearch.toLowerCase())
          )
          .map((t) => t.id)
      : [];

    const studentIds = (accountFilter === 'all' || accountFilter === 'siswa')
      ? students
          .filter(
            (s) =>
              s.name.toLowerCase().includes(accountSearch.toLowerCase()) ||
              s.nisn.toLowerCase().includes(accountSearch.toLowerCase()) ||
              s.classGroup.toLowerCase().includes(accountSearch.toLowerCase())
          )
          .map((s) => s.id)
      : [];

    return [...teacherIds, ...studentIds];
  };

  // Select all or deselect all filtered accounts
  const handleToggleSelectAll = () => {
    const allFiltered = getFilteredAccountIds();
    const isAllSelected = allFiltered.length > 0 && allFiltered.every((id) => selectedAccountIds.includes(id));

    if (isAllSelected) {
      setSelectedAccountIds((prev) => prev.filter((id) => !allFiltered.includes(id)));
    } else {
      setSelectedAccountIds((prev) => Array.from(new Set([...prev, ...allFiltered])));
    }
    sound.playTick();
  };

  // Execute bulk delete on selected accounts
  const handleExecuteBulkDelete = () => {
    if (selectedAccountIds.length === 0) return;

    const count = selectedAccountIds.length;
    setConfirmModal({
      title: `Hapus ${count} Akun Terpilih`,
      message: `PERINGATAN: Anda akan menghapus ${count} akun terpilih secara permanen. Tindakan ini tidak dapat dibatalkan.`,
      onConfirm: () => {
        const selectedSet = new Set(selectedAccountIds);
        const updatedTeachers = teachers.filter((t) => !selectedSet.has(t.id));
        const updatedStudents = students.filter((s) => !selectedSet.has(s.id));

        onUpdateTeachers(updatedTeachers);
        onUpdateStudents(updatedStudents);
        setSelectedAccountIds([]);
        setIsDeleteMode(false);
        sound.playCorrect();
        showFeedback('success', `Berhasil menghapus ${count} akun dari sistem.`);
      },
    });
  };

  // Handle open editor
  const openTpEditor = (subject: Subject, tp?: LearningObjective) => {
    setSelectedMaterialSubject(subject);
    if (tp) {
      setEditingTp(tp);
      setFormCode(tp.code);
      setFormTitle(tp.title);
      setFormCpSummary(tp.cpSummary);
      setFormDescription(tp.description);
      setFormSemester(tp.semester);
      setFormVideoUrl(tp.videoUrl || '');
      setFormVideoTitle(tp.videoTitle || '');
      setFormImages([...tp.images]);
      setFormDriveResources([...tp.driveResources]);
      setFormQuizQuestions([...tp.quizQuestions]);
    } else {
      setEditingTp(null);
      setFormCode(`TP 1.${subject.tpList.length + 1}`);
      setFormTitle('');
      setFormCpSummary('Peserta didik mampu memahami dan mengaplikasikan kompetensi...');
      setFormDescription('');
      setFormSemester(1);
      setFormVideoUrl('https://www.youtube.com/watch?v=qAJ8if4320c');
      setFormVideoTitle('Video Pembelajaran Interaktif');
      setFormImages([]);
      setFormDriveResources([
        {
          id: `dr-${Date.now()}`,
          title: 'Modul Ajar PDF (Google Drive)',
          driveUrl: 'https://docs.google.com/document/d/1XexampleDocument/preview',
          fileType: 'pdf',
          sizeInfo: '2.1 MB',
        },
      ]);
      setFormQuizQuestions([
        {
          id: `q-${Date.now()}`,
          question: 'Contoh pertanyaan evaluasi materi TP?',
          options: ['Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D'],
          correctAnswerIndex: 0,
          explanation: 'Pembahasan kunci jawaban yang benar.',
          points: 50,
        },
      ]);
    }
    setIsEditorOpen(true);
  };

  // Save TP
  const handleSaveTP = () => {
    if (!formTitle.trim()) return;

    const safeVideo = formVideoUrl.trim()
      ? parseYouTubeUrl(formVideoUrl)
        ? formVideoUrl.trim()
        : sanitizeExternalUrl(formVideoUrl)
      : '';
    const safeImages = formImages
      .map((img) => ({ ...img, url: sanitizeImageUrl(img.url) }))
      .filter((img) => Boolean(img.url));
    const safeDrive = formDriveResources
      .map((res) => ({
        ...res,
        driveUrl: parseGoogleDriveUrl(res.driveUrl).directUrl || sanitizeExternalUrl(res.driveUrl),
      }))
      .filter((res) => Boolean(res.driveUrl));

    const newTpObject: LearningObjective = {
      id: editingTp ? editingTp.id : `tp-${Date.now()}`,
      subjectId: selectedMaterialSubject.id,
      code: formCode,
      title: formTitle,
      cpSummary: formCpSummary,
      description: formDescription,
      semester: formSemester,
      videoUrl: safeVideo,
      videoTitle: formVideoTitle,
      images: safeImages,
      driveResources: safeDrive,
      flashcards: editingTp?.flashcards || [
        {
          id: `fc-${Date.now()}`,
          front: 'Konsep Inti TP',
          back: 'Penjelasan konsep penting yang harus dipahami siswa.',
        },
      ],
      quizQuestions: formQuizQuestions,
      keyPoints: editingTp?.keyPoints || [
        'Memahami definisi dan ruang lingkup materi.',
        'Menganalisis contoh kontekstual di lingkungan sekitar.',
      ],
    };

    const updatedSubjects = subjects.map((sub) => {
      if (sub.id !== selectedMaterialSubject.id) return sub;

      let newTpList: LearningObjective[];
      if (editingTp) {
        newTpList = sub.tpList.map((t) => (t.id === editingTp.id ? newTpObject : t));
      } else {
        newTpList = [...sub.tpList, newTpObject];
      }

      return {
        ...sub,
        tpList: newTpList,
      };
    });

    onUpdateSubjects(updatedSubjects);
    setIsEditorOpen(false);
    showFeedback('success', `Materi ${formCode} berhasil disimpan.`);
  };

  // Delete TP
  const handleDeleteTP = (subjectId: string, tpId: string) => {
    setConfirmModal({
      title: 'Hapus Tujuan Pembelajaran',
      message: 'Apakah Bapak/Ibu guru yakin ingin menghapus TP ini?',
      onConfirm: () => {
        const updated = subjects.map((sub) => {
          if (sub.id !== subjectId) return sub;
          return {
            ...sub,
            tpList: sub.tpList.filter((t) => t.id !== tpId),
          };
        });
        onUpdateSubjects(updated);
        showFeedback('success', 'TP berhasil dihapus.');
      },
    });
  };

  // Export CSV (formula-safe + Blob download)
  const handleExportCSV = () => {
    const csvEscape = (value: unknown) => {
      const safe = String(sanitizeSpreadsheetCell(value)).replace(/"/g, '""');
      return `"${safe}"`;
    };
    const headers = ['NISN', 'Nama Siswa', 'Kelas', 'Rata-rata Formatif', 'Nilai Sumatif', 'Nilai Akhir', 'Predikat', 'Status'];
    const rows = students.map((std) => {
      const grades = Object.values(std.grades);
      const avgFinal =
        grades.length > 0
          ? Math.round(grades.reduce((a, b) => a + b.finalScore, 0) / grades.length)
          : 80;
      const pred = avgFinal >= 90 ? 'A' : avgFinal >= 80 ? 'B' : avgFinal >= 70 ? 'C' : 'D';
      const status = avgFinal >= 70 ? 'Tuntas' : 'Remedial';

      return [
        csvEscape(std.nisn),
        csvEscape(std.name),
        csvEscape(std.classGroup),
        avgFinal,
        85,
        avgFinal,
        pred,
        status,
      ].join(',');
    });

    const csvText = '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\n');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Rekap_Nilai_Kelas_VII-A_EduMerdeka_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Calculations for dashboard KPIs
  const totalStudents = students.length;
  const allFinalScores = students.flatMap((s) => Object.values(s.grades).map((g) => g.finalScore));
  const classAverage =
    allFinalScores.length > 0
      ? Math.round(allFinalScores.reduce((a, b) => a + b, 0) / allFinalScores.length)
      : 84;
  const remedialStudents = students.filter((s) =>
    Object.values(s.grades).some((g) => g.needsRemedial)
  );

  return (
    <div className="space-y-6">
      {/* Top Banner Dashboard Guru */}
      <div className="embossed-surface rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5 mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Dashboard Pengelolaan Guru · SMP Negeri 1 Merdeka Belajar</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Pusat Pengelolaan Materi Ajar &amp; Penilaian Otomatis
          </h2>
          <p className="text-xs sm:text-sm text-sky-100/85 mt-1">
            Kelola TP 11 mata pelajaran, integrasikan file Google Drive, dan pantau laporan nilai siswa secara otomatis sesuai Kurikulum Merdeka.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={onLaunchLiveQuiz}
            className="embossed-btn px-4 py-2.5 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Buka Sesi Kuis Live</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="embossed-btn px-4 py-2.5 text-emerald-200 border-emerald-300/40 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Nilai (CSV)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="embossed-card rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-sky-200/85 mb-1">Rata-rata Nilai Kelas</div>
          <div className="text-2xl font-black text-white tabular-nums">{classAverage}</div>
          <div className="text-[11px] text-emerald-300 font-semibold mt-1">Di atas KKTP (70)</div>
        </div>

        <div className="embossed-card rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-sky-200/85 mb-1">Total Siswa Terdaftar</div>
          <div className="text-2xl font-black text-white tabular-nums">{totalStudents}</div>
          <div className="text-[11px] text-sky-200/75 mt-1">Kelas VII-A (Fase D)</div>
        </div>

        <div className="embossed-card rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-sky-200/85 mb-1">Total Modul TP Aktif</div>
          <div className="text-2xl font-black text-amber-300 tabular-nums">
            {subjects.reduce((a, b) => a + b.tpList.length, 0)}
          </div>
          <div className="text-[11px] text-sky-200/75 mt-1">Tersebar di 11 Mata Pelajaran</div>
        </div>

        <div className="embossed-card rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-sky-200/85 mb-1">Perlu Pendampingan</div>
          <div className="text-2xl font-black text-rose-300 tabular-nums">{remedialStudents.length}</div>
          <div className="text-[11px] text-rose-200 font-medium mt-1">Siswa butuh remedial TP</div>
        </div>
      </div>

      {/* Segmented Tab Navigation */}
      <div className="embossed-well flex items-center gap-1.5 p-1.5 rounded-2xl overflow-x-auto">
        <button
          onClick={() => setActiveTab('grading')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'grading'
              ? 'embossed-raised text-white'
              : 'text-sky-100/80 hover:text-white'
          }`}
        >
          <Award className="w-4 h-4 text-amber-300" />
          <span>1. Pelaporan Nilai Otomatis &amp; Rapor Siswa</span>
        </button>

        <button
          onClick={() => setActiveTab('materials')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'materials'
              ? 'embossed-raised text-white'
              : 'text-sky-100/80 hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4 text-emerald-300" />
          <span>2. Manajemen TP, Video, Gambar &amp; Google Drive</span>
        </button>

        <button
          onClick={() => setActiveTab('accounts')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'accounts'
              ? 'embossed-raised text-white'
              : 'text-sky-100/80 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4 text-sky-300" />
          <span>3. Akun Guru &amp; Siswa (Upload Excel)</span>
          <span className="embossed-well text-[10px] font-mono px-2 py-0.5 rounded-md text-amber-300 tabular-nums">
            {teachers.length + students.length}
          </span>
        </button>
      </div>

      {/* TAB 1: GRADING & AUTOMATIC REPORTING */}
      {activeTab === 'grading' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="embossed-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-sky-100 whitespace-nowrap">
                Filter Mata Pelajaran:
              </span>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="embossed-well text-xs text-white p-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
              >
                <option value="all" className="bg-slate-900 text-white">
                  Semua Mata Pelajaran (Rata-rata Akhir)
                </option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs text-sky-200/85 tabular-nums">
              Menampilkan {students.length} siswa · Standar KKTP: 70
            </div>
          </div>

          {/* Student Grade Table */}
          <div className="embossed-surface rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-sky-950/55 border-b border-sky-200/20 text-sky-100 font-bold">
                    <th className="py-3.5 px-4">Siswa</th>
                    <th className="py-3.5 px-3">NISN</th>
                    <th className="py-3.5 px-3 text-center">Rata-rata Formatif</th>
                    <th className="py-3.5 px-3 text-center">Sumatif</th>
                    <th className="py-3.5 px-3 text-center">Nilai Akhir</th>
                    <th className="py-3.5 px-3 text-center">Predikat</th>
                    <th className="py-3.5 px-3">Capaian Kompetensi Terkini</th>
                    <th className="py-3.5 px-3 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Aksi Rapor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-200/15">
                  {students.map((std) => {
                    let score = 85;
                    let letter = 'B';
                    let desc = '';
                    let isRemedial = false;

                    if (selectedSubjectId === 'all') {
                      const grades = Object.values(std.grades);
                      if (grades.length > 0) {
                        score = Math.round(
                          grades.reduce((a, b) => a + b.finalScore, 0) / grades.length
                        );
                        letter = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'D';
                        isRemedial = grades.some((g) => g.needsRemedial);
                        desc = `Rata-rata 11 mata pelajaran tuntas dengan predikat ${letter}.`;
                      }
                    } else {
                      const targetGrade = std.grades[selectedSubjectId];
                      if (targetGrade) {
                        score = targetGrade.finalScore;
                        letter = targetGrade.letterGrade;
                        desc = targetGrade.competenceDescription;
                        isRemedial = targetGrade.needsRemedial;
                      } else {
                        score = 80;
                        letter = 'B';
                        desc = 'Menunjukkan capaian baik, penugasan berjalan lancar.';
                      }
                    }

                    return (
                      <tr key={std.id} className="hover:bg-sky-400/10 transition-colors">
                        <td className="py-3 px-4 font-semibold text-white flex items-center gap-2.5">
                          {sanitizeImageUrl(std.avatar) ? (
                            <img
                              src={sanitizeImageUrl(std.avatar)}
                              alt={std.name}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-sky-200/40 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-sky-800 text-sky-100 flex items-center justify-center text-[10px] font-bold shrink-0">
                              {std.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div>{std.name}</div>
                            <span className="text-[10px] text-sky-200/75 font-normal">
                              {std.classGroup}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono text-sky-200 tabular-nums">{std.nisn}</td>

                        <td className="py-3 px-3 text-center font-bold text-white tabular-nums">
                          {score}
                        </td>

                        <td className="py-3 px-3 text-center text-sky-100 tabular-nums">85</td>

                        <td className="py-3 px-3 text-center font-bold font-mono text-sm text-amber-300 tabular-nums">
                          {score}
                        </td>

                        <td className="py-3 px-3 text-center font-extrabold">
                          <span
                            className={
                              letter === 'A'
                                ? 'text-emerald-300'
                                : letter === 'B'
                                ? 'text-sky-200'
                                : 'text-amber-300'
                            }
                          >
                            {letter}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-sky-100/85 text-[11px] max-w-xs truncate" title={desc}>
                          {desc}
                        </td>

                        <td className="py-3 px-3 text-center">
                          {isRemedial ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-200 bg-rose-500/20 px-2.5 py-0.5 rounded-md border border-rose-400/40 whitespace-nowrap">
                              <AlertCircle className="w-3 h-3" /> Remedial
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-200 bg-emerald-500/20 px-2.5 py-0.5 rounded-md border border-emerald-400/40 whitespace-nowrap">
                              <CheckCircle2 className="w-3 h-3" /> Tuntas
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => onOpenReportModal(std)}
                            className="embossed-btn px-3 py-1.5 text-white font-semibold rounded-xl flex items-center gap-1.5 ml-auto whitespace-nowrap"
                          >
                            <Printer className="w-3.5 h-3.5 text-sky-200" />
                            <span>Cetak Rapor</span>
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

      {/* TAB 2: MATERIALS & TP MANAGEMENT */}
      {activeTab === 'materials' && (
        <div className="space-y-6">
          {/* Select Subject to Manage */}
          <div className="embossed-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <label className="block text-xs font-bold text-sky-100 mb-1.5">
                Pilih Mata Pelajaran untuk Dikelola:
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={selectedMaterialSubject.id}
                  onChange={(e) => {
                    const found = subjects.find((s) => s.id === e.target.value);
                    if (found) setSelectedMaterialSubject(found);
                  }}
                  className="embossed-well text-xs p-2.5 rounded-xl font-semibold text-white focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                      {s.name} ({s.code}) - {s.tpList.length} TP
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={() => openTpEditor(selectedMaterialSubject)}
              className="embossed-btn px-4 py-2.5 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Tambah Tujuan Pembelajaran (TP) Baru</span>
            </button>
          </div>

          {/* List of TP for selected subject */}
          <div className="space-y-4">
            {selectedMaterialSubject.tpList.map((tp) => (
              <div
                key={tp.id}
                className="embossed-card rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-2 tabular-nums">
                      <span>{tp.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-200">Semester {tp.semester}</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-0.5">
                      {tp.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => onSelectTP(selectedMaterialSubject, tp.id)}
                      className="embossed-well px-3 py-1.5 text-xs font-medium text-sky-100 hover:text-white rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-sky-300" />
                      <span>Lihat Tampilan Siswa</span>
                    </button>

                    <button
                      onClick={() => openTpEditor(selectedMaterialSubject, tp)}
                      className="embossed-btn px-3 py-1.5 text-xs font-semibold text-amber-200 rounded-xl flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Konten</span>
                    </button>

                    <button
                      onClick={() => handleDeleteTP(selectedMaterialSubject.id, tp.id)}
                      className="embossed-well p-2 text-rose-300 hover:text-rose-200 rounded-xl transition-colors"
                      title="Hapus TP"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-sky-100/85 leading-relaxed">
                  {tp.cpSummary}
                </p>

                {/* Media indicators */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-sky-200 pt-2.5 border-t border-sky-200/15 tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-rose-300" />
                    <span>Video: {tp.videoUrl ? 'Tersedia' : 'Belum'}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{tp.images.length} Gambar / Infografis</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-sky-300" />
                    <span>{tp.driveResources.length} File Google Drive</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-amber-300" />
                    <span>{tp.quizQuestions.length} Soal Kuis</span>
                  </div>
                </div>
              </div>
            ))}

            {selectedMaterialSubject.tpList.length === 0 && (
              <div className="embossed-surface text-center py-12 rounded-2xl p-6">
                <BookOpen className="w-10 h-10 text-sky-200/50 mx-auto mb-2" />
                <p className="text-xs text-sky-200/80">Belum ada TP pada mata pelajaran ini.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ACCOUNTS MANAGEMENT & EXCEL UPLOADER */}
      {activeTab === 'accounts' && (
        <div className="space-y-6">
          {/* Hidden File Input for Excel Upload */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".xlsx,.xls,.csv"
            className="hidden"
          />

          {/* Action Bar for Excel and Accounts */}
          <div className="embossed-surface rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5 mb-1">
                <FileSpreadsheet className="w-4 h-4 text-amber-300" />
                <span>Pusat Data Akun · Format Microsoft Excel (.xlsx / .csv)</span>
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">
                Import &amp; Kelola Akun Guru dan Siswa
              </h3>
              <p className="text-xs text-sky-100/85">
                Tambah akun baru secara manual atau upload file Excel data akun guru &amp; siswa sekaligus secara massal.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Tombol Mode Hapus Akun */}
              <button
                onClick={() => {
                  sound.playTick();
                  setIsDeleteMode(!isDeleteMode);
                  if (isDeleteMode) setSelectedAccountIds([]);
                }}
                className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  isDeleteMode
                    ? 'embossed-raised border-rose-400/60 text-rose-100 bg-rose-600/50'
                    : 'embossed-well text-rose-200 hover:text-white border-rose-400/35'
                }`}
                title="Buka mode seleksi untuk menghapus akun secara satuan atau sekaligus"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleteMode ? 'Tutup Mode Hapus' : 'Mode Hapus Akun'}</span>
              </button>

              <button
                onClick={downloadAccountTemplate}
                className="embossed-well px-3.5 py-2 text-xs font-medium text-sky-100 hover:text-white rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
                title="Unduh contoh format kolom Excel yang siap diisi"
              >
                <Download className="w-3.5 h-3.5 text-sky-300" />
                <span>Unduh Template Excel</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isParsingExcel}
                className="embossed-btn px-4 py-2 text-xs font-bold text-amber-200 rounded-xl flex items-center gap-1.5 whitespace-nowrap"
              >
                <Upload className="w-4 h-4 text-amber-300" />
                <span>{isParsingExcel ? 'Membaca File...' : 'Upload File Excel Akun'}</span>
              </button>

              <button
                onClick={() => setIsManualModalOpen(true)}
                className="embossed-btn px-3.5 py-2 text-xs font-semibold text-white rounded-xl flex items-center gap-1.5 whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5 text-sky-200" />
                <span>+ Tambah Manual</span>
              </button>

              <button
                onClick={() => exportAccountsToExcel(teachers, students)}
                className="embossed-btn px-3.5 py-2 text-xs font-semibold text-emerald-200 border-emerald-400/40 rounded-xl flex items-center gap-1.5 whitespace-nowrap"
                title="Unduh rekapitulasi data akun lengkap dalam format Excel"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
                <span>Ekspor ke Excel</span>
              </button>
            </div>
          </div>

          {/* Banner Status Mode Hapus Aktif */}
          {isDeleteMode && (
            <div className="embossed-surface border-rose-400/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="embossed-raised w-9 h-9 rounded-xl bg-rose-600/50 border-rose-300/40 text-white flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <span>Mode Hapus Akun Sedang Aktif</span>
                    <span className="embossed-well text-[10px] font-extrabold text-rose-200 px-2 py-0.5 rounded-md tabular-nums">
                      {selectedAccountIds.length} Akun Dipilih
                    </span>
                  </div>
                  <p className="text-[11px] text-rose-100/85">
                    Centang kotak pada baris akun yang ingin dihapus, lalu klik tombol &quot;Hapus Akun Terpilih&quot;.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleToggleSelectAll}
                  className="embossed-well px-3 py-1.5 text-xs font-semibold text-white rounded-xl transition-colors whitespace-nowrap"
                >
                  {getFilteredAccountIds().length > 0 &&
                  getFilteredAccountIds().every((id) => selectedAccountIds.includes(id))
                    ? 'Batalkan Pilih Semua'
                    : 'Pilih Semua Akun'}
                </button>

                <button
                  onClick={handleExecuteBulkDelete}
                  disabled={selectedAccountIds.length === 0}
                  className={`px-4 py-1.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    selectedAccountIds.length > 0
                      ? 'embossed-btn border-rose-400/60 text-rose-100 cursor-pointer'
                      : 'embossed-well text-sky-200/40 cursor-not-allowed'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus ({selectedAccountIds.length}) Akun</span>
                </button>
              </div>
            </div>
          )}

          {/* Filter Bar & Search */}
          <div className="embossed-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl">
            {/* Role Filter Tabs */}
            <div className="embossed-well flex items-center gap-1.5 p-1 rounded-xl overflow-x-auto">
              <button
                onClick={() => setAccountFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap tabular-nums ${
                  accountFilter === 'all'
                    ? 'embossed-raised text-white font-semibold'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                Semua Akun ({teachers.length + students.length})
              </button>

              <button
                onClick={() => setAccountFilter('guru')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap tabular-nums ${
                  accountFilter === 'guru'
                    ? 'embossed-raised text-white font-semibold'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                Akun Guru ({teachers.length})
              </button>

              <button
                onClick={() => setAccountFilter('siswa')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap tabular-nums ${
                  accountFilter === 'siswa'
                    ? 'embossed-raised text-white font-semibold'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                Akun Siswa ({students.length})
              </button>
            </div>

            {/* Search Input */}
            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-sky-200/75" />
              <input
                type="text"
                value={accountSearch}
                onChange={(e) => setAccountSearch(e.target.value)}
                placeholder="Cari nama, NIP, NISN, atau kelas..."
                className="embossed-well w-full pl-9 pr-4 py-2 text-xs text-white placeholder-sky-200/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
              />
            </div>
          </div>

          {/* Accounts Directory Table */}
          <div className="embossed-surface rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-sky-950/55 border-b border-sky-200/20 text-sky-100 font-bold">
                    {isDeleteMode && (
                      <th className="py-3.5 px-3 w-10 text-center">
                        <button
                          type="button"
                          onClick={handleToggleSelectAll}
                          className="text-sky-200 hover:text-rose-300"
                          title="Pilih / Batalkan Semua"
                        >
                          {getFilteredAccountIds().length > 0 &&
                          getFilteredAccountIds().every((id) => selectedAccountIds.includes(id)) ? (
                            <CheckSquare className="w-4 h-4 text-rose-300" />
                          ) : (
                            <Square className="w-4 h-4 text-sky-200/70" />
                          )}
                        </button>
                      </th>
                    )}
                    <th className="py-3.5 px-4">Nama Lengkap &amp; Profil</th>
                    <th className="py-3.5 px-3">Peran Akun</th>
                    <th className="py-3.5 px-3">Nomor Induk (NIP / NISN)</th>
                    <th className="py-3.5 px-3">Mapel / Kelas Rombel</th>
                    <th className="py-3.5 px-3">Email &amp; Kontak</th>
                    <th className="py-3.5 px-3 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-200/15">
                  {/* TEACHERS LIST */}
                  {(accountFilter === 'all' || accountFilter === 'guru') &&
                    teachers
                      .filter(
                        (t) =>
                          t.name.toLowerCase().includes(accountSearch.toLowerCase()) ||
                          t.nip.toLowerCase().includes(accountSearch.toLowerCase()) ||
                          t.subjectName.toLowerCase().includes(accountSearch.toLowerCase())
                      )
                      .map((t) => {
                        const isSelected = selectedAccountIds.includes(t.id);
                        return (
                          <tr
                            key={t.id}
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-rose-500/20'
                                : 'hover:bg-sky-400/10'
                            }`}
                          >
                            {isDeleteMode && (
                              <td className="py-3 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSelectAccount(t.id)}
                                  className="text-sky-200/80 hover:text-rose-300"
                                >
                                  {isSelected ? (
                                    <CheckSquare className="w-4 h-4 text-rose-300" />
                                  ) : (
                                    <Square className="w-4 h-4 text-sky-200/60" />
                                  )}
                                </button>
                              </td>
                            )}

                            <td className="py-3 px-4 font-semibold text-white flex items-center gap-3">
                              {sanitizeImageUrl(t.avatar) ? (
                                <img
                                  src={sanitizeImageUrl(t.avatar)}
                                  alt={t.name}
                                  referrerPolicy="no-referrer"
                                  className="w-8 h-8 rounded-full object-cover border border-amber-300/60 shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-amber-900/60 text-amber-200 flex items-center justify-center text-[10px] font-bold shrink-0">
                                  {t.name.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div>{t.name}</div>
                                <span className="text-[10px] text-sky-200/75 font-normal">
                                  {t.role}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border whitespace-nowrap ${
                                  t.role === 'Admin'
                                    ? 'text-amber-200 bg-amber-500/20 border-amber-300/40'
                                    : 'text-sky-100 bg-sky-500/20 border-sky-300/40'
                                }`}
                              >
                                <GraduationCap className="w-3.5 h-3.5" /> {t.role === 'Admin' ? 'Admin' : 'Guru'}
                              </span>
                            </td>

                            <td className="py-3 px-3 font-mono text-sky-200 font-medium tabular-nums">
                              {t.nip}
                            </td>

                            <td className="py-3 px-3 text-white font-medium">
                              {t.subjectName}
                            </td>

                            <td className="py-3 px-3 text-sky-200/85 font-mono text-[11px]">
                              {t.email}
                            </td>

                            <td className="py-3 px-3 text-center">
                              <span className="inline-block text-[10px] font-bold text-emerald-200 bg-emerald-500/20 px-2 py-0.5 rounded-md border border-emerald-400/40">
                                {t.status}
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleDeleteTeacher(t.id)}
                                  className="embossed-well p-1.5 text-sky-200/75 hover:text-rose-300 rounded-lg transition-colors"
                                  title="Hapus Akun Guru"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                  {/* STUDENTS LIST */}
                  {(accountFilter === 'all' || accountFilter === 'siswa') &&
                    students
                      .filter(
                        (s) =>
                          s.name.toLowerCase().includes(accountSearch.toLowerCase()) ||
                          s.nisn.toLowerCase().includes(accountSearch.toLowerCase()) ||
                          s.classGroup.toLowerCase().includes(accountSearch.toLowerCase())
                      )
                      .map((s) => {
                        const isSelected = selectedAccountIds.includes(s.id);
                        return (
                          <tr
                            key={s.id}
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-rose-500/20'
                                : 'hover:bg-sky-400/10'
                            }`}
                          >
                            {isDeleteMode && (
                              <td className="py-3 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSelectAccount(s.id)}
                                  className="text-sky-200/80 hover:text-rose-300"
                                >
                                  {isSelected ? (
                                    <CheckSquare className="w-4 h-4 text-rose-300" />
                                  ) : (
                                    <Square className="w-4 h-4 text-sky-200/60" />
                                  )}
                                </button>
                              </td>
                            )}

                            <td className="py-3 px-4 font-semibold text-white flex items-center gap-3">
                              {sanitizeImageUrl(s.avatar) ? (
                                <img
                                  src={sanitizeImageUrl(s.avatar)}
                                  alt={s.name}
                                  referrerPolicy="no-referrer"
                                  className="w-8 h-8 rounded-full object-cover border border-sky-300/60 shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-sky-800 text-sky-100 flex items-center justify-center text-[10px] font-bold shrink-0">
                                  {s.name.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div>{s.name}</div>
                                <span className="text-[10px] text-sky-200/75 font-normal tabular-nums">
                                  Level {s.level} · {s.xp} XP
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-100 bg-sky-500/20 px-2 py-0.5 rounded-md border border-sky-300/40 whitespace-nowrap">
                                <UserCheck className="w-3.5 h-3.5 text-sky-300" /> Siswa
                              </span>
                            </td>

                            <td className="py-3 px-3 font-mono text-sky-200 font-medium tabular-nums">
                              {s.nisn}
                            </td>

                            <td className="py-3 px-3 text-white font-medium">
                              {s.classGroup} (Gender: {s.gender})
                            </td>

                            <td className="py-3 px-3 text-sky-200/85 font-mono text-[11px]">
                              {s.email || `${s.nisn}@siswa.belajar.id`}
                            </td>

                            <td className="py-3 px-3 text-center">
                              <span className="inline-block text-[10px] font-bold text-emerald-200 bg-emerald-500/20 px-2 py-0.5 rounded-md border border-emerald-400/40">
                                Aktif
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleDeleteStudent(s.id)}
                                  className="embossed-well p-1.5 text-sky-200/75 hover:text-rose-300 rounded-lg transition-colors"
                                  title="Hapus Akun Siswa"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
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

      {/* MODAL EDITOR TP (Create & Edit) */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 overflow-y-auto">
          <div className="embossed-surface rounded-3xl max-w-3xl w-full my-6 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="embossed-topbar px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="embossed-raised w-8 h-8 rounded-xl flex items-center justify-center">
                  <Edit3 className="w-4 h-4 text-amber-300" />
                </div>
                <span className="text-sm font-bold text-white">
                  {editingTp ? `Edit Materi: ${editingTp.code}` : `Tambah TP Baru (${selectedMaterialSubject.name})`}
                </span>
              </div>
              <button
                onClick={() => setIsEditorOpen(false)}
                className="embossed-well text-sky-200 hover:text-white p-1.5 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto text-xs">
              {/* Row 1: Code and Title */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-sky-100 mb-1.5">Kode TP:</label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="misal TP 1.3"
                    className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-sky-100 mb-1.5">Judul Materi TP:</label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Judul materi pembelajaran..."
                    className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                </div>
              </div>

              {/* Capaian Pembelajaran */}
              <div>
                <label className="block font-bold text-sky-100 mb-1.5">
                  Capaian Pembelajaran (CP) Terkait:
                </label>
                <textarea
                  rows={2}
                  value={formCpSummary}
                  onChange={(e) => setFormCpSummary(e.target.value)}
                  placeholder="Rumusan capaian kompetensi siswa..."
                  className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                />
              </div>

              {/* Deskripsi & Ringkasan */}
              <div>
                <label className="block font-bold text-sky-100 mb-1.5">
                  Deskripsi / Rangkuman Materi Ajar:
                </label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Penjelasan ringkas materi yang dapat dibaca siswa..."
                  className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                />
              </div>

              {/* Video Embed */}
              <div className="embossed-card p-4 rounded-2xl space-y-2.5">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-rose-300" />
                  <span>Sematkan Video Pembelajaran (YouTube / Google Drive Video):</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={formVideoTitle}
                    onChange={(e) => setFormVideoTitle(e.target.value)}
                    placeholder="Judul Video (opsional)"
                    className="embossed-well p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                  <input
                    type="text"
                    value={formVideoUrl}
                    onChange={(e) => setFormVideoUrl(e.target.value)}
                    placeholder="URL Video YouTube atau Google Drive"
                    className="embossed-well p-2.5 text-white placeholder-sky-200/50 rounded-xl font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                </div>
              </div>

              {/* Google Drive Integration */}
              <div className="embossed-card p-4 rounded-2xl space-y-3">
                <div className="font-bold text-white flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <HardDrive className="w-4 h-4 text-sky-300" />
                    Penyimpanan Google Drive Efisien ({formDriveResources.length} File)
                  </span>
                  <span className="text-[11px] font-normal text-sky-200/80">
                    Otomatis dikonversi ke pratinjau live
                  </span>
                </div>

                {/* Existing Drive List */}
                <div className="space-y-1.5">
                  {formDriveResources.map((res, idx) => (
                    <div
                      key={res.id || idx}
                      className="embossed-well p-2.5 rounded-xl flex items-center justify-between gap-2"
                    >
                      <div className="truncate">
                        <span className="font-bold text-white">{res.title}</span>
                        <span className="text-sky-200/70 text-[10px] ml-2 truncate">({res.driveUrl})</span>
                      </div>
                      <button
                        onClick={() =>
                          setFormDriveResources(formDriveResources.filter((_, i) => i !== idx))
                        }
                        className="text-rose-300 hover:text-rose-200 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add Drive item input */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <input
                    type="text"
                    value={newDriveTitle}
                    onChange={(e) => setNewDriveTitle(e.target.value)}
                    placeholder="Nama File (cth: Slide Presentasi Modul)"
                    className="embossed-well p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDriveUrl}
                      onChange={(e) => setNewDriveUrl(e.target.value)}
                      placeholder="Tautan Share Google Drive..."
                      className="embossed-well p-2.5 text-white placeholder-sky-200/50 rounded-xl font-mono text-[11px] flex-1 focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newDriveTitle || !newDriveUrl) return;
                        const safeDriveUrl = sanitizeExternalUrl(newDriveUrl);
                        if (!safeDriveUrl) {
                          showFeedback('error', 'URL Google Drive harus menggunakan https:// yang valid.');
                          return;
                        }
                        const parsed = parseGoogleDriveUrl(safeDriveUrl);
                        setFormDriveResources([
                          ...formDriveResources,
                          {
                            id: `dr-${Date.now()}`,
                            title: newDriveTitle.trim(),
                            driveUrl: parsed.directUrl || safeDriveUrl,
                            fileType: parsed.detectedType,
                            sizeInfo: 'Google Drive',
                          },
                        ]);
                        setNewDriveTitle('');
                        setNewDriveUrl('');
                      }}
                      className="embossed-btn px-3 py-1.5 text-white rounded-xl font-semibold shrink-0 whitespace-nowrap"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>
              </div>

              {/* Gambar & Infografis */}
              <div className="embossed-card p-4 rounded-2xl space-y-3">
                <div className="font-bold text-white flex items-center justify-between">
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <ImageIcon className="w-4 h-4 text-emerald-300" />
                    Gambar &amp; Infografis Materi ({formImages.length} Gambar)
                  </span>
                </div>

                <div className="space-y-1.5">
                  {formImages.map((img, idx) => (
                    <div
                      key={img.id || idx}
                      className="embossed-well p-2.5 rounded-xl flex items-center justify-between gap-2"
                    >
                      <div className="truncate">
                        <span className="font-bold text-white">{img.title}</span>
                        <span className="text-sky-200/70 text-[10px] ml-2 truncate">({img.url})</span>
                      </div>
                      <button
                        onClick={() => setFormImages(formImages.filter((_, i) => i !== idx))}
                        className="text-rose-300 hover:text-rose-200 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <input
                    type="text"
                    value={newImageTitle}
                    onChange={(e) => setNewImageTitle(e.target.value)}
                    placeholder="Judul Gambar"
                    className="embossed-well p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                  <input
                    type="text"
                    value={newImageCaption}
                    onChange={(e) => setNewImageCaption(e.target.value)}
                    placeholder="Keterangan / Kepsen"
                    className="embossed-well p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="URL Gambar..."
                      className="embossed-well p-2.5 text-white placeholder-sky-200/50 rounded-xl font-mono text-[11px] flex-1 focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newImageTitle || !newImageUrl) return;
                        const safeImg = sanitizeImageUrl(newImageUrl);
                        if (!safeImg) {
                          showFeedback('error', 'URL gambar harus menggunakan https:// atau data image PNG/JPEG/WEBP yang valid.');
                          return;
                        }
                        setFormImages([
                          ...formImages,
                          {
                            id: `img-${Date.now()}`,
                            title: newImageTitle.trim(),
                            caption: newImageCaption.trim() || newImageTitle.trim(),
                            url: safeImg,
                          },
                        ]);
                        setNewImageTitle('');
                        setNewImageCaption('');
                        setNewImageUrl('');
                      }}
                      className="embossed-btn px-3 py-1.5 text-emerald-200 border-emerald-400/40 rounded-xl font-semibold shrink-0 whitespace-nowrap"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="embossed-topbar px-6 py-4 border-t border-sky-200/20 flex items-center justify-between">
              <button
                onClick={() => setIsEditorOpen(false)}
                className="embossed-well px-4 py-2 text-xs font-medium text-sky-100 hover:text-white rounded-xl"
              >
                Batal
              </button>
              <button
                onClick={handleSaveTP}
                className="embossed-btn px-6 py-2 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="w-4 h-4 text-sky-200" />
                <span>Simpan Perubahan TP</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: PREVIEW HASIL IMPORT FILE EXCEL */}
      {isExcelPreviewOpen && excelPreviewData && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="embossed-surface rounded-3xl max-w-3xl w-full my-6 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="embossed-topbar px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="embossed-raised w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                  <FileCheck className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Pratinjau Data Import Excel
                  </h3>
                  <p className="text-[11px] text-sky-200/80">
                    Periksa data akun guru dan siswa yang berhasil diekstrak sebelum digabungkan.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsExcelPreviewOpen(false)}
                className="embossed-well text-sky-200 hover:text-white p-1.5 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-5 overflow-y-auto text-xs">
              {/* Summary Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="embossed-card p-3.5 rounded-2xl text-center">
                  <div className="text-sky-200/85 text-[11px]">Total Baris Terbaca</div>
                  <div className="text-lg font-bold font-mono text-white tabular-nums mt-0.5">
                    {excelPreviewData.totalRows}
                  </div>
                </div>

                <div className="embossed-card p-3.5 rounded-2xl text-center">
                  <div className="text-amber-300 text-[11px] font-semibold">Akun Guru Terdeteksi</div>
                  <div className="text-lg font-bold font-mono text-amber-300 tabular-nums mt-0.5">
                    {excelPreviewData.teachers.length}
                  </div>
                </div>

                <div className="embossed-card p-3.5 rounded-2xl text-center">
                  <div className="text-sky-200 text-[11px] font-semibold">Akun Siswa Terdeteksi</div>
                  <div className="text-lg font-bold font-mono text-sky-200 tabular-nums mt-0.5">
                    {excelPreviewData.students.length}
                  </div>
                </div>
              </div>

              {/* Error Warnings (if any) */}
              {excelPreviewData.errors.length > 0 && (
                <div className="embossed-well p-3.5 border-rose-400/50 rounded-2xl text-rose-200 text-[11px] space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Peringatan Baris:
                  </div>
                  {excelPreviewData.errors.map((err, i) => (
                    <div key={i}>{err}</div>
                  ))}
                </div>
              )}

              {/* Data Preview Table */}
              <div className="embossed-well rounded-2xl overflow-hidden">
                <div className="max-h-64 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-sky-950/80 text-sky-100 sticky top-0 font-bold border-b border-sky-200/20">
                      <tr>
                        <th className="py-2.5 px-3">Peran</th>
                        <th className="py-2.5 px-3">Nama Lengkap</th>
                        <th className="py-2.5 px-3">NIP / NISN</th>
                        <th className="py-2.5 px-3">Mapel / Kelas</th>
                        <th className="py-2.5 px-3">Email</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-200/15">
                      {excelPreviewData.teachers.map((t, idx) => (
                        <tr key={`tch-${idx}`} className="hover:bg-sky-400/10">
                          <td className="py-2 px-3">
                            <span className="font-bold text-amber-200 bg-amber-500/20 px-2 py-0.5 rounded-md border border-amber-300/40 text-[10px]">
                              Guru
                            </span>
                          </td>
                          <td className="py-2 px-3 font-semibold text-white">{t.name}</td>
                          <td className="py-2 px-3 font-mono text-sky-200 tabular-nums">{t.nip}</td>
                          <td className="py-2 px-3 text-sky-100">{t.subjectName}</td>
                          <td className="py-2 px-3 text-sky-200/80 font-mono text-[10px]">{t.email}</td>
                        </tr>
                      ))}

                      {excelPreviewData.students.map((s, idx) => (
                        <tr key={`std-${idx}`} className="hover:bg-sky-400/10">
                          <td className="py-2 px-3">
                            <span className="font-bold text-sky-100 bg-sky-500/20 px-2 py-0.5 rounded-md border border-sky-300/40 text-[10px]">
                              Siswa
                            </span>
                          </td>
                          <td className="py-2 px-3 font-semibold text-white">{s.name}</td>
                          <td className="py-2 px-3 font-mono text-sky-200 tabular-nums">{s.nisn}</td>
                          <td className="py-2 px-3 text-sky-100">{s.classGroup}</td>
                          <td className="py-2 px-3 text-sky-200/80 font-mono text-[10px]">
                            {s.nisn}@siswa.belajar.id
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="embossed-topbar px-6 py-4 border-t border-sky-200/20 flex items-center justify-between">
              <button
                onClick={() => setIsExcelPreviewOpen(false)}
                className="embossed-well px-4 py-2 text-xs font-medium text-sky-100 hover:text-white rounded-xl"
              >
                Batal
              </button>

              <button
                onClick={handleCommitImport}
                className="embossed-btn px-6 py-2.5 text-emerald-200 border-emerald-400/40 font-bold rounded-xl text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>Konfirmasi &amp; Simpan ke Sistem</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: TAMBAH AKUN MANUAL */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="embossed-surface rounded-3xl max-w-lg w-full my-6 overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="embossed-topbar px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="embossed-raised w-8 h-8 rounded-xl flex items-center justify-center">
                  <UserPlus className="w-4 h-4 text-amber-300" />
                </div>
                <h3 className="text-sm font-bold text-white">
                  Tambah Akun Baru (Manual)
                </h3>
              </div>
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="embossed-well text-sky-200 hover:text-white p-1.5 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Content */}
            <div className="p-6 space-y-4 text-xs overflow-y-auto max-h-[75vh]">
              {/* Role Radio Picker */}
              <div>
                <label className="block font-bold text-sky-100 mb-1.5">Pilih Peran Akun:</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setManualRole('guru')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      manualRole === 'guru'
                        ? 'embossed-raised text-amber-200 ring-2 ring-amber-300/40'
                        : 'embossed-card text-sky-100/80 hover:text-white'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>Akun Guru</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setManualRole('siswa')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      manualRole === 'siswa'
                        ? 'embossed-raised text-white ring-2 ring-sky-200/50'
                        : 'embossed-card text-sky-100/80 hover:text-white'
                    }`}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Akun Siswa</span>
                  </button>
                </div>
              </div>

              {/* Nama Lengkap */}
              <div>
                <label className="block font-bold text-sky-100 mb-1.5">
                  Nama Lengkap (disertai gelar jika guru):
                </label>
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder={manualRole === 'guru' ? 'Cth: Yana Periyana, S.Pd., M.Si.' : 'Cth: Bagas Alamsyah'}
                  className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                />
              </div>

              {/* NIP / NISN */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-sky-100 mb-1.5">
                    {manualRole === 'guru' ? 'NIP (Nomor Induk Pegawai)' : 'NISN (Nomor Induk Siswa)'}:
                  </label>
                  <input
                    type="text"
                    value={manualId}
                    onChange={(e) => setManualId(e.target.value)}
                    placeholder={manualRole === 'guru' ? '19820512...' : '0089123...'}
                    className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                </div>

                <div>
                  <label className="block font-bold text-sky-100 mb-1.5">Jenis Kelamin:</label>
                  <select
                    value={manualGender}
                    onChange={(e) => setManualGender(e.target.value as 'L' | 'P')}
                    className="embossed-well w-full p-2.5 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  >
                    <option value="L" className="bg-slate-900 text-white">Laki-Laki (L)</option>
                    <option value="P" className="bg-slate-900 text-white">Perempuan (P)</option>
                  </select>
                </div>
              </div>

              {/* Mapel atau Kelas */}
              <div>
                <label className="block font-bold text-sky-100 mb-1.5">
                  {manualRole === 'guru' ? 'Mata Pelajaran yang Diampu:' : 'Kelas / Rombel Belajar:'}
                </label>
                <input
                  type="text"
                  value={manualClassOrSubject}
                  onChange={(e) => setManualClassOrSubject(e.target.value)}
                  placeholder={manualRole === 'guru' ? 'Cth: Ilmu Pengetahuan Alam (IPA)' : 'Cth: Kelas VII-A'}
                  className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                />
              </div>

              {/* Username & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-sky-100 mb-1.5">
                    Username / Nama Pengguna:
                  </label>
                  <input
                    type="text"
                    value={manualUsername}
                    onChange={(e) => setManualUsername(e.target.value)}
                    placeholder={manualRole === 'guru' ? 'Cth: guru.ipa' : 'Cth: ahmad'}
                    className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                </div>

                <div>
                  <label className="block font-bold text-sky-100 mb-1.5">
                    Email Login Firebase Auth:
                  </label>
                  <input
                    type="email"
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    placeholder={manualRole === 'guru' ? 'nama@guru.smp.belajar.id' : 'nama@siswa.belajar.id'}
                    className="embossed-well w-full p-2.5 text-white placeholder-sky-200/50 rounded-xl font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                  />
                </div>
              </div>

              <div className="embossed-well p-3 rounded-xl text-[11px] text-sky-200/85">
                Autentikasi kata sandi dikelola langsung oleh Firebase Authentication (Google Sign-In / Email Terdaftar), bukan disimpan sebagai password bawaan di browser.
              </div>
            </div>

            {/* Modal Footer */}
            <div className="embossed-topbar px-6 py-4 border-t border-sky-200/20 flex items-center justify-between">
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="embossed-well px-4 py-2 text-xs font-medium text-sky-100 hover:text-white rounded-xl"
              >
                Batal
              </button>

              <button
                onClick={handleSaveManualAccount}
                className="embossed-btn px-6 py-2.5 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="w-4 h-4 text-sky-200" />
                <span>Simpan Akun Baru</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="embossed-surface rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-white">{confirmModal.title}</h3>
            <p className="text-xs text-sky-100/85 leading-relaxed">{confirmModal.message}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="embossed-well px-4 py-2 rounded-xl text-xs font-semibold text-sky-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Toast */}
      {feedbackMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-2.5 text-xs font-bold ${
            feedbackMsg.type === 'success'
              ? 'bg-[#0f1f3d] text-white border-amber-400'
              : 'bg-rose-700 text-white border-rose-300'
          }`}
        >
          {feedbackMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-200 shrink-0" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}
    </div>
  );
};
