import React, { useEffect, useState } from 'react';
import {
  Printer,
  Download,
  FileSpreadsheet,
  FileText,
  BookOpenCheck,
  Save,
  Lock,
  Building2,
} from 'lucide-react';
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
  buildReportCardId,
  buildScoreSheetId,
  saveReportCardRecord,
} from '../../services/firestoreGradingService';
import {
  calculateStudentSubjectRecap,
  formatScoreDisplay,
  rankAndSortRecapRows,
} from '../../utils/gradingEngine';
import {
  exportClassRecapToExcel,
  exportClassRecapToPDF,
  exportLegerToExcel,
  exportLegerToPDF,
  exportStudentReportToPDF,
  LegerRowData,
} from '../../utils/gradingExport';
import { sanitizeImageUrl } from '../../utils/googleDrive';

interface PrintAndExportViewProps {
  school: School;
  currentUid: string;
  currentUserEmail?: string;
  activeRole: GradingRole;
  homeroomClassId?: string;
  academicYears: AcademicYear[];
  semesters: Semester[];
  classes: ClassRoom[];
  subjects: SubjectRecord[];
  students: StudentRecord[];
  assessments: AssessmentItem[];
  scores: StudentScoreSheet[];
  reportCards: ReportCard[];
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

export const PrintAndExportView: React.FC<PrintAndExportViewProps> = ({
  school,
  currentUid,
  currentUserEmail,
  activeRole,
  homeroomClassId,
  academicYears,
  semesters,
  classes,
  subjects,
  students,
  assessments,
  scores,
  reportCards,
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
  const isStudentRole = activeRole === 'siswa';
  const [printMode, setPrintMode] = useState<'student_report' | 'class_recap' | 'leger'>(
    'student_report'
  );

  useEffect(() => {
    if (isStudentRole && printMode !== 'student_report') {
      setPrintMode('student_report');
    }
  }, [isStudentRole, printMode]);

  const normalizedEmail = (currentUserEmail || '').trim().toLowerCase();
  const classStudents = students
    .filter((s) => {
      if (s.status !== 'Aktif') return false;
      if (isStudentRole) {
        const matchesUid = Boolean(s.studentUid && s.studentUid === currentUid);
        const matchesEmail = Boolean(
          normalizedEmail && s.studentEmail && s.studentEmail.toLowerCase() === normalizedEmail
        );
        return matchesUid || matchesEmail;
      }
      return s.classId === selectedClassId;
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const [selectedStudentId, setSelectedStudentId] = useState<string>(classStudents[0]?.id || '');

  useEffect(() => {
    if (!classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0]?.id || '');
    }
  }, [classStudents, selectedStudentId]);

  const currentYear = academicYears.find((y) => y.id === selectedYearId);
  const currentSemester = semesters.find((s) => s.id === selectedSemesterId);
  const currentClass = classes.find((c) => c.id === selectedClassId);
  const currentSubject = subjects.find((s) => s.id === selectedSubjectId) || subjects[0];
  const currentStudent = classStudents.find((s) => s.id === selectedStudentId) || classStudents[0];

  // Report Card attendance & homeroom note state
  const reportId = currentStudent
    ? buildReportCardId(school.id, selectedYearId, selectedSemesterId, currentStudent.id)
    : '';
  const existingReport = reportCards.find((r) => r.id === reportId);

  const [sickDays, setSickDays] = useState(String(existingReport?.sickDays ?? 0));
  const [permitDays, setPermitDays] = useState(String(existingReport?.permitDays ?? 0));
  const [absentDays, setAbsentDays] = useState(String(existingReport?.absentDays ?? 0));
  const [homeroomNote, setHomeroomNote] = useState(
    existingReport?.homeroomNote ??
      'Ananda menunjukkan perkembangan belajar yang baik dan aktif berpartisipasi dalam pembelajaran.'
  );
  const [reportStatus, setReportStatus] = useState<'draft' | 'final'>(
    existingReport?.status ?? 'draft'
  );
  const [savingReport, setSavingReport] = useState(false);

  useEffect(() => {
    setSickDays(String(existingReport?.sickDays ?? 0));
    setPermitDays(String(existingReport?.permitDays ?? 0));
    setAbsentDays(String(existingReport?.absentDays ?? 0));
    setHomeroomNote(
      existingReport?.homeroomNote ??
        'Ananda menunjukkan perkembangan belajar yang baik dan aktif berpartisipasi dalam pembelajaran.'
    );
    setReportStatus(existingReport?.status ?? 'draft');
  }, [existingReport]);

  const canEditReport =
    activeRole === 'admin' ||
    (activeRole === 'wali_kelas' &&
      Boolean(homeroomClassId) &&
      homeroomClassId === selectedClassId &&
      existingReport?.status !== 'final');

  const handleSaveReportCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent || !canEditReport) return;
    setSavingReport(true);
    try {
      await saveReportCardRecord(
        {
          id: reportId,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids: school.staffUids || [school.ownerUid],
          staffEmails: school.staffEmails || [],
          academicYearId: selectedYearId,
          semesterId: selectedSemesterId,
          classId: selectedClassId,
          studentId: currentStudent.id,
          studentEmail: (currentStudent.studentEmail || '').trim().toLowerCase(),
          studentUid: currentStudent.studentUid || '',
          sickDays: Math.max(0, Number(sickDays) || 0),
          permitDays: Math.max(0, Number(permitDays) || 0),
          absentDays: Math.max(0, Number(absentDays) || 0),
          homeroomNote: homeroomNote.trim(),
          status: reportStatus,
          updatedByUid: currentUid,
        },
        Boolean(existingReport)
      );
      onNotify('success', `Catatan & status rapor ${currentStudent.name} tersimpan di Firestore.`);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSavingReport(false);
    }
  };

  // Compute all subject recaps for selected student (A4 Portrait Student Report)
  const studentSubjectRecaps = currentStudent
    ? subjects.map((sbj) => {
        const scopeAsm = assessments.filter(
          (a) =>
            a.academicYearId === selectedYearId &&
            a.semesterId === selectedSemesterId &&
            a.classId === selectedClassId &&
            a.subjectId === sbj.id
        );
        const sheetId = buildScoreSheetId(
          school.id,
          selectedYearId,
          selectedSemesterId,
          sbj.id,
          currentStudent.id
        );
        const sheet = scores.find((sc) => sc.id === sheetId);
        return {
          ...calculateStudentSubjectRecap(
            currentStudent,
            sbj,
            scopeAsm.filter((a) => a.type === 'ulangan'),
            scopeAsm.filter((a) => a.type === 'tugas'),
            sheet,
            activeSetting
          ),
          rank: null,
        };
      })
    : [];

  // Compute class recap rows (for selected subject)
  const classRecapRows = currentSubject
    ? rankAndSortRecapRows(
        classStudents.map((st) => {
          const scopeAsm = assessments.filter(
            (a) =>
              a.academicYearId === selectedYearId &&
              a.semesterId === selectedSemesterId &&
              a.classId === selectedClassId &&
              a.subjectId === currentSubject.id
          );
          const sheetId = buildScoreSheetId(
            school.id,
            selectedYearId,
            selectedSemesterId,
            currentSubject.id,
            st.id
          );
          const sheet = scores.find((sc) => sc.id === sheetId);
          return calculateStudentSubjectRecap(
            st,
            currentSubject,
            scopeAsm.filter((a) => a.type === 'ulangan'),
            scopeAsm.filter((a) => a.type === 'tugas'),
            sheet,
            activeSetting
          );
        }),
        'highest'
      )
    : [];

  // Compute Leger rows across ALL subjects
  const rawLegerRows: Omit<LegerRowData, 'rank'>[] = classStudents.map((st) => {
    const subjectScores: Record<string, number | null> = {};
    let sum = 0;
    let count = 0;
    for (const sbj of subjects) {
      const scopeAsm = assessments.filter(
        (a) =>
          a.academicYearId === selectedYearId &&
          a.semesterId === selectedSemesterId &&
          a.classId === selectedClassId &&
          a.subjectId === sbj.id
      );
      const sheetId = buildScoreSheetId(
        school.id,
        selectedYearId,
        selectedSemesterId,
        sbj.id,
        st.id
      );
      const sheet = scores.find((sc) => sc.id === sheetId);
      const res = calculateStudentSubjectRecap(
        st,
        sbj,
        scopeAsm.filter((a) => a.type === 'ulangan'),
        scopeAsm.filter((a) => a.type === 'tugas'),
        sheet,
        activeSetting
      );
      subjectScores[sbj.id] = res.finalScore;
      if (res.finalScore !== null) {
        sum += res.finalScore;
        count += 1;
      }
    }
    return {
      student: st,
      subjectScores,
      total: Math.round(sum * 100) / 100,
      average: count > 0 ? Math.round((sum / count) * 100) / 100 : null,
    };
  });

  const sortedForLegerRank = [...rawLegerRows].sort((a, b) => b.total - a.total);
  const legerRows: LegerRowData[] = rawLegerRows.map((row) => ({
    ...row,
    rank:
      row.average !== null
        ? sortedForLegerRank.findIndex((x) => x.student.id === row.student.id) + 1
        : null,
  }));

  const handleDirectPrint = (orientation: 'portrait' | 'landscape') => {
    const styleId = 'edu-smart-dynamic-page-orientation';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { @page { size: A4 ${orientation}; margin: 12mm; } }`;
    window.print();
  };

  return (
    <div className="space-y-6 text-slate-800">
      {/* Control Header */}
      <div className="no-print bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="bg-[#0f1f3d] px-6 py-4 border-b-2 border-amber-400 flex flex-col md:flex-row md:items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3">
            <Printer className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold">13 & 14. Cetak Leger Nilai, Rekap Kelas & Rapor Siswa</h2>
              <p className="text-xs text-slate-300">
                Format A4 Portrait (Rapor & Rekap) · A4 Landscape (Leger) · Download PDF, Excel & Print Langsung
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setPrintMode('student_report')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                printMode === 'student_report'
                  ? 'bg-amber-400 text-[#0f1f3d]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span>Rapor Siswa (A4 Portrait)</span>
            </button>
            {!isStudentRole && (
              <>
                <button
                  onClick={() => setPrintMode('class_recap')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    printMode === 'class_recap'
                      ? 'bg-amber-400 text-[#0f1f3d]'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Rekap Kelas (A4 Portrait)</span>
                </button>
                <button
                  onClick={() => setPrintMode('leger')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    printMode === 'leger'
                      ? 'bg-amber-400 text-[#0f1f3d]'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Leger Nilai (A4 Landscape)</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="p-5 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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

          {!isStudentRole && (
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
          )}

          {printMode === 'student_report' ? (
            <select
              value={selectedStudentId}
              disabled={isStudentRole}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none disabled:bg-slate-100"
            >
              {classStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.nisn})
                </option>
              ))}
            </select>
          ) : printMode === 'class_recap' ? (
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
          ) : (
            <div className="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold flex items-center justify-center">
              Leger Seluruh {subjects.length} Mapel
            </div>
          )}
        </div>

        {/* Homeroom note editor for Student Report (staff/admin only) */}
        {!isStudentRole && printMode === 'student_report' && currentStudent && (
          <form onSubmit={handleSaveReportCard} className="p-5 border-t border-slate-200 bg-white space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-[#0f1f3d]">
                Kelengkapan Rapor Wali Kelas ({currentStudent.name})
              </div>
              {existingReport?.status === 'final' && activeRole !== 'admin' && (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Terkunci Final (Hubungi Admin untuk mengubah)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Sakit (Hari)</label>
                <input
                  type="number"
                  min={0}
                  disabled={!canEditReport}
                  value={sickDays}
                  onChange={(e) => setSickDays(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Izin (Hari)</label>
                <input
                  type="number"
                  min={0}
                  disabled={!canEditReport}
                  value={permitDays}
                  onChange={(e) => setPermitDays(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Alpa (Hari)</label>
                <input
                  type="number"
                  min={0}
                  disabled={!canEditReport}
                  value={absentDays}
                  onChange={(e) => setAbsentDays(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Status Rapor</label>
                <select
                  disabled={!canEditReport}
                  value={reportStatus}
                  onChange={(e) => setReportStatus(e.target.value as 'draft' | 'final')}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none disabled:bg-slate-100"
                >
                  <option value="draft">Draft</option>
                  <option value="final">Final (Resmi)</option>
                </select>
              </div>
              <div className="flex items-end">
                {canEditReport && (
                  <button
                    type="submit"
                    disabled={savingReport}
                    className="w-full px-3 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5 text-amber-400" />
                    <span>{savingReport ? 'Menyimpan...' : 'Simpan Catatan'}</span>
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Catatan Wali Kelas</label>
              <textarea
                rows={2}
                disabled={!canEditReport}
                value={homeroomNote}
                onChange={(e) => setHomeroomNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none disabled:bg-slate-100"
              />
            </div>
          </form>
        )}

        {/* Action Export Bar */}
        <div className="px-5 py-3.5 bg-[#0f1f3d]/5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-[#0f1f3d]">
            Siap Cetak · Format Kertas:{' '}
            <strong>{printMode === 'leger' ? 'A4 Landscape' : 'A4 Portrait'}</strong>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isStudentRole && printMode !== 'student_report' && (
              <button
                onClick={() => {
                  if (printMode === 'class_recap') {
                    exportClassRecapToExcel({
                      school,
                      academicYear: currentYear,
                      semester: currentSemester,
                      classRoom: currentClass,
                      subject: currentSubject,
                      rows: classRecapRows,
                    });
                  } else {
                    exportLegerToExcel({
                      school,
                      academicYear: currentYear,
                      semester: currentSemester,
                      classRoom: currentClass,
                      subjects,
                      legerRows,
                    });
                  }
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Download Excel</span>
              </button>
            )}

            <button
              onClick={() => {
                if (printMode === 'student_report' && currentStudent) {
                  exportStudentReportToPDF({
                    school,
                    academicYear: currentYear,
                    semester: currentSemester,
                    classRoom: currentClass,
                    student: currentStudent,
                    subjectRecaps: studentSubjectRecaps,
                    reportCard: existingReport,
                  });
                } else if (printMode === 'class_recap') {
                  exportClassRecapToPDF({
                    school,
                    academicYear: currentYear,
                    semester: currentSemester,
                    classRoom: currentClass,
                    subject: currentSubject,
                    teacherName: currentClass?.homeroomTeacherName || school.principalName,
                    teacherNip: currentClass?.homeroomTeacherNip,
                    rows: classRecapRows,
                  });
                } else {
                  exportLegerToPDF({
                    school,
                    academicYear: currentYear,
                    semester: currentSemester,
                    classRoom: currentClass,
                    subjects,
                    legerRows,
                  });
                }
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#0f1f3d] text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF ({printMode === 'leger' ? 'Landscape' : 'Portrait'})</span>
            </button>

            <button
              onClick={() => handleDirectPrint(printMode === 'leger' ? 'landscape' : 'portrait')}
              className="px-4 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#172e59] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>Print Langsung</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Printable Document Sheet (White A4 Preview + Print Surface) */}
      <div
        className={`bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-10 mx-auto print:shadow-none print:border-none print:p-0 ${
          printMode === 'leger' ? 'max-w-full overflow-x-auto' : 'max-w-[820px]'
        }`}
      >
        {/* Kop Sekolah */}
        <div className="flex items-center gap-4 pb-4 border-b-4 border-double border-[#0f1f3d]">
          <div className="w-16 h-16 rounded-xl border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
            {sanitizeImageUrl(school.logoUrl) ? (
              <img src={sanitizeImageUrl(school.logoUrl)} alt="Logo Sekolah" className="w-full h-full object-contain p-1" />
            ) : (
              <Building2 className="w-8 h-8 text-[#0f1f3d]" />
            )}
          </div>
          <div className="flex-1 text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">
              PEMERINTAH {school.district?.toUpperCase() || 'DINAS PENDIDIKAN'}
            </div>
            <h1 className="text-xl font-extrabold text-[#0f1f3d] uppercase tracking-tight">
              {school.name}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {[school.address, school.district, school.province].filter(Boolean).join(', ')}
            </p>
            <p className="text-[11px] text-slate-500">
              NPSN: {school.npsn} {school.phone ? `· Telp: ${school.phone}` : ''}{' '}
              {school.email ? `· Email: ${school.email}` : ''}
            </p>
          </div>
        </div>

        {/* Report Body by Mode */}
        {printMode === 'student_report' && currentStudent && (
          <div className="mt-6 space-y-5">
            <h2 className="text-center text-sm font-extrabold uppercase tracking-wide text-[#0f1f3d]">
              LAPORAN HASIL BELAJAR PESERTA DIDIK (RAPOR)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <div>
                  <span className="text-slate-500 inline-block w-32">Nama Peserta Didik</span>:{' '}
                  <strong className="text-[#0f1f3d]">{currentStudent.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500 inline-block w-32">NISN / NIS</span>:{' '}
                  <strong>
                    {currentStudent.nisn} / {currentStudent.nis || '-'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 inline-block w-32">Sekolah</span>:{' '}
                  <span>{school.name}</span>
                </div>
              </div>
              <div>
                <div>
                  <span className="text-slate-500 inline-block w-32">Kelas / Fase</span>:{' '}
                  <strong>{currentClass?.name || '-'} (Fase D)</strong>
                </div>
                <div>
                  <span className="text-slate-500 inline-block w-32">Semester</span>:{' '}
                  <strong>{currentSemester?.name || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-500 inline-block w-32">Tahun Pelajaran</span>:{' '}
                  <strong>{currentYear?.name || '-'}</strong>
                </div>
              </div>
            </div>

            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead className="bg-[#0f1f3d] text-white">
                <tr>
                  <th className="border border-slate-300 px-2.5 py-2 text-center w-9">No</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">Mata Pelajaran</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">Rt. Ulangan</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">Rt. Tugas</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">ASTS</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">ASAS</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center">Nilai Akhir</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center">Predikat</th>
                </tr>
              </thead>
              <tbody>
                {studentSubjectRecaps.map((rec, idx) => (
                  <tr key={rec.subject.id}>
                    <td className="border border-slate-300 px-2.5 py-2 text-center">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">
                      {rec.subject.name}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center">
                      {formatScoreDisplay(rec.avgUlangan)}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center">
                      {formatScoreDisplay(rec.avgTugas)}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center">
                      {formatScoreDisplay(rec.asts)}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center">
                      {formatScoreDisplay(rec.asas)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                      {formatScoreDisplay(rec.finalScore)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                      {rec.predicate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-300 rounded-xl p-3">
                <div className="font-bold text-[#0f1f3d] mb-1.5">Ketidakhadiran</div>
                <div className="flex justify-between py-0.5 border-b border-slate-100">
                  <span>Sakit</span>
                  <strong>{sickDays || 0} hari</strong>
                </div>
                <div className="flex justify-between py-0.5 border-b border-slate-100">
                  <span>Izin</span>
                  <strong>{permitDays || 0} hari</strong>
                </div>
                <div className="flex justify-between py-0.5">
                  <span>Tanpa Keterangan</span>
                  <strong>{absentDays || 0} hari</strong>
                </div>
              </div>
              <div className="border border-slate-300 rounded-xl p-3">
                <div className="font-bold text-[#0f1f3d] mb-1.5">Catatan Wali Kelas</div>
                <p className="text-slate-700 leading-relaxed">{homeroomNote}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 text-xs text-center">
              <div>
                <div>Orang Tua / Wali,</div>
                <div className="h-16" />
                <div className="font-bold underline">
                  {currentStudent.parentName || '............................'}
                </div>
              </div>
              <div>
                <div>Wali Kelas {currentClass?.name || '-'},</div>
                <div className="h-16" />
                <div className="font-bold underline">
                  {currentClass?.homeroomTeacherName || '............................'}
                </div>
                <div className="text-[11px] text-slate-600">
                  NIP. {currentClass?.homeroomTeacherNip || '-'}
                </div>
              </div>
              <div>
                <div>
                  {school.district || 'Kota'}, {new Date().toLocaleDateString('id-ID')}
                </div>
                <div>Kepala Sekolah,</div>
                <div className="h-12" />
                <div className="font-bold underline">{school.principalName}</div>
                <div className="text-[11px] text-slate-600">NIP. {school.principalNip || '-'}</div>
              </div>
            </div>
          </div>
        )}

        {printMode === 'class_recap' && (
          <div className="mt-6 space-y-4">
            <h2 className="text-center text-sm font-extrabold uppercase text-[#0f1f3d]">
              REKAPITULASI NILAI AKHIR MATA PELAJARAN
            </h2>
            <div className="flex flex-wrap justify-between text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span>
                Mata Pelajaran: <strong>{currentSubject?.name || '-'}</strong>
              </span>
              <span>
                Kelas: <strong>{currentClass?.name || '-'}</strong> · Semester{' '}
                <strong>{currentSemester?.name || '-'}</strong> ({currentYear?.name || '-'})
              </span>
            </div>
            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead className="bg-[#0f1f3d] text-white">
                <tr>
                  <th className="border border-slate-300 px-2 py-2 text-center">No</th>
                  <th className="border border-slate-300 px-2.5 py-2">NISN</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">Nama Siswa</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">Rt. Ulangan</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">Rt. Tugas</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">ASTS</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">ASAS</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">Nilai Akhir</th>
                  <th className="border border-slate-300 px-2 py-2 text-center">Predikat</th>
                </tr>
              </thead>
              <tbody>
                {classRecapRows.map((r, idx) => (
                  <tr key={r.student.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{idx + 1}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono">{r.student.nisn}</td>
                    <td className="border border-slate-300 px-3 py-1.5 font-semibold">{r.student.name}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{formatScoreDisplay(r.avgUlangan)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{formatScoreDisplay(r.avgTugas)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{formatScoreDisplay(r.asts)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{formatScoreDisplay(r.asas)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">{formatScoreDisplay(r.finalScore)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">{r.predicate}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-center">
              <div>
                <div>Mengetahui, Kepala Sekolah</div>
                <div className="h-16" />
                <div className="font-bold underline">{school.principalName}</div>
                <div>NIP. {school.principalNip || '-'}</div>
              </div>
              <div>
                <div>Guru Mata Pelajaran</div>
                <div className="h-16" />
                <div className="font-bold underline">
                  {currentClass?.homeroomTeacherName || '............................'}
                </div>
                <div>NIP. {currentClass?.homeroomTeacherNip || '-'}</div>
              </div>
            </div>
          </div>
        )}

        {printMode === 'leger' && (
          <div className="mt-6 space-y-4">
            <h2 className="text-center text-sm font-extrabold uppercase text-[#0f1f3d]">
              LEGER NILAI PESERTA DIDIK — KELAS {currentClass?.name || '-'} (A4 LANDSCAPE)
            </h2>
            <p className="text-center text-xs text-slate-600">
              Tahun Pelajaran: {currentYear?.name || '-'} · Semester: {currentSemester?.name || '-'} · Wali Kelas:{' '}
              {currentClass?.homeroomTeacherName || '-'}
            </p>
            <table className="w-full text-[11px] border-collapse border border-slate-300">
              <thead className="bg-[#0f1f3d] text-white">
                <tr>
                  <th className="border border-slate-300 px-1.5 py-2 text-center">No</th>
                  <th className="border border-slate-300 px-2 py-2">NISN</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Nama Siswa</th>
                  {subjects.map((sbj) => (
                    <th key={sbj.id} className="border border-slate-300 px-1.5 py-2 text-center">
                      {sbj.code}
                    </th>
                  ))}
                  <th className="border border-slate-300 px-2 py-2 text-center bg-[#162c54]">Jml</th>
                  <th className="border border-slate-300 px-2 py-2 text-center bg-[#162c54]">Rata2</th>
                  <th className="border border-slate-300 px-2 py-2 text-center bg-[#162c54]">Rank</th>
                </tr>
              </thead>
              <tbody>
                {legerRows.map((row, idx) => (
                  <tr key={row.student.id}>
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center">{idx + 1}</td>
                    <td className="border border-slate-300 px-2 py-1.5 font-mono">{row.student.nisn}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold whitespace-nowrap">
                      {row.student.name}
                    </td>
                    {subjects.map((sbj) => (
                      <td key={sbj.id} className="border border-slate-300 px-1.5 py-1.5 text-center">
                        {formatScoreDisplay(row.subjectScores[sbj.id])}
                      </td>
                    ))}
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">{row.total}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                      {formatScoreDisplay(row.average)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-extrabold">
                      {row.rank ?? '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-center">
              <div>
                <div>Mengetahui, Kepala Sekolah</div>
                <div className="h-14" />
                <div className="font-bold underline">{school.principalName}</div>
                <div>NIP. {school.principalNip || '-'}</div>
              </div>
              <div>
                <div>Wali Kelas {currentClass?.name || '-'}</div>
                <div className="h-14" />
                <div className="font-bold underline">
                  {currentClass?.homeroomTeacherName || '............................'}
                </div>
                <div>NIP. {currentClass?.homeroomTeacherNip || '-'}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
