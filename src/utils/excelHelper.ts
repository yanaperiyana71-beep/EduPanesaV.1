/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { Student, TeacherAccount } from '../types';

export interface ParsedAccountsResult {
  teachers: TeacherAccount[];
  students: Student[];
  totalRows: number;
  errors: string[];
}

const MAX_IMPORT_ROWS = 2000;
const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Prevents spreadsheet formula injection (CSV/Excel leading = + - @ \t \r)
 */
export function sanitizeSpreadsheetCell(value: unknown): string | number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const str = String(value ?? '');
  if (!str) return '';
  const trimmedStart = str.replace(/^[\s]+/, '');
  if (/^[=+\-@\t\r]/.test(str) || /^[=+\-@]/.test(trimmedStart)) {
    return `'${str}`;
  }
  return str;
}

function stripFormulaPrefix(value: string): string {
  return value.replace(/^['\t\r]+/, '').trim();
}

/**
 * Downloads a pre-formatted Excel template for importing Teachers & Students (without plaintext passwords)
 */
export function downloadAccountTemplate(): void {
  const sampleData = [
    {
      Peran: 'Guru',
      Nama_Lengkap: 'Dra. Endang Purwanti',
      NIP_atau_NISN: '19780516 200604 2 007',
      Email_atau_Username: 'endang.purwanti@guru.smp.belajar.id',
      Kelas_Rombel: '-',
      Jenis_Kelamin: 'P',
      Mata_Pelajaran: 'Ilmu Pengetahuan Sosial (IPS)',
      Jabatan: 'Guru Mata Pelajaran',
      Nomor_HP: '0812-3344-5566',
    },
    {
      Peran: 'Guru',
      Nama_Lengkap: 'Fajar Nugraha, S.Pd.',
      NIP_atau_NISN: '19871025 201101 1 003',
      Email_atau_Username: 'fajar.nugraha@guru.smp.belajar.id',
      Kelas_Rombel: 'Kelas VII-B',
      Jenis_Kelamin: 'L',
      Mata_Pelajaran: 'Informatika',
      Jabatan: 'Wali Kelas',
      Nomor_HP: '0813-7788-9900',
    },
    {
      Peran: 'Siswa',
      Nama_Lengkap: 'Muhammad Farhan',
      NIP_atau_NISN: '0089123406',
      Email_atau_Username: 'farhan@siswa.belajar.id',
      Kelas_Rombel: 'Kelas VII-A',
      Jenis_Kelamin: 'L',
      Mata_Pelajaran: '-',
      Jabatan: 'Siswa',
      Nomor_HP: '0857-1122-3344',
    },
    {
      Peran: 'Siswa',
      Nama_Lengkap: 'Nadia Az-Zahra',
      NIP_atau_NISN: '0089123407',
      Email_atau_Username: 'nadia@siswa.belajar.id',
      Kelas_Rombel: 'Kelas VII-A',
      Jenis_Kelamin: 'P',
      Mata_Pelajaran: '-',
      Jabatan: 'Siswa',
      Nomor_HP: '0858-4455-6677',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Akun');

  worksheet['!cols'] = [
    { wch: 10 }, // Peran
    { wch: 28 }, // Nama_Lengkap
    { wch: 24 }, // NIP_atau_NISN
    { wch: 34 }, // Email_atau_Username
    { wch: 14 }, // Kelas_Rombel
    { wch: 14 }, // Jenis_Kelamin
    { wch: 30 }, // Mata_Pelajaran
    { wch: 22 }, // Jabatan
    { wch: 18 }, // Nomor_HP
  ];

  XLSX.writeFile(workbook, 'Template_Import_Akun_Guru_dan_Siswa.xlsx');
}

/**
 * Parses an uploaded Excel (.xlsx, .xls) or .csv file into Teacher and Student account lists
 */
export async function parseExcelAccountsFile(file: File): Promise<ParsedAccountsResult> {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error('Ukuran file Excel melebihi batas aman 5 MB.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array', cellFormula: false, cellHTML: false });

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });

        if (rawJson.length > MAX_IMPORT_ROWS) {
          throw new Error(`Jumlah baris melebihi batas maksimal ${MAX_IMPORT_ROWS} baris per unggahan.`);
        }

        const teachers: TeacherAccount[] = [];
        const students: Student[] = [];
        const errors: string[] = [];

        rawJson.forEach((row, index) => {
          const normalizedRow: Record<string, string> = {};
          Object.keys(row).forEach((key) => {
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
            const cleanKey = key.trim().toLowerCase().replace(/[\s_-]+/g, '');
            normalizedRow[cleanKey] = stripFormulaPrefix(String(row[key] ?? '')).slice(0, 200);
          });

          const peran = (
            normalizedRow['peran'] ||
            normalizedRow['role'] ||
            normalizedRow['tipe'] ||
            normalizedRow['jabatan'] ||
            ''
          ).toLowerCase();

          const nama =
            normalizedRow['namalengkap'] ||
            normalizedRow['nama'] ||
            normalizedRow['name'] ||
            '';

          const idNumber =
            normalizedRow['nipataunisn'] ||
            normalizedRow['nip'] ||
            normalizedRow['nisn'] ||
            normalizedRow['nomorinduk'] ||
            normalizedRow['id'] ||
            '';

          const email =
            normalizedRow['emailatauusername'] ||
            normalizedRow['email'] ||
            normalizedRow['username'] ||
            '';

          const kelas =
            normalizedRow['kelasrombel'] ||
            normalizedRow['kelas'] ||
            normalizedRow['rombel'] ||
            'Kelas VII-A';

          const genderRaw = (
            normalizedRow['jeniskelamin'] ||
            normalizedRow['gender'] ||
            normalizedRow['jk'] ||
            'L'
          ).toUpperCase();
          const gender: 'L' | 'P' = genderRaw.startsWith('P') ? 'P' : 'L';

          const mapel =
            normalizedRow['matapelajaran'] ||
            normalizedRow['mapel'] ||
            normalizedRow['subject'] ||
            'Guru Mata Pelajaran';

          const phone =
            normalizedRow['nomorhp'] ||
            normalizedRow['hp'] ||
            normalizedRow['telepon'] ||
            '';

          if (!nama) {
            errors.push(`Baris ${index + 2}: Nama lengkap kosong, baris dilewati.`);
            return;
          }

          const isTeacher =
            peran.includes('guru') ||
            peran.includes('teacher') ||
            peran.includes('wali') ||
            peran.includes('kepala');

          if (isTeacher) {
            const teacherNip = idNumber || `1980${String(index).padStart(4, '0')}`;
            const normalizedNipUsername = teacherNip.replace(/\s+/g, '');
            const cleanEmail = email.includes('@')
              ? email.toLowerCase()
              : `${normalizedNipUsername || nama.toLowerCase().replace(/[^a-z0-9]/g, '')}@guru.smp.belajar.id`;
            teachers.push({
              id: `tch-imp-${Date.now()}-${index}`,
              nip: teacherNip,
              name: nama,
              email: cleanEmail,
              username: normalizedNipUsername || cleanEmail.split('@')[0],
              subjectCode: mapel.slice(0, 5).toUpperCase(),
              subjectName: mapel,
              role: peran.includes('wali') ? 'Wali Kelas' : 'Guru Mata Pelajaran',
              schoolName: 'SMP Negeri 1 Merdeka Belajar',
              avatar: `https://images.unsplash.com/photo-${
                gender === 'P' ? '1573496359142-b8d87734a5a2' : '1507003211169-0a1dd7228f2d'
              }?auto=format&fit=crop&w=150&q=80`,
              phone,
              status: 'Aktif',
            });
          } else {
            const cleanStudentEmail = email.includes('@')
              ? email.toLowerCase()
              : `${(idNumber || nama.toLowerCase().replace(/[^a-z0-9]/g, '')).replace(/\s+/g, '')}@siswa.belajar.id`;
            students.push({
              id: `std-imp-${Date.now()}-${index}`,
              nisn: idNumber || `0089${String(Date.now()).slice(-6)}`,
              name: nama,
              username: cleanStudentEmail.split('@')[0],
              email: cleanStudentEmail,
              gender,
              classGroup: kelas || 'Kelas VII-A',
              schoolName: 'SMP Negeri 1 Merdeka Belajar',
              avatar: `https://images.unsplash.com/photo-${
                gender === 'P' ? '1534528741775-53994a69daeb' : '1539571696357-5a69c17a67c6'
              }?auto=format&fit=crop&w=150&q=80`,
              xp: 200,
              level: 1,
              streakDays: 1,
              badges: ['badge-explorer'],
              completedTpIds: [],
              grades: {},
            });
          }
        });

        resolve({
          teachers,
          students,
          totalRows: rawJson.length,
          errors,
        });
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = () => reject(new Error('Gagal membaca file Excel'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Exports Teachers and Students directories into Excel safely without passwords & with formula escaping
 */
export function exportAccountsToExcel(teachers: TeacherAccount[], students: Student[]): void {
  const teacherRows = teachers.map((t, idx) => ({
    No: idx + 1,
    NIP: sanitizeSpreadsheetCell(t.nip),
    Nama_Lengkap: sanitizeSpreadsheetCell(t.name),
    Peran_Jabatan: sanitizeSpreadsheetCell(t.role),
    Mata_Pelajaran: sanitizeSpreadsheetCell(t.subjectName),
    Email: sanitizeSpreadsheetCell(t.email),
    Username: sanitizeSpreadsheetCell(
      t.username || (t.nip ? t.nip.replace(/\s+/g, '') : t.email.split('@')[0])
    ),
    Nomor_Telepon: sanitizeSpreadsheetCell(t.phone || '-'),
    Status: sanitizeSpreadsheetCell(t.status),
    Sekolah: sanitizeSpreadsheetCell(t.schoolName),
  }));

  const studentRows = students.map((s, idx) => {
    const grades = Object.values(s.grades);
    const avg =
      grades.length > 0
        ? Math.round(grades.reduce((a, b) => a + b.finalScore, 0) / grades.length)
        : '-';
    return {
      No: idx + 1,
      NISN: sanitizeSpreadsheetCell(s.nisn),
      Nama_Lengkap: sanitizeSpreadsheetCell(s.name),
      Kelas: sanitizeSpreadsheetCell(s.classGroup),
      Jenis_Kelamin: sanitizeSpreadsheetCell(s.gender),
      Email: sanitizeSpreadsheetCell(s.email || `${s.nisn}@siswa.belajar.id`),
      Username: sanitizeSpreadsheetCell(s.username || s.nisn),
      XP: s.xp,
      Level: s.level,
      Rata_Rata_Nilai: avg,
      Total_TP_Tuntas: s.completedTpIds.length,
      Sekolah: sanitizeSpreadsheetCell(s.schoolName),
    };
  });

  const workbook = XLSX.utils.book_new();

  const wsTeachers = XLSX.utils.json_to_sheet(teacherRows);
  XLSX.utils.book_append_sheet(workbook, wsTeachers, 'Daftar Guru');

  const wsStudents = XLSX.utils.json_to_sheet(studentRows);
  XLSX.utils.book_append_sheet(workbook, wsStudents, 'Daftar Siswa');

  XLSX.writeFile(
    workbook,
    `Data_Akun_Guru_dan_Siswa_EduMerdeka_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
