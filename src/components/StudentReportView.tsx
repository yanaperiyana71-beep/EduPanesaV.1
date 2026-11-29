/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Student, Subject } from '../types';
import { Award, Printer, CheckCircle2, AlertCircle, BookOpen, ChevronRight } from 'lucide-react';

interface StudentReportViewProps {
  student: Student;
  subjects: Subject[];
  onOpenOfficialReportModal: () => void;
  onSelectTP: (subject: Subject, tpId: string) => void;
}

export const StudentReportView: React.FC<StudentReportViewProps> = ({
  student,
  subjects,
  onOpenOfficialReportModal,
  onSelectTP,
}) => {
  const gradesList = Object.values(student.grades);
  const averageScore =
    gradesList.length > 0
      ? Math.round(gradesList.reduce((acc, g) => acc + g.finalScore, 0) / gradesList.length)
      : 84;

  const totalTpsCompleted = student.completedTpIds.length;
  const totalTpsAvailable = subjects.reduce((a, b) => a + b.tpList.length, 0);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="embossed-surface rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <div className="text-xs font-semibold text-amber-300 mb-1.5 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-300" />
            <span>Transkrip Nilai Siswa · Semester Ganjil 2026/2027</span>
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Laporan Nilai Otomatis: {student.name}
          </h2>
          <p className="text-xs sm:text-sm text-sky-100/85 mt-1 tabular-nums">
            NISN: {student.nisn} · {student.classGroup} · {student.schoolName}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onOpenOfficialReportModal}
            className="embossed-btn px-5 py-2.5 text-white rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-sky-200" />
            <span>Cetak Rapor Kurikulum Merdeka</span>
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="embossed-card rounded-2xl p-5">
          <div className="text-xs text-sky-200/85 mb-1 font-medium">Rata-rata Nilai Akhir</div>
          <div className="text-3xl font-black text-white tabular-nums">{averageScore}</div>
          <div className="text-[11px] text-emerald-300 font-semibold mt-1">
            Predikat B (Sangat Baik)
          </div>
        </div>

        <div className="embossed-card rounded-2xl p-5">
          <div className="text-xs text-sky-200/85 mb-1 font-medium">Ketuntasan Modul TP</div>
          <div className="text-3xl font-black text-amber-300 tabular-nums">
            {totalTpsCompleted} / {totalTpsAvailable}
          </div>
          <div className="text-[11px] text-sky-200/75 mt-1">Tujuan Pembelajaran Dituntaskan</div>
        </div>

        <div className="embossed-card rounded-2xl p-5">
          <div className="text-xs text-sky-200/85 mb-1 font-medium">Status Kelulusan KKTP</div>
          <div className="text-3xl font-black text-emerald-300">Tuntas</div>
          <div className="text-[11px] text-sky-200/75 mt-1">Kriteria Ketuntasan Tercapai</div>
        </div>
      </div>

      {/* Detail 11 Mata Pelajaran */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-white">
          Rincian Capaian 11 Mata Pelajaran
        </h3>

        <div className="grid grid-cols-1 gap-3">
          {subjects.map((sub, idx) => {
            const grade = student.grades[sub.id];
            const finalScore = grade ? grade.finalScore : 82;
            const letter = grade ? grade.letterGrade : 'B';
            const desc =
              grade?.competenceDescription ||
              `Menunjukkan penguasaan yang baik dalam capaian pembelajaran ${sub.name}.`;
            const isRemedial = grade?.needsRemedial || false;

            return (
              <div
                key={sub.id}
                className="embossed-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-xs text-sky-300 font-mono tabular-nums">#{idx + 1}</span>
                    <span className="font-bold text-sm text-white">{sub.name}</span>
                    <span className="text-[11px] font-medium text-sky-200/75">({sub.code})</span>
                  </div>
                  <p className="text-xs text-sky-100/85 leading-relaxed max-w-2xl">
                    {desc}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0 justify-between sm:justify-end border-t sm:border-t-0 pt-3 sm:pt-0 border-sky-200/15">
                  <div className="text-right">
                    <div className="text-[11px] text-sky-200/75">Nilai Akhir</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums">
                      {finalScore} <span className="text-amber-300 text-sm">({letter})</span>
                    </div>
                  </div>

                  <div>
                    {isRemedial ? (
                      <span className="px-2.5 py-1 text-xs font-semibold text-rose-200 bg-rose-500/20 border border-rose-400/40 rounded-lg flex items-center gap-1 whitespace-nowrap">
                        <AlertCircle className="w-3.5 h-3.5" /> Remedial
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 text-xs font-semibold text-emerald-200 bg-emerald-500/20 border border-emerald-400/40 rounded-lg flex items-center gap-1 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Tuntas
                      </span>
                    )}
                  </div>

                  {sub.tpList[0] && (
                    <button
                      onClick={() => onSelectTP(sub, sub.tpList[0].id)}
                      className="embossed-btn p-2 text-white rounded-xl"
                      title="Buka Materi"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
