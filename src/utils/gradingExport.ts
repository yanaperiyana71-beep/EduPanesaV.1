import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AcademicYear,
  ClassRoom,
  ReportCard,
  School,
  ScoreRecapRow,
  Semester,
  StudentRecord,
  SubjectRecord,
} from '../types/grading';
import { formatScoreDisplay } from './gradingEngine';
import { sanitizeSpreadsheetCell } from './excelHelper';
import { sanitizeImageUrl } from './googleDrive';

export interface LegerRowData {
  student: StudentRecord;
  subjectScores: Record<string, number | null>;
  total: number;
  average: number | null;
  rank: number | null;
}

export function exportClassRecapToExcel(params: {
  school: School;
  academicYear: AcademicYear | undefined;
  semester: Semester | undefined;
  classRoom: ClassRoom | undefined;
  subject: SubjectRecord | undefined;
  rows: ScoreRecapRow[];
}) {
  const headerInfo = [
    [sanitizeSpreadsheetCell(params.school.name)],
    [sanitizeSpreadsheetCell(`REKAPITULASI NILAI AKHIR MATA PELAJARAN: ${params.subject?.name || '-'}`)],
    [
      sanitizeSpreadsheetCell(
        `Kelas: ${params.classRoom?.name || '-'} | Tahun Pelajaran: ${params.academicYear?.name || '-'} | Semester: ${params.semester?.name || '-'}`
      ),
    ],
    [],
    [
      'No',
      'NISN',
      'Nama Siswa',
      'Rata-rata Ulangan',
      'Rata-rata Tugas',
      'ASTS',
      'ASAS',
      'Nilai Akhir',
      'Predikat',
      'Peringkat',
      'Status Kelengkapan',
    ],
  ];

  const dataRows = params.rows.map((r, idx) => [
    idx + 1,
    sanitizeSpreadsheetCell(r.student.nisn),
    sanitizeSpreadsheetCell(r.student.name),
    r.avgUlangan ?? '-',
    r.avgTugas ?? '-',
    r.asts ?? '-',
    r.asas ?? '-',
    r.finalScore ?? '-',
    sanitizeSpreadsheetCell(r.predicate),
    r.rank ?? '-',
    sanitizeSpreadsheetCell(
      r.isComplete ? 'LENGKAP' : `BELUM LENGKAP (${r.missingComponents.join(', ')})`
    ),
  ]);

  const ws = XLSX.utils.aoa_to_sheet([...headerInfo, ...dataRows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Nilai');
  const safeName = `Rekap_${params.classRoom?.name || 'Kelas'}_${params.subject?.code || 'Mapel'}.xlsx`.replace(
    /[^\w.-]+/g,
    '_'
  );
  XLSX.writeFile(wb, safeName);
}

export function exportLegerToExcel(params: {
  school: School;
  academicYear: AcademicYear | undefined;
  semester: Semester | undefined;
  classRoom: ClassRoom | undefined;
  subjects: SubjectRecord[];
  legerRows: LegerRowData[];
}) {
  const headerRow = [
    'No',
    'NISN',
    'Nama Siswa',
    ...params.subjects.map((s) => sanitizeSpreadsheetCell(s.code)),
    'Jumlah',
    'Rata-rata',
    'Peringkat',
  ];

  const sheetData = [
    [sanitizeSpreadsheetCell(params.school.name)],
    [sanitizeSpreadsheetCell(`LEGER NILAI KELAS ${params.classRoom?.name || '-'}`)],
    [
      sanitizeSpreadsheetCell(
        `Tahun Pelajaran: ${params.academicYear?.name || '-'} | Semester: ${params.semester?.name || '-'}`
      ),
    ],
    [],
    headerRow,
    ...params.legerRows.map((row, idx) => [
      idx + 1,
      sanitizeSpreadsheetCell(row.student.nisn),
      sanitizeSpreadsheetCell(row.student.name),
      ...params.subjects.map((s) => row.subjectScores[s.id] ?? '-'),
      row.total,
      row.average ?? '-',
      row.rank ?? '-',
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Leger Nilai');
  const safeName = `Leger_${params.classRoom?.name || 'Kelas'}_${params.semester?.name || 'Sem'}.xlsx`.replace(
    /[^\w.-]+/g,
    '_'
  );
  XLSX.writeFile(wb, safeName);
}

function drawPdfSchoolHeader(
  doc: jsPDF,
  school: School,
  pageWidth: number,
  subtitle: string
): number {
  let textStartX = 14;
  const safeLogo = sanitizeImageUrl(school.logoUrl);
  if (safeLogo && safeLogo.startsWith('data:image/')) {
    try {
      const imgType = safeLogo.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(safeLogo, imgType, 14, 10, 18, 18);
      textStartX = 36;
    } catch {
      textStartX = 14;
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 31, 61);
  doc.text(school.name.toUpperCase(), textStartX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const addrLine = [school.address, school.district, school.province]
    .filter(Boolean)
    .join(', ');
  if (addrLine) doc.text(addrLine, textStartX, 21);
  doc.text(
    `NPSN: ${school.npsn}${school.phone ? ` · Telp: ${school.phone}` : ''}${school.email ? ` · ${school.email}` : ''}`,
    textStartX,
    25.5
  );

  doc.setDrawColor(15, 31, 61);
  doc.setLineWidth(0.7);
  doc.line(14, 30, pageWidth - 14, 30);
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.3);
  doc.line(14, 31.2, pageWidth - 14, 31.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 31, 61);
  doc.text(subtitle, pageWidth / 2, 38, { align: 'center' });

  return 44;
}

export function exportClassRecapToPDF(params: {
  school: School;
  academicYear: AcademicYear | undefined;
  semester: Semester | undefined;
  classRoom: ClassRoom | undefined;
  subject: SubjectRecord | undefined;
  teacherName: string;
  teacherNip?: string;
  rows: ScoreRecapRow[];
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const startY = drawPdfSchoolHeader(
    doc,
    params.school,
    pageWidth,
    'REKAPITULASI NILAI AKHIR MATA PELAJARAN'
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`Mata Pelajaran : ${params.subject?.name || '-'}`, 14, startY);
  doc.text(`Kelas : ${params.classRoom?.name || '-'}`, 120, startY);
  doc.text(`Tahun Pelajaran : ${params.academicYear?.name || '-'}`, 14, startY + 5);
  doc.text(`Semester : ${params.semester?.name || '-'}`, 120, startY + 5);

  autoTable(doc, {
    startY: startY + 10,
    head: [
      [
        'No',
        'NISN',
        'Nama Siswa',
        'Rt. Ulangan',
        'Rt. Tugas',
        'ASTS',
        'ASAS',
        'Nilai Akhir',
        'Predikat',
        'Ket.',
      ],
    ],
    body: params.rows.map((r, idx) => [
      idx + 1,
      r.student.nisn,
      r.student.name,
      formatScoreDisplay(r.avgUlangan),
      formatScoreDisplay(r.avgTugas),
      formatScoreDisplay(r.asts),
      formatScoreDisplay(r.asas),
      formatScoreDisplay(r.finalScore),
      r.predicate,
      r.isComplete ? 'Lengkap' : 'Belum Lengkap',
    ]),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 31, 61], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'center' },
      6: { halign: 'center' },
      7: { halign: 'center', fontStyle: 'bold' },
      8: { halign: 'center', fontStyle: 'bold' },
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180) + 14;
  doc.setFontSize(9);
  doc.text('Mengetahui,', 14, finalY);
  doc.text('Kepala Sekolah,', 14, finalY + 5);
  doc.text(params.school.principalName, 14, finalY + 25);
  doc.text(`NIP. ${params.school.principalNip || '-'}`, 14, finalY + 30);

  doc.text(`${params.school.district || 'Bandung'}, ${new Date().toLocaleDateString('id-ID')}`, 132, finalY);
  doc.text('Guru Mata Pelajaran,', 132, finalY + 5);
  doc.text(params.teacherName || '-', 132, finalY + 25);
  doc.text(`NIP. ${params.teacherNip || '-'}`, 132, finalY + 30);

  doc.save(
    `Rekap_Nilai_${params.classRoom?.name || 'Kelas'}_${params.subject?.code || 'Mapel'}.pdf`
  );
}

export function exportLegerToPDF(params: {
  school: School;
  academicYear: AcademicYear | undefined;
  semester: Semester | undefined;
  classRoom: ClassRoom | undefined;
  subjects: SubjectRecord[];
  legerRows: LegerRowData[];
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const startY = drawPdfSchoolHeader(
    doc,
    params.school,
    pageWidth,
    `LEGER NILAI PESERTA DIDIK — KELAS ${params.classRoom?.name || '-'}`
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Tahun Pelajaran: ${params.academicYear?.name || '-'}   |   Semester: ${params.semester?.name || '-'}   |   Wali Kelas: ${params.classRoom?.homeroomTeacherName || '-'}`,
    pageWidth / 2,
    startY,
    { align: 'center' }
  );

  autoTable(doc, {
    startY: startY + 5,
    head: [
      [
        'No',
        'NISN',
        'Nama Siswa',
        ...params.subjects.map((s) => s.code),
        'Jumlah',
        'Rata-rata',
        'Rank',
      ],
    ],
    body: params.legerRows.map((row, idx) => [
      idx + 1,
      row.student.nisn,
      row.student.name,
      ...params.subjects.map((s) => formatScoreDisplay(row.subjectScores[s.id])),
      row.total,
      formatScoreDisplay(row.average),
      row.rank ?? '-',
    ]),
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [15, 31, 61], textColor: 255, fontStyle: 'bold', halign: 'center' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 12;
  doc.setFontSize(8.5);
  doc.text('Mengetahui, Kepala Sekolah', 20, finalY);
  doc.text(params.school.principalName, 20, finalY + 20);
  doc.text(`NIP. ${params.school.principalNip || '-'}`, 20, finalY + 25);

  doc.text(`Wali Kelas ${params.classRoom?.name || '-'}`, 210, finalY);
  doc.text(params.classRoom?.homeroomTeacherName || '-', 210, finalY + 20);
  doc.text(`NIP. ${params.classRoom?.homeroomTeacherNip || '-'}`, 210, finalY + 25);

  doc.save(`Leger_Nilai_${params.classRoom?.name || 'Kelas'}.pdf`);
}

export function exportStudentReportToPDF(params: {
  school: School;
  academicYear: AcademicYear | undefined;
  semester: Semester | undefined;
  classRoom: ClassRoom | undefined;
  student: StudentRecord;
  subjectRecaps: ScoreRecapRow[];
  reportCard?: ReportCard;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const startY = drawPdfSchoolHeader(
    doc,
    params.school,
    pageWidth,
    'LAPORAN HASIL BELAJAR PESERTA DIDIK (RAPOR)'
  );

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Nama Peserta Didik : ${params.student.name}`, 14, startY);
  doc.text(`Kelas : ${params.classRoom?.name || params.student.className || '-'}`, 125, startY);
  doc.text(`NISN / NIS : ${params.student.nisn} / ${params.student.nis || '-'}`, 14, startY + 5);
  doc.text(`Tahun Pelajaran : ${params.academicYear?.name || '-'}`, 125, startY + 5);
  doc.text(`Sekolah : ${params.school.name}`, 14, startY + 10);
  doc.text(`Semester : ${params.semester?.name || '-'}`, 125, startY + 10);

  autoTable(doc, {
    startY: startY + 15,
    head: [['No', 'Mata Pelajaran', 'Rt. Ulangan', 'Rt. Tugas', 'ASTS', 'ASAS', 'Nilai Akhir', 'Predikat']],
    body: params.subjectRecaps.map((r, idx) => [
      idx + 1,
      r.subject.name,
      formatScoreDisplay(r.avgUlangan),
      formatScoreDisplay(r.avgTugas),
      formatScoreDisplay(r.asts),
      formatScoreDisplay(r.asas),
      formatScoreDisplay(r.finalScore),
      `${r.predicate} (${r.predicateLabel})`,
    ]),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 31, 61], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const tableEndY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 8;

  doc.setFont('helvetica', 'bold');
  doc.text('Ketidakhadiran:', 14, tableEndY);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Sakit: ${params.reportCard?.sickDays ?? 0} hari   |   Izin: ${params.reportCard?.permitDays ?? 0} hari   |   Tanpa Keterangan: ${params.reportCard?.absentDays ?? 0} hari`,
    14,
    tableEndY + 5
  );

  doc.setFont('helvetica', 'bold');
  doc.text('Catatan Wali Kelas:', 14, tableEndY + 12);
  doc.setFont('helvetica', 'normal');
  const noteLines = doc.splitTextToSize(
    params.reportCard?.homeroomNote ||
      'Terus tingkatkan semangat belajar, kedisiplinan, dan partisipasi aktif di kelas.',
    180
  );
  doc.text(noteLines, 14, tableEndY + 17);

  const sigY = tableEndY + 34;
  doc.text('Orang Tua / Wali,', 14, sigY);
  doc.text(params.student.parentName || '.............................', 14, sigY + 22);

  doc.text('Wali Kelas,', 80, sigY);
  doc.text(params.classRoom?.homeroomTeacherName || '-', 80, sigY + 22);
  doc.text(`NIP. ${params.classRoom?.homeroomTeacherNip || '-'}`, 80, sigY + 27);

  doc.text('Kepala Sekolah,', 145, sigY);
  doc.text(params.school.principalName, 145, sigY + 22);
  doc.text(`NIP. ${params.school.principalNip || '-'}`, 145, sigY + 27);

  doc.save(`Rapor_${params.student.name.replace(/\s+/g, '_')}.pdf`);
}
