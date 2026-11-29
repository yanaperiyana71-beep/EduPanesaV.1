/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StudentSubjectGrade } from '../types';

/**
 * Calculates letter grade from numeric score (0 - 100)
 */
export function getLetterGrade(score: number): 'A' | 'B' | 'C' | 'D' {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  return 'D';
}

/**
 * Generates official Kurikulum Merdeka competence achievement narrative based on TP scores and subject
 */
export function generateCompetenceDescription(
  subjectName: string,
  finalScore: number,
  bestTpCode?: string,
  weakTpCode?: string
): string {
  if (finalScore >= 90) {
    return `Menunjukkan penguasaan yang sangat optimal dalam memahami materi ${subjectName}${
      bestTpCode ? `, khususnya pada capaian ${bestTpCode}` : ''
    }. Mampu menganalisis, bernalar kritis, dan menyelesaikan asesmen dengan hasil sangat memuaskan.`;
  }
  if (finalScore >= 80) {
    return `Menunjukkan penguasaan yang baik dalam capaian pembelajaran ${subjectName}. Mampu menyelesaikan penugasan dan kuis formatif secara mandiri serta konsisten.`;
  }
  if (finalScore >= 70) {
    return `Cukup menguasai kompetensi dasar pada mata pelajaran ${subjectName}${
      weakTpCode ? `, namun masih memerlukan penguatan pada materi ${weakTpCode}` : ''
    }. Disarankan mempelajari kembali modul ajar dan rangkuman.`;
  }
  return `Perlu bimbingan dan pendampingan remedial secara intensif dalam menguasai capaian pembelajaran ${subjectName}${
    weakTpCode ? ` khususnya materi ${weakTpCode}` : ''
  } agar mencapai kriteria ketuntasan tujuan pembelajaran (KKTP).`;
}

/**
 * Recalculates subject grade given TP scores and summative assessment
 */
export function calculateSubjectGrade(
  subjectId: string,
  subjectName: string,
  tpScores: Record<string, number>,
  summativeScore: number = 80
): StudentSubjectGrade {
  const scores = Object.values(tpScores);
  const formativeAverage = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : summativeScore;
  
  // Weight: 60% Formatif (TP rata-rata), 40% Sumatif
  const finalScore = Math.round(formativeAverage * 0.6 + summativeScore * 0.4);
  const letterGrade = getLetterGrade(finalScore);
  const needsRemedial = finalScore < 70;

  // Find best and weakest TP
  let bestTp: string | undefined;
  let weakTp: string | undefined;
  let maxScore = -1;
  let minScore = 101;

  Object.entries(tpScores).forEach(([tpId, score]) => {
    if (score > maxScore) {
      maxScore = score;
      bestTp = tpId;
    }
    if (score < minScore) {
      minScore = score;
      weakTp = tpId;
    }
  });

  const competenceDescription = generateCompetenceDescription(subjectName, finalScore, bestTp, weakTp);

  return {
    subjectId,
    tpScores,
    formativeAverage,
    summativeScore,
    finalScore,
    letterGrade,
    competenceDescription,
    needsRemedial,
  };
}
