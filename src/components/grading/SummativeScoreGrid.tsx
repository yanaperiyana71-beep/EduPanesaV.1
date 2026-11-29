import React, { useState } from 'react';
import { FileSpreadsheet, ShieldAlert } from 'lucide-react';
import { SyncStatusBadge } from '../SyncStatusBadge';
import {
  AcademicYear,
  AssessmentItem,
  ClassRoom,
  GradeSetting,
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
  upsertStudentScoreSheet,
} from '../../services/firestoreGradingService';
import {
  calculateStudentSubjectRecap,
  formatScoreDisplay,
  validateScoreInput,
} from '../../utils/gradingEngine';

interface SummativeScoreGridProps {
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
  activeSetting?: GradeSetting;
  selectedYearId: string;
  selectedSemesterId: string;
  selectedClassId: string;
  selectedSubjectId: string;
  onChangeYear: (id: string) => void;
  onChangeSemester: (id: string) => void;
  onChangeClass: (id: string) => void;
  onChangeSubject: (id: string) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export const SummativeScoreGrid: React.FC<SummativeScoreGridProps> = ({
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
  activeSetting,
  selectedYearId,
  selectedSemesterId,
  selectedClassId,
  selectedSubjectId,
  onChangeYear,
  onChangeSemester,
  onChangeClass,
  onChangeSubject,
  onNotify,
}) => {
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const staffUids = school.staffUids || [school.ownerUid];
  const staffEmails = school.staffEmails || [];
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

  const currentSubject = subjects.find((s) => s.id === selectedSubjectId) || subjects[0];
  const classStudents = students
    .filter((s) => s.classId === selectedClassId && s.status === 'Aktif')
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const scopeAssessments = assessments.filter(
    (a) =>
      a.academicYearId === selectedYearId &&
      a.semesterId === selectedSemesterId &&
      a.classId === selectedClassId &&
      a.subjectId === selectedSubjectId
  );
  const ulanganList = scopeAssessments.filter((a) => a.type === 'ulangan');
  const tugasList = scopeAssessments.filter((a) => a.type === 'tugas');

  const handleCommitField = async (
    student: StudentRecord,
    field: 'asts' | 'asas',
    rawValue: string
  ) => {
    const key = `${student.id}__${field}`;
    const validation = validateScoreInput(rawValue);
    if (!validation.valid) {
      onNotify('error', validation.error || 'Nilai wajib 0–100.');
      setDraftInputs((prev) => {
        const next = { ...prev };
        delete next[key];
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
    const existingSheet = scores.find((s) => s.id === sheetId);
    const previousValue = existingSheet?.[field] ?? null;

    if (previousValue === validation.value) {
      setDraftInputs((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }

    setSavingKey(key);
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
        patch: field === 'asts' ? { asts: validation.value } : { asas: validation.value },
      });
      setDraftInputs((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden text-slate-800">
      <div className="bg-[#0f1f3d] px-6 py-4 border-b-2 border-amber-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-3">
          <FileSpreadsheet className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-bold">10 & 11. Pengolahan Nilai ASTS & ASAS</h2>
            <p className="text-xs text-slate-300">
              Asesmen Sumatif Tengah Semester (ASTS) & Akhir Semester (ASAS) tersimpan otomatis per semester
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <SyncStatusBadge compact />
        </div>
      </div>

      <div className="p-5 bg-slate-50 border-b border-slate-200 space-y-3">
        {!canEditThisScope && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Mode Hanya Lihat untuk kelas/mata pelajaran ini.</span>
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
              {semesters.map((s) => (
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
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#0f1f3d] text-white">
            <tr>
              <th className="px-3 py-3 text-center w-10">No</th>
              <th className="px-3 py-3">NISN</th>
              <th className="px-4 py-3">Nama Siswa</th>
              <th className="px-3 py-3 text-center">Rt. Ulangan</th>
              <th className="px-3 py-3 text-center">Rt. Tugas</th>
              <th className="px-3 py-3 text-center text-amber-300">ASTS</th>
              <th className="px-3 py-3 text-center text-amber-300">ASAS</th>
              <th className="px-3 py-3 text-center bg-[#162c54]">Nilai Akhir</th>
              <th className="px-3 py-3 text-center">Status</th>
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
              const recap = currentSubject
                ? calculateStudentSubjectRecap(
                    student,
                    currentSubject,
                    ulanganList,
                    tugasList,
                    sheet,
                    activeSetting
                  )
                : null;

              const astsKey = `${student.id}__asts`;
              const asasKey = `${student.id}__asas`;
              const astsVal =
                draftInputs[astsKey] !== undefined
                  ? draftInputs[astsKey]
                  : sheet?.asts !== null && sheet?.asts !== undefined
                  ? String(sheet.asts)
                  : '';
              const asasVal =
                draftInputs[asasKey] !== undefined
                  ? draftInputs[asasKey]
                  : sheet?.asas !== null && sheet?.asas !== undefined
                  ? String(sheet.asas)
                  : '';

              const isStudentFinalLocked = activeRole !== 'admin' && finalizedStudentIds.has(student.id);

              return (
                <tr key={student.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 text-center text-slate-500">{idx + 1}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-600">{student.nisn}</td>
                  <td className="px-4 py-2.5 font-bold text-[#0f1f3d]">
                    <div className="flex items-center gap-1.5">
                      <span>{student.name}</span>
                      {finalizedStudentIds.has(student.id) && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                          Rapor Final
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-center font-semibold text-slate-700">
                    {formatScoreDisplay(recap?.avgUlangan)}
                  </td>
                  <td className="px-3 py-2.5 text-center font-semibold text-slate-700">
                    {formatScoreDisplay(recap?.avgTugas)}
                  </td>
                  <td className="px-3 py-1.5 text-center">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      disabled={!canEditThisScope || isStudentFinalLocked}
                      placeholder="-"
                      value={astsVal}
                      onChange={(e) => setDraftInputs((p) => ({ ...p, [astsKey]: e.target.value }))}
                      onBlur={(e) => handleCommitField(student, 'asts', e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      }}
                      className="w-20 px-2 py-1.5 text-center rounded-lg border border-slate-300 text-xs font-bold outline-none focus:border-[#0f1f3d] focus:ring-2 focus:ring-amber-300 disabled:bg-slate-100"
                    />
                  </td>
                  <td className="px-3 py-1.5 text-center">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      disabled={!canEditThisScope || isStudentFinalLocked}
                      placeholder="-"
                      value={asasVal}
                      onChange={(e) => setDraftInputs((p) => ({ ...p, [asasKey]: e.target.value }))}
                      onBlur={(e) => handleCommitField(student, 'asas', e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      }}
                      className="w-20 px-2 py-1.5 text-center rounded-lg border border-slate-300 text-xs font-bold outline-none focus:border-[#0f1f3d] focus:ring-2 focus:ring-amber-300 disabled:bg-slate-100"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-center font-extrabold text-[#0f1f3d] bg-amber-50/70">
                    {formatScoreDisplay(recap?.finalScore)}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    {recap?.isComplete ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        Lengkap
                      </span>
                    ) : (
                      <span
                        title={`Komponen belum diisi: ${recap?.missingComponents.join(', ')}`}
                        className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold"
                      >
                        BELUM LENGKAP
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
