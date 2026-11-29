/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Subject, LearningObjective, LiveParticipant } from '../types';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import {
  X,
  Clock,
  Sparkles,
  Trophy,
  Flame,
  CheckCircle2,
  XCircle,
  Users,
  Play,
} from 'lucide-react';

interface LiveQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  currentRole: 'guru' | 'siswa';
  onAwardStudentXp: (earnedXp: number) => void;
}

export const LiveQuizModal: React.FC<LiveQuizModalProps> = ({
  isOpen,
  onClose,
  subjects,
  currentRole,
  onAwardStudentXp,
}) => {
  const [roomPin, setRoomPin] = useState('742-819');
  const [inputPin, setInputPin] = useState('');
  const [sessionPhase, setSessionPhase] = useState<'lobby' | 'countdown' | 'in_question' | 'round_review' | 'podium'>('lobby');
  const [selectedSubject, setSelectedSubject] = useState<Subject>(subjects[0]);
  const [selectedTp, setSelectedTp] = useState<LearningObjective>(subjects[0].tpList[0]);

  // Game state
  const [questionIndex, setQuestionIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [myAnswerIndex, setMyAnswerIndex] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [myScore, setMyScore] = useState(0);

  // Simulated live classmates
  const [participants, setParticipants] = useState<LiveParticipant[]>([
    {
      id: 'p-me',
      name: currentRole === 'guru' ? 'Guru Moderator' : 'Kamu (Siswa)',
      score: 0,
      streak: 0,
      isCurrentUser: true,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      answered: false,
    },
    {
      id: 'p-1',
      name: 'Ahmad Fauzi',
      score: 0,
      streak: 0,
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=150&q=80',
      answered: false,
    },
    {
      id: 'p-2',
      name: 'Siti Rahmawati',
      score: 0,
      streak: 0,
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
      answered: false,
    },
    {
      id: 'p-3',
      name: 'Budi Santoso',
      score: 0,
      streak: 0,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
      answered: false,
    },
    {
      id: 'p-4',
      name: 'Dewi Lestari',
      score: 0,
      streak: 0,
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
      answered: false,
    },
  ]);

  const currentQuestions = selectedTp.quizQuestions;
  const activeQuestion = currentQuestions[questionIndex] || currentQuestions[0];

  // Timer loop when in question
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (sessionPhase === 'in_question' && timeLeft > 0) {
      timer = setTimeout(() => {
        setTimeLeft((prev) => {
          if (prev <= 5 && prev > 1) {
            sound.playTick();
          }
          return prev - 1;
        });
      }, 1000);
    } else if (sessionPhase === 'in_question' && timeLeft === 0) {
      // Time is up -> round review
      resolveRound();
    }
    return () => clearTimeout(timer);
  }, [sessionPhase, timeLeft]);

  const startCountdown = () => {
    setSessionPhase('countdown');
    sound.playTick();
    setTimeout(() => {
      setSessionPhase('in_question');
      setTimeLeft(15);
      setQuestionIndex(0);
      setMyAnswerIndex(null);
    }, 2000);
  };

  const handleSelectOption = (idx: number) => {
    if (myAnswerIndex !== null || sessionPhase !== 'in_question') return;
    setMyAnswerIndex(idx);

    const isCorrect = idx === activeQuestion.correctAnswerIndex;
    if (isCorrect) {
      sound.playCorrect();
      const speedBonus = timeLeft * 10;
      const streakBonus = (streak + 1) * 20;
      const points = 100 + speedBonus + streakBonus;
      setMyScore((prev) => prev + points);
      setStreak((prev) => prev + 1);
    } else {
      sound.playWrong();
      setStreak(0);
    }
  };

  const resolveRound = () => {
    setSessionPhase('round_review');

    // Simulate bot answers
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.isCurrentUser) {
          return {
            ...p,
            score: myScore,
            streak,
            lastAnswerCorrect: myAnswerIndex === activeQuestion.correctAnswerIndex,
          };
        }
        const isBotCorrect = Math.random() > 0.35;
        const botPoints = isBotCorrect ? Math.floor(80 + Math.random() * 50) : 0;
        return {
          ...p,
          score: p.score + botPoints,
          lastAnswerCorrect: isBotCorrect,
          streak: isBotCorrect ? p.streak + 1 : 0,
        };
      })
    );
  };

  const nextQuestion = () => {
    if (questionIndex < currentQuestions.length - 1) {
      setQuestionIndex((prev) => prev + 1);
      setMyAnswerIndex(null);
      setTimeLeft(15);
      setSessionPhase('in_question');
    } else {
      // Podium Finish!
      setSessionPhase('podium');
      sound.playFanfare();
      confetti({
        particleCount: 120,
        spread: 90,
        origin: { y: 0.5 },
      });
      onAwardStudentXp(Math.max(100, Math.floor(myScore / 5)));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="embossed-surface rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col">
        {/* Top Header */}
        <div className="embossed-topbar px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="embossed-raised w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-semibold text-sky-200 block uppercase tracking-wider">
                Arena Kuis Real-Time
              </span>
              <span className="text-sm font-bold text-white truncate block">
                {selectedSubject.name} ({selectedTp.code})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="embossed-well text-xs px-3 py-1.5 rounded-xl font-mono tracking-widest text-amber-300 font-bold tabular-nums">
              PIN: {roomPin}
            </div>
            <button
              onClick={onClose}
              className="embossed-well text-sky-200 hover:text-white p-1.5 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Phase 1: Lobby */}
        {sessionPhase === 'lobby' && (
          <div className="p-6 space-y-6 overflow-y-auto">
            <div className="text-center max-w-md mx-auto space-y-2">
              <h3 className="text-xl font-bold text-white">
                Ruang Sesi Kuis Interaktif
              </h3>
              <p className="text-xs text-sky-100/85">
                Pilih mata pelajaran &amp; materi TP, lalu tantang teman sekelas dalam kuis real-time dengan timer cepat!
              </p>
            </div>

            {/* Subject and TP Selector for Room */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-sky-100 mb-1.5">
                  Pilih Mata Pelajaran (11 Mapel):
                </label>
                <select
                  value={selectedSubject.id}
                  onChange={(e) => {
                    const sub = subjects.find((s) => s.id === e.target.value) || subjects[0];
                    setSelectedSubject(sub);
                    setSelectedTp(sub.tpList[0]);
                  }}
                  className="embossed-well w-full text-xs text-white p-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id} className="bg-slate-900 text-white">
                      {sub.name} ({sub.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-sky-100 mb-1.5">
                  Pilih Tujuan Pembelajaran (TP):
                </label>
                <select
                  value={selectedTp.id}
                  onChange={(e) => {
                    const tp = selectedSubject.tpList.find((t) => t.id === e.target.value) || selectedSubject.tpList[0];
                    setSelectedTp(tp);
                  }}
                  className="embossed-well w-full text-xs text-white p-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300/60"
                >
                  {selectedSubject.tpList.map((t) => (
                    <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                      {t.code} - {t.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Waiting Players List */}
            <div className="embossed-well rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-sky-200 mb-3">
                <span className="font-semibold flex items-center gap-1.5 text-white tabular-nums">
                  <Users className="w-4 h-4 text-sky-300" />
                  Peserta Siap di Ruang ({participants.length} Siswa)
                </span>
                <span className="text-[11px] text-emerald-300 font-semibold">Terhubung</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {participants.map((p) => (
                  <div
                    key={p.id}
                    className="embossed-card flex items-center gap-2 p-2.5 rounded-xl text-xs"
                  >
                    <img
                      src={p.avatar}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-sky-200/40 shrink-0"
                    />
                    <span className="font-medium text-white truncate">
                      {p.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Start Button */}
            <div className="flex justify-center pt-2">
              <button
                onClick={startCountdown}
                className="embossed-btn px-8 py-3 text-white font-bold rounded-xl text-sm flex items-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Mulai Sesi Kuis Real-Time</span>
              </button>
            </div>
          </div>
        )}

        {/* Phase 2: Countdown */}
        {sessionPhase === 'countdown' && (
          <div className="p-16 text-center space-y-4">
            <div className="text-xs uppercase font-bold text-amber-300 tracking-wider">
              Bersiaplah!
            </div>
            <div className="text-6xl font-black text-white animate-bounce tabular-nums">
              3.. 2.. 1..
            </div>
            <p className="text-xs text-sky-100/85">
              Jawab dengan cepat dan tepat untuk mendapatkan skor tertinggi!
            </p>
          </div>
        )}

        {/* Phase 3: In Question */}
        {sessionPhase === 'in_question' && activeQuestion && (
          <div className="p-6 space-y-6 overflow-y-auto">
            {/* Live Status Bar */}
            <div className="flex items-center justify-between text-xs pb-3 border-b border-sky-200/20">
              <div className="flex items-center gap-2 font-bold text-white tabular-nums">
                <span>Soal #{questionIndex + 1}</span>
                <span className="text-sky-300/60">/</span>
                <span className="text-sky-200">{currentQuestions.length}</span>
              </div>

              {/* Countdown Clock */}
              <div className="embossed-well flex items-center gap-1.5 px-3 py-1 text-amber-300 rounded-xl font-mono font-bold text-xs tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>{timeLeft} detik</span>
              </div>

              {/* Current Player Score & Streak */}
              <div className="flex items-center gap-3 font-semibold tabular-nums">
                <span className="flex items-center gap-1 text-amber-300">
                  <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-300" />
                  <span>Streak {streak}x</span>
                </span>
                <span className="text-white font-bold">{myScore} Pts</span>
              </div>
            </div>

            {/* Question Text */}
            <div className="min-h-[60px] flex items-center">
              <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
                {activeQuestion.question}
              </h3>
            </div>

            {/* Answer Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeQuestion.options.map((opt, optIdx) => {
                const isSelected = myAnswerIndex === optIdx;
                return (
                  <button
                    key={optIdx}
                    disabled={myAnswerIndex !== null}
                    onClick={() => handleSelectOption(optIdx)}
                    className={`p-4 rounded-2xl text-left text-xs sm:text-sm font-medium transition-all flex items-center gap-3 ${
                      isSelected
                        ? 'embossed-raised text-white ring-2 ring-sky-200/60'
                        : myAnswerIndex !== null
                        ? 'embossed-well text-sky-200/50'
                        : 'embossed-card text-white'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                        isSelected
                          ? 'bg-white text-blue-900'
                          : 'embossed-well text-sky-100'
                      }`}
                    >
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span className="truncate">{opt}</span>
                  </button>
                );
              })}
            </div>

            {myAnswerIndex !== null && (
              <div className="text-center py-2 text-xs font-semibold text-amber-300">
                Jawaban kamu telah dikirim! Menunggu waktu habis atau semua pemain menjawab...
              </div>
            )}
          </div>
        )}

        {/* Phase 4: Round Review */}
        {sessionPhase === 'round_review' && (
          <div className="p-6 space-y-5 overflow-y-auto">
            <div className="text-center">
              <div className="text-xs uppercase font-bold text-sky-200/80 mb-1 tabular-nums">
                Hasil Putaran #{questionIndex + 1}
              </div>
              <div className="text-base font-bold text-white">
                Kunci Jawaban:{' '}
                <span className="text-emerald-300 font-extrabold">
                  {activeQuestion.options[activeQuestion.correctAnswerIndex]}
                </span>
              </div>
            </div>

            {/* Live Scoreboard ranking after this question */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-sky-200 uppercase tracking-wider">
                Peringkat Real-Time Kelas:
              </div>
              <div className="space-y-2">
                {[...participants]
                  .sort((a, b) => b.score - a.score)
                  .map((p, idx) => (
                    <div
                      key={p.id}
                      className={`p-3 rounded-xl flex items-center justify-between text-xs ${
                        p.isCurrentUser
                          ? 'embossed-raised font-semibold text-white'
                          : 'embossed-card text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-5 font-bold text-sky-200 text-center tabular-nums">
                          #{idx + 1}
                        </span>
                        <img
                          src={p.avatar}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover border border-sky-200/40"
                        />
                        <span className="text-white">{p.name}</span>
                      </div>

                      <div className="flex items-center gap-3 tabular-nums">
                        {p.lastAnswerCorrect ? (
                          <span className="text-emerald-300 flex items-center gap-1 text-[11px] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Benar
                          </span>
                        ) : (
                          <span className="text-rose-300 flex items-center gap-1 text-[11px] font-medium">
                            <XCircle className="w-3.5 h-3.5" /> Salah
                          </span>
                        )}
                        <span className="font-mono font-bold text-amber-300">
                          {p.score} pts
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={nextQuestion}
                className="embossed-btn px-6 py-2.5 text-white rounded-xl text-xs font-bold whitespace-nowrap"
              >
                {questionIndex < currentQuestions.length - 1 ? 'Lanjut ke Soal Berikutnya →' : 'Lihat Podium Pemenang 🏆'}
              </button>
            </div>
          </div>
        )}

        {/* Phase 5: Podium Celebration */}
        {sessionPhase === 'podium' && (
          <div className="p-8 text-center space-y-6 overflow-y-auto">
            <div className="embossed-raised w-16 h-16 rounded-2xl text-amber-300 flex items-center justify-center mx-auto">
              <Trophy className="w-9 h-9" />
            </div>

            <div>
              <h3 className="text-2xl font-black text-white mb-1">
                Kuis Selesai!
              </h3>
              <p className="text-xs text-sky-100/85 tabular-nums">
                Poin kuis berhasil dicatat dan kamu mendapatkan bonus +{Math.max(100, Math.floor(myScore / 5))} XP!
              </p>
            </div>

            {/* Podium list */}
            <div className="max-w-md mx-auto space-y-2.5">
              {[...participants]
                .sort((a, b) => b.score - a.score)
                .slice(0, 3)
                .map((p, idx) => (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl flex items-center justify-between text-xs ${
                      idx === 0
                        ? 'embossed-raised border-amber-300/50 font-bold text-white'
                        : 'embossed-card text-white font-semibold'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-base">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}
                      </span>
                      <img
                        src={p.avatar}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover border border-sky-200/40"
                      />
                      <span>{p.name}</span>
                    </div>
                    <span className="font-mono text-sm text-amber-300 tabular-nums">{p.score} pts</span>
                  </div>
                ))}
            </div>

            <div className="pt-2">
              <button
                onClick={onClose}
                className="embossed-btn px-6 py-2.5 text-white rounded-xl text-xs font-bold whitespace-nowrap"
              >
                Kembali ke Beranda Materi
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
