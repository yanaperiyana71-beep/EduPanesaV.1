/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Student, Badge } from '../types';
import { INITIAL_BADGES } from '../data/mockData';
import { DynamicIcon } from './DynamicIcon';
import { Trophy, Flame, Sparkles, Award, Star, CheckCircle } from 'lucide-react';

interface LeaderboardViewProps {
  students: Student[];
  currentStudent: Student;
  onOpenLiveQuiz: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  students,
  currentStudent,
  onOpenLiveQuiz,
}) => {
  const sortedStudents = [...students].sort((a, b) => b.xp - a.xp);

  return (
    <div className="space-y-8">
      {/* Hero Leaderboard */}
      <div className="embossed-surface rounded-2xl p-6 sm:p-8 text-white relative overflow-hidden">
        <div className="relative z-10 max-w-xl">
          <div className="text-xs font-semibold text-amber-300 flex items-center gap-2 mb-2">
            <Trophy className="w-4 h-4 text-amber-300" />
            <span>Papan Peringkat Belajar · Kelas VII-A</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">
            Papan Prestasi &amp; Gamifikasi Siswa
          </h2>
          <p className="text-xs sm:text-sm text-sky-100/90 leading-relaxed mb-5">
            Kumpulkan XP dengan membaca materi TP, menonton video, mempraktikkan flashcard, dan menyelesaikan kuis formatif maupun kuis real-time!
          </p>
          <button
            onClick={onOpenLiveQuiz}
            className="embossed-btn px-4 py-2.5 text-white rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Tanding Kuis Real-Time Sekarang</span>
          </button>
        </div>

        <div className="absolute right-6 top-1/2 -translate-y-1/2 hidden lg:flex items-center gap-4">
          <div className="embossed-well text-center px-5 py-4 rounded-2xl">
            <div className="text-2xl">🥇</div>
            <div className="text-xs font-bold text-white mt-1">{sortedStudents[0]?.name}</div>
            <div className="text-[11px] text-amber-300 font-mono font-bold tabular-nums mt-0.5">
              {sortedStudents[0]?.xp} XP
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Leaderboard Table */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">
              Peringkat Teratas Kelas
            </h3>
            <span className="text-xs text-sky-200/80">
              Diperbarui otomatis saat kuis selesai
            </span>
          </div>

          <div className="embossed-surface rounded-2xl overflow-hidden">
            <div className="divide-y divide-sky-200/15">
              {sortedStudents.map((std, idx) => {
                const isMe = std.id === currentStudent.id;
                return (
                  <div
                    key={std.id}
                    className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                      isMe ? 'bg-sky-400/20' : 'hover:bg-sky-400/10'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 text-center font-bold font-mono text-sm text-sky-100 tabular-nums shrink-0">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                      </div>

                      <img
                        src={std.avatar}
                        alt={std.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border border-sky-200/40 shrink-0"
                      />

                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                          <span className="truncate">{std.name}</span>
                          {isMe && (
                            <span className="embossed-raised text-[10px] font-bold text-white px-2 py-0.5 rounded-md whitespace-nowrap">
                              Kamu
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-sky-200/85 flex flex-wrap items-center gap-2 mt-0.5 tabular-nums">
                          <span>Level {std.level}</span>
                          <span aria-hidden="true">·</span>
                          <span className="flex items-center gap-0.5 text-amber-300 font-medium">
                            <Flame className="w-3 h-3 fill-amber-400 text-amber-300" /> {std.streakDays} Hari Streak
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{std.completedTpIds.length} TP Tuntas</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono font-black text-amber-300 text-sm sm:text-base tabular-nums">
                        {std.xp} XP
                      </div>
                      <div className="text-[10px] text-sky-200/75 tabular-nums">
                        {std.badges.length} Lencana
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Col: Badges & Achievements */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white tabular-nums">
              Koleksi Lencana ({currentStudent.badges.length}/{INITIAL_BADGES.length})
            </h3>
          </div>

          <div className="space-y-3">
            {INITIAL_BADGES.map((badge) => {
              const isUnlocked = currentStudent.badges.includes(badge.id);

              return (
                <div
                  key={badge.id}
                  className={`p-3.5 rounded-2xl transition-all flex items-start gap-3 ${
                    isUnlocked
                      ? 'embossed-card border-amber-300/40'
                      : 'embossed-well opacity-75'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isUnlocked
                        ? 'embossed-raised text-amber-300'
                        : 'embossed-well text-sky-200/50'
                    }`}
                  >
                    <DynamicIcon name={badge.icon} className="w-5 h-5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-white truncate">
                        {badge.title}
                      </h4>
                      {isUnlocked && (
                        <span className="text-[10px] font-bold text-emerald-300 flex items-center gap-0.5 shrink-0 whitespace-nowrap">
                          <CheckCircle className="w-3 h-3" /> Terbuka
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-sky-200/80 mt-0.5 leading-snug">
                      {badge.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
