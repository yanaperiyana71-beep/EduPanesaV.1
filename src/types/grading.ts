export type GradingRole = 'admin' | 'guru' | 'wali_kelas' | 'siswa';

export type GradingSubSection =
  | 'dashboard'
  | 'school'
  | 'years_semesters'
  | 'classes_subjects'
  | 'teachers'
  | 'students'
  | 'ulangan'
  | 'tugas'
  | 'asts_asas'
  | 'recap_weights'
  | 'ledger_report'
  | 'security_audit';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: GradingRole;
  schoolId: string;
  teacherId?: string;
  studentId?: string;
  staffRegistryId?: string;
  assignedClassIds?: string[];
  assignedSubjectIds?: string[];
  homeroomClassId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffRegistryEntry {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  email: string;
  displayName: string;
  nip?: string;
  role: GradingRole;
  assignedClassIds?: string[];
  assignedSubjectIds?: string[];
  homeroomClassId?: string;
  status: 'Aktif' | 'Nonaktif';
  activatedUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface School {
  id: string;
  name: string;
  npsn: string;
  address?: string;
  district?: string;
  province?: string;
  phone?: string;
  email?: string;
  website?: string;
  principalName: string;
  principalNip?: string;
  logoUrl?: string;
  ownerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AcademicYear {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  name: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Semester {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  academicYearId: string;
  name: 'Ganjil' | 'Genap';
  code: 1 | 2;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClassRoom {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  academicYearId: string;
  name: string;
  level: 'VII' | 'VIII' | 'IX';
  homeroomTeacherId?: string;
  homeroomTeacherName?: string;
  homeroomTeacherNip?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentRecord {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  nisn: string;
  nis?: string;
  name: string;
  gender: 'L' | 'P';
  classId: string;
  className?: string;
  parentName?: string;
  studentEmail?: string;
  studentUid?: string;
  status: 'Aktif' | 'Lulus' | 'Pindah';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubjectRecord {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  code: string;
  name: string;
  category?: string;
  kktp: number;
  order?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherRecord {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  nip: string;
  name: string;
  email?: string;
  role: GradingRole;
  subjectIds?: string[];
  classIds?: string[];
  homeroomClassId?: string;
  status: 'Aktif' | 'Cuti';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssessmentItem {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  academicYearId: string;
  semesterId: string;
  classId: string;
  subjectId: string;
  type: 'ulangan' | 'tugas';
  title: string;
  order: number;
  date?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentScoreSheet {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  academicYearId: string;
  semesterId: string;
  classId: string;
  subjectId: string;
  studentId: string;
  studentEmail?: string;
  studentUid?: string;
  reportCardId?: string;
  ulanganScores: Record<string, number | null>;
  tugasScores: Record<string, number | null>;
  asts?: number | null;
  asas?: number | null;
  updatedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GradeSetting {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  academicYearId: string;
  semesterId: string;
  ulanganWeight: number;
  tugasWeight: number;
  astsWeight: number;
  asasWeight: number;
  kktp: number;
  updatedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportCard {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  staffUids?: string[];
  staffEmails?: string[];
  academicYearId: string;
  semesterId: string;
  classId: string;
  studentId: string;
  studentEmail?: string;
  studentUid?: string;
  sickDays: number;
  permitDays: number;
  absentDays: number;
  homeroomNote: string;
  status: 'draft' | 'final';
  updatedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScoreRecapRow {
  student: StudentRecord;
  subject: SubjectRecord;
  avgUlangan: number | null;
  avgTugas: number | null;
  asts: number | null;
  asas: number | null;
  finalScore: number | null;
  predicate: 'A' | 'B' | 'C' | 'D' | '-';
  predicateLabel: string;
  isComplete: boolean;
  missingComponents: string[];
  rank: number | null;
}

export interface PublicDashboardSummary {
  id: string;
  schoolId: string;
  schoolOwnerUid: string;
  schoolName: string;
  npsn: string;
  district?: string;
  province?: string;
  academicYearName: string;
  semesterName: string;
  classCount: number;
  subjectCount: number;
  studentCount: number;
  assessmentCount: number;
  scoreSheetCount: number;
  reportFinalizedCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

