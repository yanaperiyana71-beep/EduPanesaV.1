/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Subject, Student, TeacherAccount } from '../types';
import { INITIAL_SUBJECTS, INITIAL_STUDENTS, INITIAL_TEACHERS } from '../data/mockData';
import { calculateSubjectGrade } from './gradeCalculator';

const STORAGE_KEYS = {
  SUBJECTS: 'edumerdeka_subjects_v1',
  STUDENTS: 'edumerdeka_students_v1',
  TEACHERS: 'edumerdeka_teachers_v1',
  LIVE_SESSION: 'edusmart_live_session',
  LEGACY_USER_ROLE: 'edumerdeka_user_role',
  LEGACY_ACTIVE_STUDENT: 'edumerdeka_active_student_id',
};

function stripSensitiveFields<T extends Record<string, unknown>>(item: T): Omit<T, 'password'> {
  if (!item || typeof item !== 'object') return item as Omit<T, 'password'>;
  const clone = { ...item } as Record<string, unknown>;
  delete clone.password;
  return clone as Omit<T, 'password'>;
}

export function sanitizeStudentsForStorage(students: Student[]): Student[] {
  return students.map((s) => stripSensitiveFields(s as unknown as Record<string, unknown>) as unknown as Student);
}

export function normalizeUsername(value: string): string {
  return String(value || '').trim().replace(/\s+/g, '');
}

const SEED_NIP_TO_USERNAME: Record<string, string> = {
  '198205122008011009': 'admin',
  '197903142005011004': 'hendra',
  '198511202010012012': 'nurul',
  '199008152015022008': 'sarah',
  '198804022012011007': 'bambang',
};

export function sanitizeTeachersForStorage(teachers: TeacherAccount[]): TeacherAccount[] {
  return teachers.map((t) => {
    const cleaned = stripSensitiveFields(t as unknown as Record<string, unknown>) as unknown as TeacherAccount;
    const currentUsername = (cleaned.username || '').trim();
    const compactUsername = normalizeUsername(currentUsername);
    if (compactUsername && SEED_NIP_TO_USERNAME[compactUsername]) {
      return {
        ...cleaned,
        username: SEED_NIP_TO_USERNAME[compactUsername],
      };
    }
    if (!currentUsername) {
      const emailPrefix = (cleaned.email || '').split('@')[0]?.trim();
      return {
        ...cleaned,
        username: emailPrefix || 'staff',
      };
    }
    return cleaned;
  });
}

export function purgeLegacyAuthStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.LEGACY_USER_ROLE);
    localStorage.removeItem(STORAGE_KEYS.LEGACY_ACTIVE_STUDENT);
  } catch {
    // Abaikan jika browser membatasi localStorage
  }
}

export function loadStoredSubjects(): Subject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SUBJECTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to load subjects from storage:', e);
  }
  return INITIAL_SUBJECTS;
}

export function saveStoredSubjects(subjects: Subject[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
  } catch (e) {
    console.error('Failed to save subjects to storage:', e);
  }
}

export function loadStoredStudents(): Student[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized = sanitizeStudentsForStorage(parsed);
        if (raw.includes('"password"')) {
          localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(sanitized));
        }
        return sanitized;
      }
    }
  } catch (e) {
    console.error('Failed to load students from storage:', e);
  }
  return INITIAL_STUDENTS;
}

export function saveStoredStudents(students: Student[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(sanitizeStudentsForStorage(students)));
  } catch (e) {
    console.error('Failed to save students to storage:', e);
  }
}

export function recordQuizCompletion(
  studentId: string,
  subjectId: string,
  tpId: string,
  subjectName: string,
  score: number,
  earnedXp: number
): { updatedStudents: Student[]; updatedActiveStudent: Student } {
  const students = loadStoredStudents();
  let updatedActiveStudent: Student | null = null;

  const updatedStudents = students.map((std) => {
    if (std.id !== studentId) return std;

    const existingGrade = std.grades[subjectId] || {
      subjectId,
      tpScores: {},
      formativeAverage: score,
      summativeScore: 85,
      finalScore: score,
      letterGrade: 'B',
      competenceDescription: '',
      needsRemedial: false,
    };

    const newTpScores = {
      ...existingGrade.tpScores,
      [tpId]: score,
    };

    const newGrade = calculateSubjectGrade(
      subjectId,
      subjectName,
      newTpScores,
      existingGrade.summativeScore || 85
    );

    const completedTps = Array.from(new Set([...std.completedTpIds, tpId]));
    const newXp = std.xp + earnedXp;
    const newLevel = Math.max(std.level, Math.floor(newXp / 200) + 1);

    const updated = {
      ...std,
      xp: newXp,
      level: newLevel,
      completedTpIds: completedTps,
      grades: {
        ...std.grades,
        [subjectId]: newGrade,
      },
    };

    updatedActiveStudent = updated;
    return updated;
  });

  saveStoredStudents(updatedStudents);
  return {
    updatedStudents,
    updatedActiveStudent: updatedActiveStudent || students[0],
  };
}

export function loadStoredTeachers(): TeacherAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TEACHERS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized = sanitizeTeachersForStorage(parsed);
        const serialized = JSON.stringify(sanitized);
        if (raw.includes('"password"') || serialized !== raw) {
          localStorage.setItem(STORAGE_KEYS.TEACHERS, serialized);
        }
        return sanitized;
      }
    }
  } catch (e) {
    console.error('Failed to load teachers from storage:', e);
  }
  return INITIAL_TEACHERS;
}

export function saveStoredTeachers(teachers: TeacherAccount[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.TEACHERS, JSON.stringify(sanitizeTeachersForStorage(teachers)));
  } catch (e) {
    console.error('Failed to save teachers to storage:', e);
  }
}

export function resetAllData(): { subjects: Subject[]; students: Student[]; teachers: TeacherAccount[] } {
  localStorage.removeItem(STORAGE_KEYS.SUBJECTS);
  localStorage.removeItem(STORAGE_KEYS.STUDENTS);
  localStorage.removeItem(STORAGE_KEYS.TEACHERS);
  localStorage.removeItem(STORAGE_KEYS.LIVE_SESSION);
  purgeLegacyAuthStorage();
  return {
    subjects: INITIAL_SUBJECTS,
    students: INITIAL_STUDENTS,
    teachers: INITIAL_TEACHERS,
  };
}
