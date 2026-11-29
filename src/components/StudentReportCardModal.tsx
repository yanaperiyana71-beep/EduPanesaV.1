/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Student, Subject } from '../types';
import { Printer, X, Download, Award, CheckCircle } from 'lucide-react';

interface StudentReportCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student;
  subjects: Subject[];
}

export const StudentReportCardModal: React.FC<StudentReportCardModalProps> = ({
  isOpen,
  onClose,
  student,
  subjects,
}) => {
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  // Calculate overall grade statistics
  const gradesList = Object.values(student.grades);
  const overallAverage =
    gradesList.length > 0
      ? Math.round(gradesList.reduce((acc, g) => acc + g.finalScore, 0) / gradesList.length)
      : 85;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="embossed-surface rounded-2xl max-w-4xl w-full my-6 overflow-hidden flex flex-col">
        {/* Modal Controls Bar (hidden during print) */}
        <div className="no-print embossed-topbar px-6 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="embossed-raised w-8 h-8 rounded-xl flex items-center justify-center">
              <Award className="w-4 h-4 text-amber-300" />
            </div>
            <span className="text-sm font-bold text-white">
              Rapor Hasil Belajar Siswa (Kurikulum Merdeka)
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handlePrint}
              className="embossed-btn px-3.5 py-1.5 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-sky-200" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              onClick={onClose}
              className="embossed-well p-1.5 text-sky-200 hover:text-white rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Official Document Container — kept clean white paper for official A4 printing */}
        <div className="p-6 sm:p-10 bg-white text-slate-900 overflow-y-auto max-h-[82vh] rounded-b-2xl">
          {/* Kop Surat Sekolah */}
          <div className="border-b-2 border-slate-900 pb-4 mb-6 text-center">
            <div className="text-xs font-semibold tracking-widest text-slate-600 uppercase">
              Pemerintah Daerah Provinsi Jawa Barat · Dinas Pendidikan
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 uppercase tracking-tight mt-0.5">
              SMP Negeri 1 Merdeka Belajar
            </h2>
            <p className="text-xs text-slate-600">
              Jl. Pendidikan No. 45, Kompleks Pusat Edukasi · NPSN: 20214890 · Akreditasi: A (Unggul)
            </p>
            <div className="text-[11px] text-slate-500 mt-1 italic">
              Laporan Capaian Kompetensi Peserta Didik (Rapor Asesmen Kurikulum Merdeka)
            </div>
          </div>

          {/* Identitas Siswa */}
          <div className="grid grid-cols-2 gap-4 text-xs mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="space-y-1.5">
              <div className="flex">
                <span className="w-32 text-slate-500">Nama Peserta Didik</span>
                <span className="font-bold text-slate-900">: {student.name}</span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-500">Nomor Induk / NISN</span>
                <span className="font-medium text-slate-800">: {student.nisn}</span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-500">Kelas / Fase</span>
                <span className="font-medium text-slate-800">: {student.classGroup} / Fase D</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex">
                <span className="w-32 text-slate-500">Sekolah</span>
                <span className="font-medium text-slate-800">: {student.schoolName}</span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-500">Semester</span>
                <span className="font-medium text-slate-800">: 1 (Ganjil)</span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-500">Tahun Pelajaran</span>
                <span className="font-medium text-slate-800">: 2026/2027</span>
              </div>
            </div>
          </div>

          {/* Tabel Nilai 11 Mata Pelajaran */}
          <div className="mb-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              A. Nilai Capaian Kompetensi Mata Pelajaran
            </h3>

            <div className="border border-slate-300 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold">
                    <th className="py-2.5 px-3 w-10 text-center border-r border-slate-200">No</th>
                    <th className="py-2.5 px-3 w-56 border-r border-slate-200">Mata Pelajaran (11 Mapel)</th>
                    <th className="py-2.5 px-3 w-20 text-center border-r border-slate-200">Nilai Akhir</th>
                    <th className="py-2.5 px-3 w-16 text-center border-r border-slate-200">Predikat</th>
                    <th className="py-2.5 px-3">Capaian Kompetensi (Deskripsi Pembelajaran)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {subjects.map((sub, idx) => {
                    const grade = student.grades[sub.id];
                    const finalScore = grade ? grade.finalScore : 82;
                    const letterGrade = grade ? grade.letterGrade : 'B';
                    const description =
                      grade?.competenceDescription ||
                      `Menunjukkan penguasaan yang baik dalam capaian pembelajaran ${sub.name}, mampu mengikuti penugasan mandiri.`;

                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 text-center border-r border-slate-200 text-slate-500 font-medium">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-200 font-medium text-slate-900">
                          {sub.name}
                        </td>
                        <td className="py-2.5 px-3 text-center border-r border-slate-200 font-bold font-mono text-slate-900">
                          {finalScore}
                        </td>
                        <td className="py-2.5 px-3 text-center border-r border-slate-200 font-bold">
                          <span
                            className={
                              letterGrade === 'A'
                                ? 'text-emerald-700'
                                : letterGrade === 'B'
                                ? 'text-blue-700'
                                : 'text-amber-700'
                            }
                          >
                            {letterGrade}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 text-[11px] leading-relaxed">
                          {description}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Ringkasan & Ekstrakurikuler */}
          <div className="grid grid-cols-2 gap-4 text-xs mb-8">
            <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/70">
              <div className="font-bold text-slate-900 mb-2">B. Ketidakhadiran & Perilaku:</div>
              <div className="space-y-1 text-slate-600">
                <div className="flex justify-between">
                  <span>Sakit:</span>
                  <span className="font-bold">0 Hari</span>
                </div>
                <div className="flex justify-between">
                  <span>Izin:</span>
                  <span className="font-bold">1 Hari</span>
                </div>
                <div className="flex justify-between">
                  <span>Tanpa Keterangan:</span>
                  <span className="font-bold">0 Hari</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span>Predikat Karakter Profil Pelajar Pancasila:</span>
                  <span className="font-bold text-emerald-700">Sangat Baik (A)</span>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/70">
              <div className="font-bold text-slate-900 mb-2">C. Catatan Guru & Pembina:</div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Ananda {student.name} memiliki motivasi belajar yang sangat tinggi, aktif dalam diskusi
                kelas, dan konsisten menuntaskan kuis formatif di platform LMS. Pertahankan prestasimu!
              </p>
            </div>
          </div>

          {/* Tanda Tangan Resmi */}
          <div className="grid grid-cols-3 text-center text-xs text-slate-800 pt-4">
            <div>
              <p className="text-slate-500 mb-14">Mengetahui,<br />Orang Tua / Wali Siswa</p>
              <div className="font-bold underline text-slate-900">( ....................................... )</div>
            </div>

            <div>
              <p className="text-slate-500 mb-14">
                Diberikan di: Bandung<br />
                Wali Kelas VII-A
              </p>
              <div className="font-bold underline text-slate-900">
                Yana Periyana, S.Pd., M.Si.
              </div>
              <div className="text-[10px] text-slate-500">NIP. 19820512 200801 1 009</div>
            </div>

            <div>
              <p className="text-slate-500 mb-14">
                Mengetahui,<br />
                Kepala Sekolah
              </p>
              <div className="font-bold underline text-slate-900">
                Dr. Rahmat Hidayat, M.Pd.
              </div>
              <div className="text-[10px] text-slate-500">NIP. 19740315 199903 1 004</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
