import {
  AssessmentItem,
  GradeSetting,
  ScoreRecapRow,
  StudentRecord,
  StudentScoreSheet,
  SubjectRecord,
} from '../types/grading';

export const DEFAULT_GRADE_WEIGHTS = {
  ulanganWeight: 30,
  tugasWeight: 20,
  astsWeight: 25,
  asasWeight: 25,
  kktp: 75,
};

export interface ScoreValidationResult {
  valid: boolean;
  value: number | null;
  error?: string;
}

/**
 * Validates raw user score input strictly in range 0..100.
 * Empty strings, null, or undefined remain null (NEVER converted to 0).
 */
export function validateScoreInput(raw: string | number | null | undefined): ScoreValidationResult {
  if (raw === null || raw === undefined) {
    return { valid: true, value: null };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed === '') {
      return { valid: true, value: null };
    }
    const parsed = Number(trimmed.replace(',', '.'));
    if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
      return { valid: false, value: null, error: 'Nilai harus berupa angka valid (0–100).' };
    }
    if (parsed < 0 || parsed > 100) {
      return { valid: false, value: null, error: 'Rentang nilai wajib 0 sampai 100.' };
    }
    return { valid: true, value: Math.round(parsed * 100) / 100 };
  }

  if (typeof raw === 'number') {
    if (Number.isNaN(raw) || !Number.isFinite(raw)) {
      return { valid: false, value: null, error: 'Nilai harus berupa angka valid (0–100).' };
    }
    if (raw < 0 || raw > 100) {
      return { valid: false, value: null, error: 'Rentang nilai wajib 0 sampai 100.' };
    }
    return { valid: true, value: Math.round(raw * 100) / 100 };
  }

  return { valid: false, value: null, error: 'Format nilai tidak dikenali.' };
}

/**
 * Computes arithmetic average ONLY across filled scores for the active assessment columns.
 * Empty scores are ignored (not treated as 0).
 */
export function calculateAssessmentAverage(
  assessments: AssessmentItem[],
  scoresMap: Record<string, number | null> | undefined
): number | null {
  if (!assessments || assessments.length === 0 || !scoresMap) return null;

  const validValues: number[] = [];
  for (const item of assessments) {
    const val = scoresMap[item.id];
    if (typeof val === 'number' && !Number.isNaN(val) && val >= 0 && val <= 100) {
      validValues.push(val);
    }
  }

  if (validValues.length === 0) return null;
  const sum = validValues.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / validValues.length) * 100) / 100;
}

export function getPredicateFromScore(
  score: number | null,
  kktp: number = 75
): { predicate: 'A' | 'B' | 'C' | 'D' | '-'; label: string } {
  if (score === null || Number.isNaN(score)) {
    return { predicate: '-', label: 'Belum Ada Nilai' };
  }
  if (score >= 90) {
    return { predicate: 'A', label: 'Sangat Baik' };
  }
  if (score >= 80) {
    return { predicate: 'B', label: 'Baik' };
  }
  if (score >= kktp) {
    return { predicate: 'C', label: 'Cukup (Tuntas)' };
  }
  return { predicate: 'D', label: 'Perlu Bimbingan' };
}

/**
 * Calculates final grade for one student in one subject.
 *
 * Formula (default 30% Ulangan + 20% Tugas + 25% ASTS + 25% ASAS):
 * - Empty components are NEVER treated as 0.
 * - If only some weighted components have scores, finalScore is computed proportionally
 *   across the available weights (availableWeightedSum / availableWeightTotal),
 *   and `isComplete` is marked `false` with `missingComponents` listed so teachers see `BELUM LENGKAP`.
 * - When all components with weight > 0 are filled, `isComplete` is `true`.
 */
export function calculateStudentSubjectRecap(
  student: StudentRecord,
  subject: SubjectRecord,
  ulanganAssessments: AssessmentItem[],
  tugasAssessments: AssessmentItem[],
  scoreSheet: StudentScoreSheet | undefined,
  settings?: Pick<
    GradeSetting,
    'ulanganWeight' | 'tugasWeight' | 'astsWeight' | 'asasWeight' | 'kktp'
  > | null
): Omit<ScoreRecapRow, 'rank'> {
  const weights = {
    ulanganWeight: settings?.ulanganWeight ?? DEFAULT_GRADE_WEIGHTS.ulanganWeight,
    tugasWeight: settings?.tugasWeight ?? DEFAULT_GRADE_WEIGHTS.tugasWeight,
    astsWeight: settings?.astsWeight ?? DEFAULT_GRADE_WEIGHTS.astsWeight,
    asasWeight: settings?.asasWeight ?? DEFAULT_GRADE_WEIGHTS.asasWeight,
    kktp: subject.kktp ?? settings?.kktp ?? DEFAULT_GRADE_WEIGHTS.kktp,
  };

  const avgUlangan = calculateAssessmentAverage(
    ulanganAssessments,
    scoreSheet?.ulanganScores
  );
  const avgTugas = calculateAssessmentAverage(
    tugasAssessments,
    scoreSheet?.tugasScores
  );

  const asts =
    typeof scoreSheet?.asts === 'number' && !Number.isNaN(scoreSheet.asts)
      ? Math.round(scoreSheet.asts * 100) / 100
      : null;
  const asas =
    typeof scoreSheet?.asas === 'number' && !Number.isNaN(scoreSheet.asas)
      ? Math.round(scoreSheet.asas * 100) / 100
      : null;

  const components: Array<{
    label: string;
    value: number | null;
    weight: number;
  }> = [
    { label: 'Ulangan', value: avgUlangan, weight: weights.ulanganWeight },
    { label: 'Tugas', value: avgTugas, weight: weights.tugasWeight },
    { label: 'ASTS', value: asts, weight: weights.astsWeight },
    { label: 'ASAS', value: asas, weight: weights.asasWeight },
  ];

  const missingComponents: string[] = [];
  let weightedSum = 0;
  let availableWeight = 0;

  for (const comp of components) {
    if (comp.weight > 0) {
      if (comp.value === null) {
        missingComponents.push(comp.label);
      } else {
        weightedSum += comp.value * comp.weight;
        availableWeight += comp.weight;
      }
    }
  }

  const finalScore =
    availableWeight > 0
      ? Math.round((weightedSum / availableWeight) * 100) / 100
      : null;

  const isComplete = missingComponents.length === 0 && availableWeight > 0;
  const { predicate, label } = getPredicateFromScore(finalScore, weights.kktp);

  return {
    student,
    subject,
    avgUlangan,
    avgTugas,
    asts,
    asas,
    finalScore,
    predicate,
    predicateLabel: label,
    isComplete,
    missingComponents,
  };
}

/**
 * Computes competition ranks (1, 2, 2, 4) for rows based on highest finalScore.
 * Preserves any sort mode requested by UI ('rank_desc' | 'rank_asc' | 'name_asc').
 */
export function rankAndSortRecapRows(
  rows: Array<Omit<ScoreRecapRow, 'rank'>>,
  sortBy: 'highest' | 'lowest' | 'name' = 'highest'
): ScoreRecapRow[] {
  // First compute competition ranks from highest finalScore
  const scoredSorted = [...rows]
    .filter((r) => r.finalScore !== null)
    .sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0));

  const rankByStudentKey = new Map<string, number>();
  let prevScore: number | null = null;
  let currentRank = 0;

  scoredSorted.forEach((row, idx) => {
    const score = row.finalScore!;
    if (prevScore === null || score < prevScore) {
      currentRank = idx + 1;
      prevScore = score;
    }
    rankByStudentKey.set(`${row.student.id}__${row.subject.id}`, currentRank);
  });

  const rankedRows: ScoreRecapRow[] = rows.map((row) => ({
    ...row,
    rank: rankByStudentKey.get(`${row.student.id}__${row.subject.id}`) ?? null,
  }));

  if (sortBy === 'highest') {
    rankedRows.sort((a, b) => {
      if (a.finalScore === null && b.finalScore === null) {
        return a.student.name.localeCompare(b.student.name, 'id');
      }
      if (a.finalScore === null) return 1;
      if (b.finalScore === null) return -1;
      if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
      return a.student.name.localeCompare(b.student.name, 'id');
    });
  } else if (sortBy === 'lowest') {
    rankedRows.sort((a, b) => {
      if (a.finalScore === null && b.finalScore === null) {
        return a.student.name.localeCompare(b.student.name, 'id');
      }
      if (a.finalScore === null) return 1;
      if (b.finalScore === null) return -1;
      if (a.finalScore !== b.finalScore) return a.finalScore - b.finalScore;
      return a.student.name.localeCompare(b.student.name, 'id');
    });
  } else {
    rankedRows.sort((a, b) => a.student.name.localeCompare(b.student.name, 'id'));
  }

  return rankedRows;
}

export function formatScoreDisplay(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.00$/, '');
}
