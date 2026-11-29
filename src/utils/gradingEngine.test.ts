import assert from 'node:assert/strict';
import {
  calculateAssessmentAverage,
  calculateStudentSubjectRecap,
  rankAndSortRecapRows,
  validateScoreInput,
} from './gradingEngine';
import {
  AssessmentItem,
  StudentRecord,
  StudentScoreSheet,
  SubjectRecord,
} from '../types/grading';

const sampleStudentA: StudentRecord = {
  id: 'st-1',
  schoolId: 'smpn-1',
  schoolOwnerUid: 'owner-1',
  nisn: '0091122331',
  name: 'Budi Santoso',
  gender: 'L',
  classId: 'cls-7a',
  status: 'Aktif',
};

const sampleStudentB: StudentRecord = {
  id: 'st-2',
  schoolId: 'smpn-1',
  schoolOwnerUid: 'owner-1',
  nisn: '0091122332',
  name: 'Ani Wijaya',
  gender: 'P',
  classId: 'cls-7a',
  status: 'Aktif',
};

const sampleSubject: SubjectRecord = {
  id: 'sbj-mat',
  schoolId: 'smpn-1',
  schoolOwnerUid: 'owner-1',
  code: 'MAT',
  name: 'Matematika',
  kktp: 75,
};

const ulanganItems: AssessmentItem[] = [
  {
    id: 'ul-1',
    schoolId: 'smpn-1',
    schoolOwnerUid: 'owner-1',
    academicYearId: 'ay-1',
    semesterId: 'sem-1',
    classId: 'cls-7a',
    subjectId: 'sbj-mat',
    type: 'ulangan',
    title: 'UH Bab 1',
    order: 1,
    createdByUid: 'owner-1',
  },
  {
    id: 'ul-2',
    schoolId: 'smpn-1',
    schoolOwnerUid: 'owner-1',
    academicYearId: 'ay-1',
    semesterId: 'sem-1',
    classId: 'cls-7a',
    subjectId: 'sbj-mat',
    type: 'ulangan',
    title: 'UH Bab 2',
    order: 2,
    createdByUid: 'owner-1',
  },
  {
    id: 'ul-3',
    schoolId: 'smpn-1',
    schoolOwnerUid: 'owner-1',
    academicYearId: 'ay-1',
    semesterId: 'sem-1',
    classId: 'cls-7a',
    subjectId: 'sbj-mat',
    type: 'ulangan',
    title: 'UH Bab 3',
    order: 3,
    createdByUid: 'owner-1',
  },
];

const tugasItems: AssessmentItem[] = [
  {
    id: 'tg-1',
    schoolId: 'smpn-1',
    schoolOwnerUid: 'owner-1',
    academicYearId: 'ay-1',
    semesterId: 'sem-1',
    classId: 'cls-7a',
    subjectId: 'sbj-mat',
    type: 'tugas',
    title: 'Tugas 1',
    order: 1,
    createdByUid: 'owner-1',
  },
  {
    id: 'tg-2',
    schoolId: 'smpn-1',
    schoolOwnerUid: 'owner-1',
    academicYearId: 'ay-1',
    semesterId: 'sem-1',
    classId: 'cls-7a',
    subjectId: 'sbj-mat',
    type: 'tugas',
    title: 'Tugas 2',
    order: 2,
    createdByUid: 'owner-1',
  },
];

// 1. Score input validation (0..100, blank stays null)
assert.deepEqual(validateScoreInput(''), { valid: true, value: null });
assert.deepEqual(validateScoreInput(null), { valid: true, value: null });
assert.deepEqual(validateScoreInput(0), { valid: true, value: 0 });
assert.deepEqual(validateScoreInput('100'), { valid: true, value: 100 });
assert.deepEqual(validateScoreInput('87.5'), { valid: true, value: 87.5 });
assert.equal(validateScoreInput(-1).valid, false);
assert.equal(validateScoreInput(100.5).valid, false);
assert.equal(validateScoreInput('abc').valid, false);

// 2. Empty score is NOT treated as 0 in assessment average
const avgSkipEmpty = calculateAssessmentAverage(ulanganItems, {
  'ul-1': 80,
  'ul-2': null, // Empty! Must NOT become 0
  'ul-3': 90,
});
assert.equal(avgSkipEmpty, 85);

// Explicit 0 IS treated as 0
const avgExplicitZero = calculateAssessmentAverage(ulanganItems, {
  'ul-1': 80,
  'ul-2': 0,
  'ul-3': 100,
});
assert.equal(avgExplicitZero, 60);

// 3. Full component weighted calculation (30% + 20% + 25% + 25%)
const fullScoreSheet: StudentScoreSheet = {
  id: 'sc-1',
  schoolId: 'smpn-1',
  schoolOwnerUid: 'owner-1',
  academicYearId: 'ay-1',
  semesterId: 'sem-1',
  classId: 'cls-7a',
  subjectId: 'sbj-mat',
  studentId: 'st-1',
  ulanganScores: { 'ul-1': 80, 'ul-2': 90 }, // avg 85 -> * 0.3 = 25.5
  tugasScores: { 'tg-1': 90, 'tg-2': 90 }, // avg 90 -> * 0.2 = 18.0
  asts: 80, // * 0.25 = 20.0
  asas: 92, // * 0.25 = 23.0
  updatedByUid: 'owner-1',
};

const fullRecap = calculateStudentSubjectRecap(
  sampleStudentA,
  sampleSubject,
  ulanganItems,
  tugasItems,
  fullScoreSheet
);
assert.equal(fullRecap.avgUlangan, 85);
assert.equal(fullRecap.avgTugas, 90);
assert.equal(fullRecap.finalScore, 86.5);
assert.equal(fullRecap.predicate, 'B');
assert.equal(fullRecap.isComplete, true);
assert.deepEqual(fullRecap.missingComponents, []);

// 4. Partial component calculation (empty ASTS & ASAS must NOT be treated as 0; must mark BELUM LENGKAP)
const partialScoreSheet: StudentScoreSheet = {
  ...fullScoreSheet,
  id: 'sc-2',
  studentId: 'st-2',
  ulanganScores: { 'ul-1': 80 }, // avg 80 (weight 30)
  tugasScores: { 'tg-1': 90 }, // avg 90 (weight 20)
  asts: null,
  asas: null,
};

const partialRecap = calculateStudentSubjectRecap(
  sampleStudentB,
  sampleSubject,
  ulanganItems,
  tugasItems,
  partialScoreSheet
);
// Proportional average over filled weights: (80*30 + 90*20) / (30+20) = 4200 / 50 = 84
assert.equal(partialRecap.finalScore, 84);
assert.equal(partialRecap.isComplete, false);
assert.deepEqual(partialRecap.missingComponents, ['ASTS', 'ASAS']);

// 5. Custom weights (40/20/20/20)
const customWeightRecap = calculateStudentSubjectRecap(
  sampleStudentA,
  sampleSubject,
  ulanganItems,
  tugasItems,
  fullScoreSheet,
  { ulanganWeight: 40, tugasWeight: 20, astsWeight: 20, asasWeight: 20, kktp: 75 }
);
// 85*0.4 (34) + 90*0.2 (18) + 80*0.2 (16) + 92*0.2 (18.4) = 86.4
assert.equal(customWeightRecap.finalScore, 86.4);

// 6. Ranking & Sorting
const ranked = rankAndSortRecapRows([partialRecap, fullRecap], 'highest');
assert.equal(ranked[0].student.id, 'st-1');
assert.equal(ranked[0].rank, 1);
assert.equal(ranked[1].student.id, 'st-2');
assert.equal(ranked[1].rank, 2);

console.log('ALL GRADING ENGINE CALCULATION & VALIDATION TESTS PASSED.');
