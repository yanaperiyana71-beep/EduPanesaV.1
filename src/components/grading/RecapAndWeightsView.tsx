import React, { useState, useEffect } from 'react';
import {
  Award,
  Sliders,
  Search,
  ArrowUpDown,
  Save,
  RotateCcw,
  Download,
  FileSpreadsheet,
  Printer,
  AlertCircle,
} from 'lucide-react';
import {
  AcademicYear,
  AssessmentItem,
  ClassRoom,
  GradeSetting,
  GradingRole,
  School,
  Semester,
  StudentRecord,
  StudentScoreSheet,
  SubjectRecord,
} from '../../types/grading';
import {
  buildGradeSettingId,
  buildScoreSheetId,
  saveGradeSettingRecord,
} from '../../services/firestoreGradingService';
import {
  calculateStudentSubjectRecap,
  DEFAULT_GRADE_WEIGHTS,
  formatScoreDisplay,
  rankAndSortRecapRows,
} from '../../utils/gradingEngine';
import {
  exportClassRecapToExcel,
  exportClassRecapToPDF,
} from '../../utils/gradingExport';

interface RecapAndWeightsViewProps {
  school: School;
  currentUid: string;
  activeRole: GradingRole;
  academicYears: AcademicYear[];
  semesters: Semester[];
  classes: ClassRoom[];
  subjects: SubjectRecord[];
  students: StudentRecord[];
  assessments: AssessmentItem[];
  scores: StudentScoreSheet[];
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
  onQuickJumpPrint: () => void;
}

export const RecapAndWeightsView: React.FC<RecapAndWeightsViewProps> = ({
  school,
  currentUid,
  activeRole,
  academicYears,
  semesters,
  classes,
  subjects,
  students,
  assessments,
  scores,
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
  onQuickJumpPrint,
}) => {
  const [ulanganW, setUlanganW] = useState(
    String(activeSetting?.ulanganWeight ?? DEFAULT_GRADE_WEIGHTS.ulanganWeight)
  );
  const [tugasW, setTugasW] = useState(
    String(activeSetting?.tugasWeight ?? DEFAULT_GRADE_WEIGHTS.tugasWeight)
  );
  const [astsW, setAstsW] = useState(
    String(activeSetting?.astsWeight ?? DEFAULT_GRADE_WEIGHTS.astsWeight)
  );
  const [asasW, setAsasW] = useState(
    String(activeSetting?.asasWeight ?? DEFAULT_GRADE_WEIGHTS.asasWeight)
  );
  const [kktpInput, setKktpInput] = useState(
    String(activeSetting?.kktp ?? DEFAULT_GRADE_WEIGHTS.kktp)
  );
  const [savingWeights, setSavingWeights] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'highest' | 'lowest' | 'name'>('highest');

  useEffect(() => {
    setUlanganW(String(activeSetting?.ulanganWeight ?? DEFAULT_GRADE_WEIGHTS.ulanganWeight));
    setTugasW(String(activeSetting?.tugasWeight ?? DEFAULT_GRADE_WEIGHTS.tugasWeight));
    setAstsW(String(activeSetting?.astsWeight ?? DEFAULT_GRADE_WEIGHTS.astsWeight));
    setAsasW(String(activeSetting?.asasWeight ?? DEFAULT_GRADE_WEIGHTS.asasWeight));
    setKktpInput(String(activeSetting?.kktp ?? DEFAULT_GRADE_WEIGHTS.kktp));
  }, [activeSetting]);

  const canEditWeights = activeRole === 'admin';
  const totalWeight =
    (Number(ulanganW) || 0) +
    (Number(tugasW) || 0) +
    (Number(astsW) || 0) +
    (Number(asasW) || 0);

  const liveWeights = {
    ulanganWeight: Number(ulanganW) || 0,
    tugasWeight: Number(tugasW) || 0,
    astsWeight: Number(astsW) || 0,
    asasWeight: Number(asasW) || 0,
    kktp: Number(kktpInput) || 75,
  };

  const handleSaveWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditWeights) return;
    if (totalWeight !== 100) {
      onNotify('error', `Total bobot harus tepat 100% (saat ini ${totalWeight}%).`);
      return;
    }
    if (liveWeights.kktp < 0 || liveWeights.kktp > 100) {
      onNotify('error', 'KKTP harus antara 0 sampai 100.');
      return;
    }

    setSavingWeights(true);
    try {
      const id = buildGradeSettingId(school.id, selectedYearId, selectedSemesterId);
      await saveGradeSettingRecord(
        {
          id,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids: school.staffUids || [school.ownerUid],
          staffEmails: school.staffEmails || [],
          academicYearId: selectedYearId,
          semesterId: selectedSemesterId,
          ulanganWeight: liveWeights.ulanganWeight,
          tugasWeight: liveWeights.tugasWeight,
          astsWeight: liveWeights.astsWeight,
          asasWeight: liveWeights.asasWeight,
          kktp: liveWeights.kktp,
          updatedByUid: currentUid,
        },
        Boolean(activeSetting)
      );
      onNotify('success', 'Pengaturan bobot nilai akhir & KKTP tersimpan di Cloud Firestore.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSavingWeights(false);
    }
  };

  const currentYear = academicYears.find((y) => y.id === selectedYearId);
  const currentSemester = semesters.find((s) => s.id === selectedSemesterId);
  const currentClass = classes.find((c) => c.id === selectedClassId);
  const currentSubject = subjects.find((s) => s.id === selectedSubjectId) || subjects[0];

  const classStudents = students.filter(
    (s) => s.classId === selectedClassId && s.status === 'Aktif'
  );

  const scopeAssessments = assessments.filter(
    (a) =>
      a.academicYearId === selectedYearId &&
      a.semesterId === selectedSemesterId &&
      a.classId === selectedClassId &&
      a.subjectId === selectedSubjectId
  );
  const ulanganList = scopeAssessments.filter((a) => a.type === 'ulangan');
  const tugasList = scopeAssessments.filter((a) => a.type === 'tugas');

  const rawRecap = currentSubject
    ? classStudents.map((st) => {
        const sheetId = buildScoreSheetId(
          school.id,
          selectedYearId,
          selectedSemesterId,
          selectedSubjectId,
          st.id
        );
        const sheet = scores.find((sc) => sc.id === sheetId);
        return calculateStudentSubjectRecap(
          st,
          currentSubject,
          ulanganList,
          tugasList,
          sheet,
          totalWeight === 100 ? liveWeights : activeSetting
        );
      })
    : [];

  const rankedRows = rankAndSortRecapRows(rawRecap, sortBy);
  const filteredRows = rankedRows.filter((row) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      row.student.name.toLowerCase().includes(q) ||
      row.student.nisn.toLowerCase().includes(q)
    );
  });

  const incompleteCount = rankedRows.filter((r) => !r.isComplete).length;

  return (
    <div className="space-y-6 text-slate-800">
      {/* Configurable Formula Weights Card */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="bg-[#0f1f3d] px-6 py-3.5 border-b-2 border-amber-400 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold">
              Pengaturan Rumus Bobot Nilai Akhir & KKTP
            </h3>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              totalWeight === 100
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            Total Bobot: {totalWeight}%
          </span>
        </div>

        <form onSubmit={handleSaveWeights} className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">
                Rt. Ulangan (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEditWeights}
                value={ulanganW}
                onChange={(e) => setUlanganW(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-center outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">
                Rt. Tugas (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEditWeights}
                value={tugasW}
                onChange={(e) => setTugasW(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-center outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">ASTS (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEditWeights}
                value={astsW}
                onChange={(e) => setAstsW(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-center outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">ASAS (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEditWeights}
                value={asasW}
                onChange={(e) => setAsasW(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-center outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#0f1f3d] mb-1">KKTP</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEditWeights}
                value={kktpInput}
                onChange={(e) => setKktpInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-center outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <p className="text-xs text-slate-600">
              Rumus aktif:{' '}
              <span className="font-bold text-[#0f1f3d]">
                (Ulangan × {liveWeights.ulanganWeight}%) + (Tugas × {liveWeights.tugasWeight}%) +
                (ASTS × {liveWeights.astsWeight}%) + (ASAS × {liveWeights.asasWeight}%)
              </span>{' '}
              · Nilai kosong tidak dianggap 0.
            </p>
            {canEditWeights && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setUlanganW('30');
                    setTugasW('20');
                    setAstsW('25');
                    setAsasW('25');
                    setKktpInput('75');
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Default 30/20/25/25</span>
                </button>
                <button
                  type="submit"
                  disabled={savingWeights || totalWeight !== 100}
                  className="px-4 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#172e59] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5 text-amber-400" />
                  <span>{savingWeights ? 'Menyimpan...' : 'Simpan Bobot'}</span>
                </button>
              </div>
            )}
          </div>
        </form>
      </div>

      {/* Recapitulation Table Card */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="bg-[#0f1f3d] px-6 py-4 border-b-2 border-amber-400 flex flex-col md:flex-row md:items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3">
            <Award className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold">12. Rekapitulasi Nilai Akhir & Peringkat</h2>
              <p className="text-xs text-slate-300">
                {currentSubject?.name || '-'} · Kelas {currentClass?.name || '-'} · Semester{' '}
                {currentSemester?.name || '-'} ({currentYear?.name || '-'})
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                exportClassRecapToExcel({
                  school,
                  academicYear: currentYear,
                  semester: currentSemester,
                  classRoom: currentClass,
                  subject: currentSubject,
                  rows: rankedRows,
                })
              }
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              onClick={() =>
                exportClassRecapToPDF({
                  school,
                  academicYear: currentYear,
                  semester: currentSemester,
                  classRoom: currentClass,
                  subject: currentSubject,
                  teacherName: currentClass?.homeroomTeacherName || school.principalName,
                  teacherNip: currentClass?.homeroomTeacherNip,
                  rows: rankedRows,
                })
              }
              className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#0f1f3d] text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              onClick={onQuickJumpPrint}
              className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5 text-amber-300" />
              <span>Cetak & Leger</span>
            </button>
          </div>
        </div>

        <div className="p-5 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <select
              value={selectedYearId}
              onChange={(e) => onChangeYear(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  TP {y.name}
                </option>
              ))}
            </select>
            <select
              value={selectedSemesterId}
              onChange={(e) => onChangeSemester(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
            >
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  Semester {s.name}
                </option>
              ))}
            </select>
            <select
              value={selectedClassId}
              onChange={(e) => onChangeClass(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.name}
                </option>
              ))}
            </select>
            <select
              value={selectedSubjectId}
              onChange={(e) => onChangeSubject(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
            >
              {subjects.map((sbj) => (
                <option key={sbj.id} value={sbj.id}>
                  {sbj.code} — {sbj.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari siswa..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs outline-none"
              />
            </div>

            <div className="relative flex items-center">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'highest' | 'lowest' | 'name')}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
              >
                <option value="highest">Nilai Tertinggi</option>
                <option value="lowest">Nilai Terendah</option>
                <option value="name">Urut Nama A–Z</option>
              </select>
            </div>
          </div>

          {incompleteCount > 0 && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Terdapat <strong>{incompleteCount}</strong> peserta didik dengan status{' '}
                <strong>BELUM LENGKAP</strong> karena ada komponen wajib yang masih kosong.
              </span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#0f1f3d] text-white">
              <tr>
                <th className="px-3 py-3 text-center w-10">No</th>
                <th className="px-3 py-3">NISN</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-3 py-3 text-center">Rata-rata Ulangan</th>
                <th className="px-3 py-3 text-center">Rata-rata Tugas</th>
                <th className="px-3 py-3 text-center">ASTS</th>
                <th className="px-3 py-3 text-center">ASAS</th>
                <th className="px-3 py-3 text-center bg-[#162c54] text-amber-300">Nilai Akhir</th>
                <th className="px-3 py-3 text-center">Predikat</th>
                <th className="px-3 py-3 text-center">Rank</th>
                <th className="px-3 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRows.map((row, idx) => (
                <tr key={row.student.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 text-center text-slate-500">{idx + 1}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-600">{row.student.nisn}</td>
                  <td className="px-4 py-2.5 font-bold text-[#0f1f3d]">{row.student.name}</td>
                  <td className="px-3 py-2.5 text-center">{formatScoreDisplay(row.avgUlangan)}</td>
                  <td className="px-3 py-2.5 text-center">{formatScoreDisplay(row.avgTugas)}</td>
                  <td className="px-3 py-2.5 text-center">{formatScoreDisplay(row.asts)}</td>
                  <td className="px-3 py-2.5 text-center">{formatScoreDisplay(row.asas)}</td>
                  <td className="px-3 py-2.5 text-center font-extrabold text-[#0f1f3d] bg-amber-50/70">
                    {formatScoreDisplay(row.finalScore)}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`inline-flex w-7 h-7 items-center justify-center rounded-lg font-bold text-xs ${
                        row.predicate === 'A'
                          ? 'bg-emerald-100 text-emerald-800'
                          : row.predicate === 'B'
                          ? 'bg-sky-100 text-sky-800'
                          : row.predicate === 'C'
                          ? 'bg-amber-100 text-amber-800'
                          : row.predicate === 'D'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {row.predicate}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center font-bold text-[#0f1f3d]">
                    {row.rank ? `#${row.rank}` : '-'}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    {row.isComplete ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        LENGKAP
                      </span>
                    ) : (
                      <span
                        title={`Belum diisi: ${row.missingComponents.join(', ')}`}
                        className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold whitespace-nowrap"
                      >
                        BELUM LENGKAP ({row.missingComponents.join(', ')})
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-slate-400">
                    Tidak ada data siswa yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
