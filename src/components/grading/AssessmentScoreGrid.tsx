import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  ClipboardList,
  ShieldAlert,
} from 'lucide-react';
import { SyncStatusBadge } from '../SyncStatusBadge';
import {
  AcademicYear,
  AssessmentItem,
  ClassRoom,
  GradingRole,
  ReportCard,
  School,
  Semester,
  StudentRecord,
  StudentScoreSheet,
  SubjectRecord,
} from '../../types/grading';
import {
  buildScoreSheetId,
  removeDocumentById,
  saveAssessmentItem,
  upsertStudentScoreSheet,
} from '../../services/firestoreGradingService';
import {
  calculateAssessmentAverage,
  formatScoreDisplay,
  validateScoreInput,
} from '../../utils/gradingEngine';

interface AssessmentScoreGridProps {
  mode: 'ulangan' | 'tugas';
  school: School;
  currentUid: string;
  activeRole: GradingRole;
  assignedClassIds?: string[];
  assignedSubjectIds?: string[];
  academicYears: AcademicYear[];
  semesters: Semester[];
  classes: ClassRoom[];
  subjects: SubjectRecord[];
  students: StudentRecord[];
  assessments: AssessmentItem[];
  scores: StudentScoreSheet[];
  reportCards?: ReportCard[];
  selectedYearId: string;
  selectedSemesterId: string;
  selectedClassId: string;
  selectedSubjectId: string;
  onChangeYear: (id: string) => void;
  onChangeSemester: (id: string) => void;
  onChangeClass: (id: string) => void;
  onChangeSubject: (id: string) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onConfirmDelete: (title: string, message: string, onConfirm: () => Promise<void>) => void;
}

export const AssessmentScoreGrid: React.FC<AssessmentScoreGridProps> = ({
  mode,
  school,
  currentUid,
  activeRole,
  assignedClassIds,
  assignedSubjectIds,
  academicYears,
  semesters,
  classes,
  subjects,
  students,
  assessments,
  scores,
  reportCards = [],
  selectedYearId,
  selectedSemesterId,
  selectedClassId,
  selectedSubjectId,
  onChangeYear,
  onChangeSemester,
  onChangeClass,
  onChangeSubject,
  onNotify,
  onConfirmDelete,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [addingColumn, setAddingColumn] = useState(false);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingColTitle, setEditingColTitle] = useState('');
  const [savingCellKey, setSavingCellKey] = useState<string | null>(null);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});

  const staffUids = school.staffUids || [school.ownerUid];
  const staffEmails = school.staffEmails || [];
  const isUlangan = mode === 'ulangan';
  const defaultPrefix = isUlangan ? 'Ulangan' : 'Tugas';

  const canEditThisScope =
    activeRole === 'admin' ||
    (activeRole === 'guru' &&
      Boolean(assignedClassIds?.includes(selectedClassId)) &&
      Boolean(assignedSubjectIds?.includes(selectedSubjectId)));

  const finalizedStudentIds = new Set(
    reportCards
      .filter(
        (rc) =>
          rc.academicYearId === selectedYearId &&
          rc.semesterId === selectedSemesterId &&
          rc.status === 'final'
      )
      .map((rc) => rc.studentId)
  );

  const filteredAssessments = assessments
    .filter(
      (a) =>
        a.type === mode &&
        a.academicYearId === selectedYearId &&
        a.semesterId === selectedSemesterId &&
        a.classId === selectedClassId &&
        a.subjectId === selectedSubjectId
    )
    .sort((a, b) => a.order - b.order);

  const classStudents = students
    .filter((s) => s.classId === selectedClassId && s.status === 'Aktif')
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditThisScope) return;
    const title =
      newTitle.trim() || `${defaultPrefix} ${filteredAssessments.length + 1}`;
    setAddingColumn(true);
    try {
      const nextOrder =
        filteredAssessments.reduce((max, item) => Math.max(max, item.order), 0) + 1;
      await saveAssessmentItem(
        {
          id: `asm-${mode.slice(0, 2)}-${Date.now()}`,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids,
          staffEmails,
          academicYearId: selectedYearId,
          semesterId: selectedSemesterId,
          classId: selectedClassId,
          subjectId: selectedSubjectId,
          type: mode,
          title,
          order: nextOrder,
          date: new Date().toISOString().slice(0, 10),
          createdByUid: currentUid,
        },
        true
      );
      setNewTitle('');
      onNotify('success', `Kolom "${title}" berhasil ditambahkan ke Cloud Firestore.`);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setAddingColumn(false);
    }
  };

  const handleSaveRenameColumn = async (item: AssessmentItem) => {
    if (!editingColTitle.trim()) return;
    try {
      await saveAssessmentItem({ ...item, title: editingColTitle.trim() }, false);
      setEditingColId(null);
      onNotify('success', `Nama kolom diubah menjadi "${editingColTitle.trim()}".`);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleCommitCellScore = async (
    student: StudentRecord,
    assessment: AssessmentItem,
    rawString: string
  ) => {
    const cellKey = `${student.id}__${assessment.id}`;
    const validation = validateScoreInput(rawString);

    if (!validation.valid) {
      onNotify('error', validation.error || 'Nilai wajib 0–100.');
      setDraftInputs((prev) => {
        const next = { ...prev };
        delete next[cellKey];
        return next;
      });
      return;
    }

    const sheetId = buildScoreSheetId(
      school.id,
      selectedYearId,
      selectedSemesterId,
      selectedSubjectId,
      student.id
    );
    const existingSheet = scores.find((sc) => sc.id === sheetId);
    const currentMap = isUlangan
      ? { ...(existingSheet?.ulanganScores || {}) }
      : { ...(existingSheet?.tugasScores || {}) };

    const previousValue = currentMap[assessment.id] ?? null;
    if (previousValue === validation.value) {
      setDraftInputs((prev) => {
        const next = { ...prev };
        delete next[cellKey];
        return next;
      });
      return;
    }

    if (validation.value === null) {
      delete currentMap[assessment.id];
    } else {
      currentMap[assessment.id] = validation.value;
    }

    setSavingCellKey(cellKey);
    try {
      await upsertStudentScoreSheet({
        schoolId: school.id,
        schoolOwnerUid: school.ownerUid,
        staffUids,
        staffEmails,
        academicYearId: selectedYearId,
        semesterId: selectedSemesterId,
        classId: selectedClassId,
        subjectId: selectedSubjectId,
        studentId: student.id,
        studentEmail: student.studentEmail,
        studentUid: student.studentUid,
        updatedByUid: currentUid,
        existingSheet,
        patch: isUlangan
          ? { singleUlanganEntry: { assessmentId: assessment.id, value: validation.value } }
          : { singleTugasEntry: { assessmentId: assessment.id, value: validation.value } },
      });
      setDraftInputs((prev) => {
        const next = { ...prev };
        delete next[cellKey];
        return next;
      });
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSavingCellKey(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden text-slate-800">
      <div className="bg-[#0f1f3d] px-6 py-4 border-b-2 border-amber-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-3">
          <ClipboardList className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-bold">
              {isUlangan
                ? '8. Pengolahan Nilai Harian (Ulangan Berkali-kali)'
                : '9. Pengolahan Nilai Tugas (Berkali-kali)'}
            </h2>
            <p className="text-xs text-slate-300">
              Tambah kolom sepuasnya · Nilai kosong tidak dihitung nol · Otomatis tersimpan di Firestore
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <SyncStatusBadge compact />
        </div>
      </div>

      {/* Filters & Add Column */}
      <div className="p-5 bg-slate-50 border-b border-slate-200 space-y-4">
        {!canEditThisScope && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Anda berada pada mode baca untuk kelas/mapel ini. Wali Kelas hanya melihat nilai, dan Guru hanya mengubah mapel/kelas yang ditugaskan.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">Tahun Pelajaran</label>
            <select
              value={selectedYearId}
              onChange={(e) => onChangeYear(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">Semester</label>
            <select
              value={selectedSemesterId}
              onChange={(e) => onChangeSemester(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
            >
              {semesters
                .filter((s) => s.academicYearId === selectedYearId || semesters.length <= 2)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    Semester {s.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">Kelas</label>
            <select
              value={selectedClassId}
              onChange={(e) => onChangeClass(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">Mata Pelajaran</label>
            <select
              value={selectedSubjectId}
              onChange={(e) => onChangeSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
            >
              {subjects.map((sbj) => (
                <option key={sbj.id} value={sbj.id}>
                  {sbj.code} — {sbj.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {canEditThisScope && (
          <form onSubmit={handleAddColumn} className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <input
              type="text"
              placeholder={
                isUlangan
                  ? `Nama Ulangan baru (mis. UH Bab ${filteredAssessments.length + 1} atau Ulangan ${filteredAssessments.length + 1})`
                  : `Nama Tugas baru (mis. Tugas ${filteredAssessments.length + 1} / Proyek)`
              }
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs outline-none focus:ring-2 focus:ring-amber-400"
            />
            <button
              type="submit"
              disabled={addingColumn}
              className="px-4 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#1a3366] text-white text-xs font-bold flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Tambah {defaultPrefix} Baru</span>
            </button>
          </form>
        )}
      </div>

      {/* Spreadsheet Grid */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="bg-[#0f1f3d] text-white">
            <tr>
              <th className="px-3 py-3 text-center w-10 border-r border-slate-700">No</th>
              <th className="px-3 py-3 w-28 border-r border-slate-700">NISN</th>
              <th className="px-3.5 py-3 min-w-[190px] border-r border-slate-700">Nama Siswa</th>
              {filteredAssessments.map((col) => (
                <th key={col.id} className="px-2.5 py-2.5 min-w-[140px] border-r border-slate-700 text-center">
                  {editingColId === col.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={editingColTitle}
                        onChange={(e) => setEditingColTitle(e.target.value)}
                        className="w-full px-2 py-1 rounded text-[#0f1f3d] bg-white text-[11px] font-bold outline-none"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSaveRenameColumn(col)}
                        className="p-1 rounded bg-emerald-500 text-white"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setEditingColId(null)}
                        className="p-1 rounded bg-slate-600 text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-bold text-amber-300 leading-tight">{col.title}</span>
                      {canEditThisScope && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setEditingColId(col.id);
                              setEditingColTitle(col.title);
                            }}
                            title="Ubah nama kolom"
                            className="text-slate-300 hover:text-white"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() =>
                              onConfirmDelete(
                                `Hapus ${defaultPrefix}`,
                                `Hapus kolom "${col.title}"? Nilai pada kolom ini tidak akan dihitung lagi.`,
                                async () => {
                                  await removeDocumentById('assessments', col.id);
                                  onNotify('success', `Kolom "${col.title}" dihapus.`);
                                }
                              )
                            }
                            title="Hapus kolom"
                            className="text-rose-300 hover:text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </th>
              ))}
              <th className="px-4 py-3 text-center bg-[#162c54] text-amber-300 min-w-[110px]">
                Rata-rata {defaultPrefix}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {classStudents.map((student, idx) => {
              const sheetId = buildScoreSheetId(
                school.id,
                selectedYearId,
                selectedSemesterId,
                selectedSubjectId,
                student.id
              );
              const sheet = scores.find((s) => s.id === sheetId);
              const scoreMap = isUlangan ? sheet?.ulanganScores : sheet?.tugasScores;
              const avg = calculateAssessmentAverage(filteredAssessments, scoreMap);
              const isStudentFinalLocked = activeRole !== 'admin' && finalizedStudentIds.has(student.id);

              return (
                <tr key={student.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 text-center text-slate-500 border-r border-slate-100">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-600 border-r border-slate-100">
                    {student.nisn}
                  </td>
                  <td className="px-3.5 py-2.5 font-bold text-[#0f1f3d] border-r border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <span>{student.name}</span>
                      {finalizedStudentIds.has(student.id) && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                          Rapor Final
                        </span>
                      )}
                    </div>
                  </td>
                  {filteredAssessments.map((col) => {
                    const cellKey = `${student.id}__${col.id}`;
                    const storedVal = scoreMap?.[col.id];
                    const displayVal =
                      draftInputs[cellKey] !== undefined
                        ? draftInputs[cellKey]
                        : storedVal !== null && storedVal !== undefined
                        ? String(storedVal)
                        : '';
                    const isSaving = savingCellKey === cellKey;

                    return (
                      <td key={col.id} className="px-2 py-1.5 border-r border-slate-100 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          disabled={!canEditThisScope || isStudentFinalLocked}
                          title={
                            isStudentFinalLocked
                              ? 'Rapor siswa sudah difinalisasi dan dikunci. Hubungi Admin untuk membuka kunci.'
                              : undefined
                          }
                          placeholder="-"
                          value={displayVal}
                          onChange={(e) =>
                            setDraftInputs((prev) => ({ ...prev, [cellKey]: e.target.value }))
                          }
                          onBlur={(e) => handleCommitCellScore(student, col, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className={`w-20 px-2 py-1.5 text-center rounded-lg border text-xs font-bold outline-none transition-colors ${
                            isSaving
                              ? 'border-amber-400 bg-amber-50'
                              : 'border-slate-300 bg-white focus:border-[#0f1f3d] focus:ring-2 focus:ring-amber-300'
                          } disabled:bg-slate-100 disabled:text-slate-500`}
                        />
                      </td>
                    );
                  })}
                  <td className="px-4 py-2.5 text-center font-extrabold text-[#0f1f3d] bg-amber-50/70">
                    {formatScoreDisplay(avg)}
                  </td>
                </tr>
              );
            })}
            {classStudents.length === 0 && (
              <tr>
                <td colSpan={filteredAssessments.length + 4} className="px-4 py-10 text-center text-slate-400">
                  Belum ada peserta didik aktif di kelas ini. Tambahkan siswa di menu Data Peserta Didik.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
