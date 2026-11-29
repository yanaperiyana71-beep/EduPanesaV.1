/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface TPImage {
  id: string;
  url: string;
  title: string;
  caption: string;
}

export type DriveFileType = 'pdf' | 'slide' | 'doc' | 'sheet' | 'video' | 'folder';

export interface DriveResource {
  id: string;
  title: string;
  driveUrl: string;
  fileType: DriveFileType;
  description?: string;
  sizeInfo?: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  hint?: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
  points: number;
}

export interface LearningObjective {
  id: string;
  subjectId: string;
  code: string; // e.g. "TP 1.1"
  title: string;
  cpSummary: string; // Capaian Pembelajaran Kurikulum Merdeka
  description: string;
  semester: 1 | 2;
  videoUrl?: string;
  videoTitle?: string;
  images: TPImage[];
  driveResources: DriveResource[];
  flashcards: Flashcard[];
  quizQuestions: QuizQuestion[];
  keyPoints: string[];
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  category: 'Umum' | 'Sains & Teknologi' | 'Sosial & Humaniora' | 'Keterampilan';
  icon: string;
  themeColor: string;
  description: string;
  gradeLevel: string;
  teacherName: string;
  teacherEmail: string;
  tpList: LearningObjective[];
}

export interface StudentSubjectGrade {
  subjectId: string;
  tpScores: Record<string, number>; // tpId -> score (0 - 100)
  formativeAverage: number;
  summativeScore: number;
  finalScore: number;
  letterGrade: 'A' | 'B' | 'C' | 'D';
  competenceDescription: string;
  needsRemedial: boolean;
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt?: string;
}

export interface Student {
  id: string;
  nisn: string;
  name: string;
  gender: 'L' | 'P';
  classGroup: string;
  schoolName: string;
  avatar: string;
  xp: number;
  level: number;
  streakDays: number;
  badges: string[];
  completedTpIds: string[];
  grades: Record<string, StudentSubjectGrade>;
  username?: string;
  email?: string;
}

export interface TeacherAccount {
  id: string;
  nip: string;
  name: string;
  email: string;
  subjectCode: string;
  subjectName: string;
  role: 'Guru Mata Pelajaran' | 'Wali Kelas' | 'Kepala Sekolah' | 'Admin' | 'Administrator';
  schoolName: string;
  avatar: string;
  phone?: string;
  status: 'Aktif' | 'Cuti';
  username?: string;
}

export interface LiveParticipant {
  id: string;
  name: string;
  score: number;
  streak: number;
  isCurrentUser?: boolean;
  avatar: string;
  answered: boolean;
  selectedOptionIndex?: number;
  lastAnswerCorrect?: boolean;
}

export interface LiveQuizSession {
  roomPin: string;
  quizTitle: string;
  subjectId: string;
  subjectName: string;
  tpCode: string;
  status: 'waiting' | 'in_progress' | 'question_review' | 'finished';
  currentQuestionIndex: number;
  timePerQuestion: number;
  questions: QuizQuestion[];
  participants: LiveParticipant[];
}
