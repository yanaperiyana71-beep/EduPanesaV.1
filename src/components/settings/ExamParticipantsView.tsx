import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  IdCard,
  Search,
  Printer,
  Download,
  FileSpreadsheet,
  Plus,
  Pencil,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Student } from '../../types';
import { useFirestoreSync } from '../../context/FirestoreSyncContext';
import { sanitizeSpreadsheetCell } from '../../utils/excelHelper';

interface ExamParticipantMeta {
  examNumber: string;
  room: string;
  session: string;
  status: 'Siap Ujian' | 'Hadir' | 'Susulan';
}

const EXAM_META_STORAGE_KEY = 'edusmart_exam_participants_meta_v1';

function sanitizeStoredExamMeta(raw: unknown): Record<string, ExamParticipantMeta> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, ExamParticipantMeta> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([key, val]) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
    if (!val || typeof val !== 'object') return;
    const item = val as Record<string, unknown>;
    const status =
      item.status === 'Hadir' || item.status === 'Susulan' ? item.status : 'Siap Ujian';
    clean[key] = {
      examNumber: String(item.examNumber || 'UJ-2026-001'),
      room: String(item.room || 'Ruang 01'),
      session: String(item.session || 'Sesi 1 (07.30 - 09.30)'),
      status,
    };
  });
  return clean;
}

function generateEphemeralPin(): string {
  const bytes = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    return String(100000 + (bytes[0] % 900000));
  }
  return String(100000 + Math.floor(Math.random() * 900000));
}

interface ExamParticipantsViewProps {
  localStudents: Student[];
  onUpdateLocalStudents: (updated: Student[]) => void;
}

export const ExamParticipantsView: React.FC<ExamParticipantsViewProps> = ({
  localStudents,
  onUpdateLocalStudents,
}) => {
  const {
    students: cloudStudents,
    classes: cloudClasses,
    school,
  } = useFirestoreSync();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('all');
  const [filterRoom, setFilterRoom] = useState('all');

  const [examMetaMap, setExamMetaMap] = useState<Record<string, ExamParticipantMeta>>(() => {
    try {
      const raw = localStorage.getItem(EXAM_META_STORAGE_KEY);
      const parsed = raw ? sanitizeStoredExamMeta(JSON.parse(raw)) : {};
      // Strip legacy persisted PIN values immediately
      localStorage.setItem(EXAM_META_STORAGE_KEY, JSON.stringify(parsed));
      return parsed;
    } catch {
      return {};
    }
  });
  // Ephemeral exam PINs kept strictly in JS memory per session (never stored in localStorage)
  const [sessionPins, setSessionPins] = useState<Record<string, string>>({});

  // Add / Edit modal state
  const [editingStudentKey, setEditingStudentKey] = useState<string | null>(null);
  const [formExamNumber, setFormExamNumber] = useState('');
  const [formRoom, setFormRoom] = useState('Ruang 01');
  const [formSession, setFormSession] = useState('Sesi 1 (07.30 - 09.30)');
  const [formPin, setFormPin] = useState('');
  const [formStatus, setFormStatus] = useState<'Siap Ujian' | 'Hadir' | 'Susulan'>('Siap Ujian');

  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentNisn, setNewStudentNisn] = useState('');
  const [newStudentClass, setNewStudentClass] = useState('VII-A');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        EXAM_META_STORAGE_KEY,
        JSON.stringify(sanitizeStoredExamMeta(examMetaMap))
      );
    } catch {
      // ignore storage errors
    }
  }, [examMetaMap]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Unified participant rows (prefers Cloud Firestore roster when connected, merged with local students)
  const unifiedStudents = useMemo(() => {
    const byNisn = new Map<
      string,
      { key: string; nisn: string; name: string; className: string; gender: 'L' | 'P' }
    >();

    for (const s of localStudents) {
      byNisn.set(s.nisn, {
        key: s.nisn,
        nisn: s.nisn,
        name: s.name,
        className: s.classGroup || 'Kelas VII-A',
        gender: s.gender,
      });
    }

    for (const cs of cloudStudents) {
      const clsName =
        cloudClasses.find((c) => c.id === cs.classId)?.name || cs.className || 'VII-A';
      byNisn.set(cs.nisn, {
        key: cs.nisn,
        nisn: cs.nisn,
        name: cs.name,
        className: clsName,
        gender: cs.gender,
      });
    }

    return Array.from(byNisn.values())
      .sort((a, b) => a.name.localeCompare(b.name, 'id'))
      .map((item, idx) => {
        const saved = examMetaMap[item.key];
        const fallbackNum = `UJ-2026-${String(idx + 1).padStart(3, '0')}`;
        const meta: ExamParticipantMeta = saved || {
          examNumber: fallbackNum,
          room: idx % 2 === 0 ? 'Ruang 01' : 'Ruang 02',
          session: 'Sesi 1 (07.30 - 09.30)',
          status: 'Siap Ujian',
        };
        const pin = sessionPins[item.key] || '------';
        return { ...item, ...meta, pin };
      });
  }, [localStudents, cloudStudents, cloudClasses, examMetaMap, sessionPins]);

  const classOptions = Array.from(new Set(unifiedStudents.map((s) => s.className))).sort();
  const roomOptions = Array.from(new Set(unifiedStudents.map((s) => s.room))).sort();

  const filteredParticipants = unifiedStudents.filter((p) => {
    const matchClass = filterClass === 'all' || p.className === filterClass;
    const matchRoom = filterRoom === 'all' || p.room === filterRoom;
    const q = searchQuery.trim().toLowerCase();
    const matchQ =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.nisn.toLowerCase().includes(q) ||
      p.examNumber.toLowerCase().includes(q);
    return matchClass && matchRoom && matchQ;
  });

  const handleSaveParticipantMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudentKey) return;
    setExamMetaMap((prev) => ({
      ...prev,
      [editingStudentKey]: {
        examNumber: formExamNumber.trim() || 'UJ-2026-001',
        room: formRoom.trim() || 'Ruang 01',
        session: formSession.trim() || 'Sesi 1',
        status: formStatus,
      },
    }));
    const nextPin = formPin.trim();
    if (nextPin && nextPin !== '------') {
      setSessionPins((prev) => ({ ...prev, [editingStudentKey]: nextPin }));
    }
    setEditingStudentKey(null);
    setToast({ type: 'success', message: 'Data peserta ujian berhasil diperbarui (PIN hanya disimpan di memori sesi).' });
  };

  const handleGenerateAllPins = () => {
    const next: Record<string, string> = {};
    unifiedStudents.forEach((p) => {
      next[p.key] = generateEphemeralPin();
    });
    setSessionPins(next);
    setToast({ type: 'success', message: 'PIN sesi ujian acak baru dibuat untuk sesi saat ini.' });
  };

  const handleAddLocalStudentParticipant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim() || !newStudentNisn.trim()) {
      setToast({ type: 'error', message: 'Nama dan NISN peserta ujian wajib diisi.' });
      return;
    }
    if (unifiedStudents.some((s) => s.nisn === newStudentNisn.trim())) {
      setToast({ type: 'error', message: 'NISN sudah terdaftar di daftar peserta.' });
      return;
    }
    const created: Student = {
      id: `std-${Date.now()}`,
      name: newStudentName.trim(),
      nisn: newStudentNisn.trim(),
      gender: 'L',
      classGroup: newStudentClass.trim() || 'Kelas VII-A',
      schoolName: school?.name || 'SMP Negeri 1 Merdeka Belajar',
      avatar:
        'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=150&q=80',
      xp: 0,
      level: 1,
      streakDays: 0,
      completedTpIds: [],
      grades: {},
      badges: [],
      username: newStudentNisn.trim(),
      email: `${newStudentNisn.trim()}@siswa.belajar.id`,
    };
    onUpdateLocalStudents([...localStudents, created]);
    setNewStudentName('');
    setNewStudentNisn('');
    setIsAddModalOpen(false);
    setToast({ type: 'success', message: 'Peserta ujian baru berhasil ditambahkan.' });
  };

  const handleExportExcel = () => {
    const header = [
      [sanitizeSpreadsheetCell(school?.name || 'SMP NEGERI 1 MERDEKA BELAJAR')],
      ['DAFTAR PESERTA UJIAN (ASTS / ASAS / KUIS TERJADWAL)'],
      [],
      ['No', 'Nomor Peserta', 'NISN', 'Nama Peserta Didik', 'Kelas', 'Ruang', 'Sesi', 'PIN Ujian', 'Status'],
    ];
    const rows = filteredParticipants.map((p, idx) => [
      idx + 1,
      sanitizeSpreadsheetCell(p.examNumber),
      sanitizeSpreadsheetCell(p.nisn),
      sanitizeSpreadsheetCell(p.name),
      sanitizeSpreadsheetCell(p.className),
      sanitizeSpreadsheetCell(p.room),
      sanitizeSpreadsheetCell(p.session),
      sanitizeSpreadsheetCell(p.pin),
      sanitizeSpreadsheetCell(p.status),
    ]);
    const ws = XLSX.utils.aoa_to_sheet([...header, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Peserta Ujian');
    XLSX.writeFile(wb, 'Daftar_Peserta_Ujian_EDUSMART.xlsx');
  };

  const handleDownloadCardsPDF = () => {
    const docPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    docPdf.setFont('helvetica', 'bold');
    docPdf.setFontSize(13);
    docPdf.setTextColor(15, 31, 61);
    docPdf.text((school?.name || 'SMP NEGERI 1 MERDEKA BELAJAR').toUpperCase(), 14, 16);
    docPdf.setFontSize(10);
    docPdf.text('DAFTAR HADIR & KARTU PESERTA UJIAN', 14, 22);

    autoTable(docPdf, {
      startY: 28,
      head: [['No', 'No. Peserta', 'NISN', 'Nama Peserta Didik', 'Kelas', 'Ruang', 'Sesi', 'PIN', 'Status']],
      body: filteredParticipants.map((p, idx) => [
        idx + 1,
        String(sanitizeSpreadsheetCell(p.examNumber)),
        String(sanitizeSpreadsheetCell(p.nisn)),
        String(sanitizeSpreadsheetCell(p.name)),
        String(sanitizeSpreadsheetCell(p.className)),
        String(sanitizeSpreadsheetCell(p.room)),
        String(sanitizeSpreadsheetCell(p.session)),
        String(sanitizeSpreadsheetCell(p.pin)),
        String(sanitizeSpreadsheetCell(p.status)),
      ]),
      styles: { fontSize: 8, cellPadding: 2.2 },
      headStyles: { fillColor: [15, 31, 61], textColor: 255 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    docPdf.save('Peserta_Ujian_EDUSMART.pdf');
  };

  return (
    <div className="space-y-6 text-slate-800">
      {/* Header */}
      <div className="no-print bg-[#0f1f3d] text-white rounded-2xl shadow-xl border-b-4 border-amber-400 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-[#0f1f3d] flex items-center justify-center shrink-0">
            <IdCard className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              MENU SETTING · MANAJEMEN UJIAN
            </span>
            <h1 className="text-xl font-extrabold">Peserta Ujian Sekolah & Asesmen</h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Kelola nomor peserta, ruang ujian, sesi, PIN akses, dan cetak daftar hadir / kartu peserta
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleGenerateAllPins}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <span>Buat PIN Sesi</span>
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-[#0f1f3d] text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Peserta</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            onClick={handleDownloadCardsPDF}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>PDF</span>
          </button>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5 text-amber-300" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="no-print p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari nama, NISN, atau No. Peserta..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
          >
            <option value="all">Semua Kelas ({classOptions.length})</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                Kelas {c}
              </option>
            ))}
          </select>
          <select
            value={filterRoom}
            onChange={(e) => setFilterRoom(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
          >
            <option value="all">Semua Ruang Ujian</option>
            {roomOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#0f1f3d] text-white">
              <tr>
                <th className="px-3.5 py-3 text-center w-10">No</th>
                <th className="px-3.5 py-3">Nomor Peserta</th>
                <th className="px-3.5 py-3">NISN</th>
                <th className="px-4 py-3">Nama Peserta Didik</th>
                <th className="px-3.5 py-3 text-center">Kelas</th>
                <th className="px-3.5 py-3">Ruang & Sesi</th>
                <th className="px-3.5 py-3 text-center">PIN Ujian</th>
                <th className="px-3.5 py-3 text-center">Status</th>
                <th className="no-print px-3.5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredParticipants.map((p, idx) => (
                <tr key={p.key} className="hover:bg-slate-50">
                  <td className="px-3.5 py-2.5 text-center text-slate-500">{idx + 1}</td>
                  <td className="px-3.5 py-2.5 font-mono font-bold text-[#0f1f3d]">
                    {p.examNumber}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-slate-600">{p.nisn}</td>
                  <td className="px-4 py-2.5 font-bold text-[#0f1f3d]">{p.name}</td>
                  <td className="px-3.5 py-2.5 text-center">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-[#0f1f3d] font-bold">
                      {p.className}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-[#0f1f3d]">{p.room}</div>
                    <div className="text-[11px] text-slate-500">{p.session}</div>
                  </td>
                  <td className="px-3.5 py-2.5 text-center font-mono font-bold text-amber-700">
                    {p.pin}
                  </td>
                  <td className="px-3.5 py-2.5 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.status === 'Hadir'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.status === 'Susulan'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="no-print px-3.5 py-2.5 text-right">
                    <button
                      onClick={() => {
                        setEditingStudentKey(p.key);
                        setFormExamNumber(p.examNumber);
                        setFormRoom(p.room);
                        setFormSession(p.session);
                        setFormPin(p.pin);
                        setFormStatus(p.status);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#0f1f3d] hover:bg-slate-100"
                      title="Edit Detail Ujian"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredParticipants.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                    Tidak ada peserta ujian ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Participant Exam Meta Modal */}
      {editingStudentKey && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveParticipantMeta}
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border-t-4 border-[#0f1f3d]"
          >
            <h3 className="text-base font-extrabold text-[#0f1f3d]">
              Atur Ruang & Kartu Peserta Ujian
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#0f1f3d] mb-1">Nomor Peserta</label>
                <input
                  type="text"
                  value={formExamNumber}
                  onChange={(e) => setFormExamNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0f1f3d] mb-1">Ruang Ujian</label>
                  <input
                    type="text"
                    value={formRoom}
                    onChange={(e) => setFormRoom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0f1f3d] mb-1">PIN Ujian</label>
                  <input
                    type="text"
                    value={formPin}
                    onChange={(e) => setFormPin(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#0f1f3d] mb-1">Sesi Ujian</label>
                <input
                  type="text"
                  value={formSession}
                  onChange={(e) => setFormSession(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0f1f3d] mb-1">Status</label>
                <select
                  value={formStatus}
                  onChange={(e) =>
                    setFormStatus(e.target.value as 'Siap Ujian' | 'Hadir' | 'Susulan')
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                >
                  <option value="Siap Ujian">Siap Ujian</option>
                  <option value="Hadir">Hadir</option>
                  <option value="Susulan">Susulan</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStudentKey(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Participant Modal */}
      {isAddModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleAddLocalStudentParticipant}
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border-t-4 border-amber-400"
          >
            <h3 className="text-base font-extrabold text-[#0f1f3d]">
              Tambah Peserta Ujian Baru
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#0f1f3d] mb-1">NISN *</label>
                <input
                  type="text"
                  value={newStudentNisn}
                  onChange={(e) => setNewStudentNisn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0f1f3d] mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0f1f3d] mb-1">Kelas</label>
                <input
                  type="text"
                  value={newStudentClass}
                  onChange={(e) => setNewStudentClass(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold"
              >
                Tambahkan
              </button>
            </div>
          </form>
        </div>
      )}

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
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};
