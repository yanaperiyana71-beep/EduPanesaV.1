/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Subject, LearningObjective, Student } from '../types';
import {
  parseGoogleDriveUrl,
  parseYouTubeUrl,
  getDriveTypeInfo,
  sanitizeExternalUrl,
  sanitizeImageUrl,
} from '../utils/googleDrive';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Video,
  Image as ImageIcon,
  HardDrive,
  BookOpen,
  Award,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RotateCw,
  Copy,
  Check,
  Maximize2,
  Sparkles,
} from 'lucide-react';

interface TPDetailViewProps {
  subject: Subject;
  tp: LearningObjective;
  student: Student;
  currentRole: 'guru' | 'siswa';
  onBack: () => void;
  onRecordQuizScore: (score: number, earnedXp: number) => void;
  onEditTPRequest?: (tp: LearningObjective) => void;
  onSelectOtherTP: (tpId: string) => void;
}

export const TPDetailView: React.FC<TPDetailViewProps> = ({
  subject,
  tp,
  student,
  currentRole,
  onBack,
  onRecordQuizScore,
  onEditTPRequest,
  onSelectOtherTP,
}) => {
  const [activeTab, setActiveTab] = useState<'video' | 'images' | 'drive' | 'summary' | 'quiz'>('video');
  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedDriveResource, setSelectedDriveResource] = useState(tp.driveResources[0] || null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Flashcard state
  const [currentFlashcardIndex, setCurrentFlashcardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Quiz state
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);

  // YouTube / Video URL
  const parsedVideoEmbed = tp.videoUrl ? parseYouTubeUrl(tp.videoUrl) : '';
  const safeVideoHref = tp.videoUrl ? sanitizeExternalUrl(tp.videoUrl) : '';

  // Google Drive parsed info
  const parsedDriveResource = selectedDriveResource
    ? parseGoogleDriveUrl(selectedDriveResource.driveUrl)
    : null;
  const safeDriveHref = selectedDriveResource
    ? parsedDriveResource?.directUrl || sanitizeExternalUrl(selectedDriveResource.driveUrl)
    : '';

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleAnswerSelect = (optionIndex: number) => {
    if (quizSubmitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentQuizIndex]: optionIndex,
    }));
  };

  const handleSubmitQuiz = () => {
    if (quizSubmitted) return;

    let correctCount = 0;
    tp.quizQuestions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctAnswerIndex) {
        correctCount += 1;
      }
    });

    const totalQuestions = tp.quizQuestions.length;
    const finalScore = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const earnedXp = Math.max(50, finalScore * 2);

    setQuizScore(finalScore);
    setQuizSubmitted(true);

    if (finalScore >= 70) {
      sound.playFanfare();
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    } else {
      sound.playWrong();
    }

    onRecordQuizScore(finalScore, earnedXp);
  };

  const handleRestartQuiz = () => {
    setQuizSubmitted(false);
    setQuizScore(null);
    setSelectedAnswers({});
    setCurrentQuizIndex(0);
  };

  return (
    <div className="space-y-6">
      {/* Header TP Detail — Orange Glassmorphism 3D Glossy, Glow & Transparan */}
      <div className="orange-glass-surface rounded-2xl overflow-hidden p-5 sm:p-6 text-white relative">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              onClick={onBack}
              title="Kembali ke Daftar 11 Mapel"
              className="orange-glass-btn p-2.5 text-white rounded-xl shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="text-xs font-bold text-orange-100 flex flex-wrap items-center gap-2 mb-1">
                <span className="text-amber-200">{subject.name}</span>
                <span aria-hidden="true" className="text-orange-200/50">·</span>
                <span className="orange-glass-well text-amber-100 font-mono px-2 py-0.5 rounded-md text-[11px] tabular-nums">
                  {tp.code}
                </span>
                <span aria-hidden="true" className="text-orange-200/50">·</span>
                <span className="text-orange-50/90 font-normal">Fase D (SMP/MTs)</span>
              </div>
              <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight drop-shadow-[0_2px_10px_rgba(67,20,7,0.45)]">
                {tp.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {currentRole === 'guru' && onEditTPRequest && (
              <button
                onClick={() => onEditTPRequest(tp)}
                className="orange-glass-btn px-3.5 py-2 text-xs font-bold text-amber-100 rounded-xl whitespace-nowrap shrink-0"
              >
                ✎ Edit Materi TP
              </button>
            )}

            <button
              onClick={handleCopyLink}
              className="orange-glass-well px-3.5 py-2 text-xs font-medium text-orange-50 hover:text-white rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5 text-amber-200" />}
              <span>{copiedLink ? 'Tersalin' : 'Bagikan Link'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Capaian Pembelajaran Context Box */}
      <div className="orange-glass-card rounded-2xl p-4 sm:p-5 text-xs text-orange-50">
        <div className="font-bold text-amber-200 mb-1.5 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-200" />
          <span>Capaian Pembelajaran (CP) Kurikulum Merdeka:</span>
        </div>
        <p className="leading-relaxed text-orange-50/95">
          {tp.cpSummary}
        </p>
      </div>

      {/* Interactive Tabs Menu */}
      <div className="orange-glass-well flex items-center gap-1.5 p-1.5 rounded-2xl overflow-x-auto">
        <button
          onClick={() => setActiveTab('video')}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'video'
              ? 'orange-glass-raised text-white font-semibold'
              : 'text-orange-100/85 hover:text-white hover:bg-orange-400/15'
          }`}
        >
          <Video className="w-4 h-4 text-amber-200" />
          <span>1. Video Ajar Interaktif</span>
        </button>

        <button
          onClick={() => setActiveTab('images')}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 tabular-nums ${
            activeTab === 'images'
              ? 'orange-glass-raised text-white font-semibold'
              : 'text-orange-100/85 hover:text-white hover:bg-orange-400/15'
          }`}
        >
          <ImageIcon className="w-4 h-4 text-emerald-300" />
          <span>2. Gambar &amp; Infografis ({tp.images.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('drive')}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 tabular-nums ${
            activeTab === 'drive'
              ? 'orange-glass-raised text-white font-semibold'
              : 'text-orange-100/85 hover:text-white hover:bg-orange-400/15'
          }`}
        >
          <HardDrive className="w-4 h-4 text-orange-200" />
          <span>3. Google Drive Modul ({tp.driveResources.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('summary')}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'summary'
              ? 'orange-glass-raised text-white font-semibold'
              : 'text-orange-100/85 hover:text-white hover:bg-orange-400/15'
          }`}
        >
          <BookOpen className="w-4 h-4 text-amber-100" />
          <span>4. Rangkuman &amp; Flashcards</span>
        </button>

        <button
          onClick={() => setActiveTab('quiz')}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 tabular-nums ${
            activeTab === 'quiz'
              ? 'orange-glass-raised text-white font-semibold'
              : 'text-orange-100/85 hover:text-white hover:bg-orange-400/15'
          }`}
        >
          <Award className="w-4 h-4 text-yellow-200" />
          <span>5. Kuis Formatif TP ({tp.quizQuestions.length} Soal)</span>
        </button>
      </div>

      {/* Tab Content Display */}

      {/* 1. VIDEO TAB */}
      {activeTab === 'video' && (
        <div className="orange-glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white">
                {tp.videoTitle || `Video Pembelajaran ${tp.code}`}
              </h3>
              <p className="text-xs text-orange-100/90">
                Tonton dengan seksama sebelum mengerjakan latihan kuis formatif.
              </p>
            </div>
            {safeVideoHref && (
              <a
                href={safeVideoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="orange-glass-btn px-3 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <span>Buka di Aplikasi Luar</span>
                <ExternalLink className="w-3.5 h-3.5 text-amber-100" />
              </a>
            )}
          </div>

          {/* Video Frame */}
          <div className="orange-glass-well relative aspect-video w-full rounded-2xl overflow-hidden">
            {parsedVideoEmbed ? (
              <iframe
                src={parsedVideoEmbed}
                title={tp.videoTitle || tp.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-orange-100/85 p-6 text-center">
                <Video className="w-12 h-12 mb-2 text-amber-200/80" />
                <p className="text-sm font-medium text-white">Belum ada video yang disematkan untuk TP ini.</p>
                {currentRole === 'guru' && onEditTPRequest && (
                  <button
                    onClick={() => onEditTPRequest(tp)}
                    className="orange-glass-btn mt-3 px-4 py-2 text-xs text-white font-semibold rounded-xl whitespace-nowrap"
                  >
                    Tambah Link Video YouTube / Google Drive
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Video Takeaways */}
          <div className="pt-3 border-t border-orange-200/25">
            <h4 className="text-xs font-bold text-amber-200 mb-2.5 uppercase tracking-wide">
              Poin Penting Video:
            </h4>
            <ul className="space-y-2 text-xs text-orange-50/95">
              {tp.keyPoints.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 2. IMAGES TAB */}
      {activeTab === 'images' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">
                Galeri Visual &amp; Diagram Materi {tp.code}
              </h3>
              <p className="text-xs text-orange-100/90">
                Klik gambar untuk memperbesar resolusi tinggi.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tp.images.map((img) => {
              const safeImg = sanitizeImageUrl(img.url);
              if (!safeImg) return null;
              return (
              <div
                key={img.id}
                onClick={() => setLightboxImage(safeImg)}
                className="orange-glass-card rounded-2xl overflow-hidden cursor-pointer group"
              >
                <div className="relative aspect-video bg-orange-950/60 overflow-hidden">
                  <img
                    src={safeImg}
                    alt={img.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="orange-glass-well absolute top-2.5 right-2.5 p-1.5 rounded-lg text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="p-4">
                  <h4 className="text-sm font-bold text-white mb-1">
                    {img.title}
                  </h4>
                  <p className="text-xs text-orange-50/90 leading-relaxed">
                    {img.caption}
                  </p>
                </div>
              </div>
              );
            })}
          </div>

          {tp.images.length === 0 && (
            <div className="orange-glass-surface text-center py-12 rounded-2xl p-6">
              <ImageIcon className="w-10 h-10 text-amber-200/60 mx-auto mb-2" />
              <p className="text-xs text-orange-100/90">Belum ada gambar yang diunggah untuk TP ini.</p>
            </div>
          )}
        </div>
      )}

      {/* 3. GOOGLE DRIVE STORAGE TAB */}
      {activeTab === 'drive' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">
                Penyimpanan Google Drive Efisien
              </h3>
              <p className="text-xs text-orange-100/90">
                Akses dokumen, slide presentasi, LKPD, dan modul ajar langsung dari Google Drive guru tanpa unduh manual.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedDriveResource && safeDriveHref && (
                <a
                  href={safeDriveHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="orange-glass-btn px-3.5 py-2 text-xs font-semibold text-white rounded-xl flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-amber-100" />
                  <span>Buka di Google Drive</span>
                </a>
              )}
            </div>
          </div>

          {/* Drive Resource Selector Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {tp.driveResources.map((res) => {
              const isSelected = selectedDriveResource?.id === res.id;
              const typeInfo = getDriveTypeInfo(res.fileType);

              return (
                <button
                  key={res.id}
                  onClick={() => setSelectedDriveResource(res)}
                  className={`p-3.5 text-left rounded-2xl transition-all ${
                    isSelected
                      ? 'orange-glass-raised ring-2 ring-amber-200/75'
                      : 'orange-glass-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="orange-glass-well text-[10px] font-bold text-amber-100 px-2 py-0.5 rounded-md">
                      {typeInfo.label}
                    </span>
                    {res.sizeInfo && (
                      <span className="text-[11px] text-orange-100/90 tabular-nums">{res.sizeInfo}</span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-white truncate mb-1">
                    {res.title}
                  </div>
                  {res.description && (
                    <div className="text-[11px] text-orange-50/85 line-clamp-1">
                      {res.description}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Embedded Google Drive Preview Player */}
          {selectedDriveResource ? (
            <div className="orange-glass-surface rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-orange-100 pb-2 border-b border-orange-200/25">
                <span className="font-semibold text-white truncate">
                  Pratinjau Langsung: {selectedDriveResource.title}
                </span>
                <span className="text-orange-100/85 text-[11px] shrink-0">
                  Mode Baca Nyaman (Google Drive Preview)
                </span>
              </div>

              <div className="orange-glass-well w-full h-[580px] rounded-xl overflow-hidden relative">
                {parsedDriveResource?.embedUrl ? (
                  <iframe
                    src={parsedDriveResource.embedUrl}
                    title={selectedDriveResource.title}
                    className="w-full h-full border-0 bg-white"
                    allow="autoplay"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                    <HardDrive className="w-12 h-12 text-amber-200/80 mb-2" />
                    <p className="text-sm font-semibold text-white">
                      Tautan Google Drive Tersedia
                    </p>
                    <p className="text-xs text-orange-50/90 max-w-sm mb-4">
                      Klik tombol di bawah untuk membuka file dokumen ini secara langsung di Google Drive.
                    </p>
                    {safeDriveHref && (
                      <a
                        href={safeDriveHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="orange-glass-btn px-4 py-2 text-white rounded-xl text-xs font-semibold whitespace-nowrap"
                      >
                        Buka Dokumen di Google Drive
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="orange-glass-surface text-center py-12 rounded-2xl p-6">
              <HardDrive className="w-10 h-10 text-amber-200/60 mx-auto mb-2" />
              <p className="text-xs text-orange-100/90">Belum ada file Google Drive untuk TP ini.</p>
            </div>
          )}
        </div>
      )}

      {/* 4. SUMMARY & FLASHCARDS TAB */}
      {activeTab === 'summary' && (
        <div className="space-y-6">
          {/* Key Points Summary */}
          <div className="orange-glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-white">
              Rangkuman Inti Materi {tp.code}
            </h3>
            <p className="text-xs text-orange-50/95 leading-relaxed">
              {tp.description}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              {tp.keyPoints.map((point, idx) => (
                <div key={idx} className="orange-glass-well p-4 rounded-xl text-xs">
                  <div className="font-bold text-amber-200 mb-1 tabular-nums">Poin #{idx + 1}</div>
                  <div className="text-orange-50 leading-relaxed">{point}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive 3D Flashcards */}
          {tp.flashcards.length > 0 && (
            <div className="orange-glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Flashcard Cerdas untuk Uji Hafalan
                  </h3>
                  <p className="text-xs text-orange-100/90">
                    Klik kartu untuk membalik pertanyaan dan jawaban.
                  </p>
                </div>
                <div className="orange-glass-well px-3 py-1.5 rounded-xl text-xs font-bold text-amber-200 tabular-nums shrink-0">
                  Kartu {currentFlashcardIndex + 1} / {tp.flashcards.length}
                </div>
              </div>

              {/* Flashcard container */}
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className={`w-full min-h-[220px] rounded-2xl p-6 flex flex-col justify-between cursor-pointer transition-all duration-300 select-none ${
                  isFlipped ? 'orange-glass-raised' : 'orange-glass-card'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-200 uppercase tracking-wider">
                    {isFlipped ? 'Jawaban' : 'Pertanyaan'}
                  </span>
                  <span className="flex items-center gap-1 text-orange-100/90">
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Klik untuk membalik</span>
                  </span>
                </div>

                <div className="text-center py-6">
                  <p className="text-base sm:text-lg font-semibold text-white max-w-lg mx-auto">
                    {isFlipped
                      ? tp.flashcards[currentFlashcardIndex].back
                      : tp.flashcards[currentFlashcardIndex].front}
                  </p>
                  {!isFlipped && tp.flashcards[currentFlashcardIndex].hint && (
                    <p className="text-xs text-orange-100/90 mt-2">
                      Petunjuk: {tp.flashcards[currentFlashcardIndex].hint}
                    </p>
                  )}
                </div>

                <div className="text-center text-[11px] text-orange-100/80">
                  EduMerdeka Interactive Flashcard
                </div>
              </div>

              {/* Navigation controls */}
              <div className="flex items-center justify-between pt-2">
                <button
                  disabled={currentFlashcardIndex === 0}
                  onClick={() => {
                    setCurrentFlashcardIndex((prev) => Math.max(0, prev - 1));
                    setIsFlipped(false);
                  }}
                  className="orange-glass-well px-3.5 py-2 text-xs font-medium text-orange-50 hover:text-white rounded-xl disabled:opacity-40 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>

                <button
                  disabled={currentFlashcardIndex === tp.flashcards.length - 1}
                  onClick={() => {
                    setCurrentFlashcardIndex((prev) =>
                      Math.min(tp.flashcards.length - 1, prev + 1)
                    );
                    setIsFlipped(false);
                  }}
                  className="orange-glass-btn px-4 py-2 text-xs font-semibold text-white rounded-xl disabled:opacity-40 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>Kartu Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. INTERACTIVE FORMATIVE QUIZ TAB */}
      {activeTab === 'quiz' && (
        <div className="orange-glass-surface rounded-2xl p-5 sm:p-8 space-y-6">
          {!quizStarted && !quizSubmitted && (
            <div className="max-w-xl mx-auto text-center py-8 space-y-4">
              <div className="orange-glass-raised w-16 h-16 rounded-2xl text-amber-100 flex items-center justify-center mx-auto">
                <Award className="w-8 h-8 text-yellow-200" />
              </div>
              <h3 className="text-xl font-bold text-white">
                Kuis Formatif Mandiri: {tp.code}
              </h3>
              <p className="text-xs sm:text-sm text-orange-50/90 leading-relaxed">
                Uji pemahamanmu setelah mempelajari materi. Skor akan otomatis tercatat ke dalam Rapor Nilai kamu dan menambahkan XP peringkat!
              </p>

              <div className="flex flex-wrap justify-center gap-4 sm:gap-6 text-xs text-orange-100 py-2 tabular-nums">
                <div>
                  <span className="font-bold text-white">{tp.quizQuestions.length}</span> Soal Pilihan Ganda
                </div>
                <span aria-hidden="true">·</span>
                <div>
                  <span className="font-bold text-white">KKTP 70</span> Nilai Kelulusan
                </div>
                <span aria-hidden="true">·</span>
                <div>
                  <span className="font-bold text-yellow-200">+100 XP</span> Bonus Prestasi
                </div>
              </div>

              <button
                onClick={() => {
                  sound.playTick();
                  setQuizStarted(true);
                }}
                className="orange-glass-btn px-6 py-3 text-sm font-bold text-white rounded-xl whitespace-nowrap"
              >
                Mulai Kerjakan Kuis Sekarang
              </button>
            </div>
          )}

          {quizStarted && !quizSubmitted && (
            <div className="space-y-6">
              {/* Question progress header */}
              <div className="flex items-center justify-between text-xs pb-3 border-b border-orange-200/25 tabular-nums">
                <span className="font-semibold text-amber-200">
                  Soal {currentQuizIndex + 1} dari {tp.quizQuestions.length}
                </span>
                <span className="text-orange-100/90">
                  {Object.keys(selectedAnswers).length} Dijawab
                </span>
              </div>

              {/* Question text */}
              <div>
                <h4 className="text-base sm:text-lg font-semibold text-white leading-snug mb-5">
                  {tp.quizQuestions[currentQuizIndex].question}
                </h4>

                {/* Options list */}
                <div className="space-y-2.5">
                  {tp.quizQuestions[currentQuizIndex].options.map((opt, optIdx) => {
                    const isSelected = selectedAnswers[currentQuizIndex] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        onClick={() => {
                          sound.playTick();
                          handleAnswerSelect(optIdx);
                        }}
                        className={`w-full text-left p-3.5 rounded-2xl text-xs sm:text-sm transition-all flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'orange-glass-raised font-semibold text-white ring-2 ring-amber-200/75'
                            : 'orange-glass-card text-orange-50 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-7 h-7 rounded-xl text-xs font-bold flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-white text-orange-900'
                                : 'orange-glass-well text-orange-100'
                            }`}
                          >
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span>{opt}</span>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Navigation controls */}
              <div className="flex items-center justify-between pt-4 border-t border-orange-200/25">
                <button
                  disabled={currentQuizIndex === 0}
                  onClick={() => setCurrentQuizIndex((prev) => Math.max(0, prev - 1))}
                  className="orange-glass-well px-4 py-2 text-xs font-medium text-orange-50 hover:text-white rounded-xl disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  ← Soal Sebelumnya
                </button>

                {currentQuizIndex < tp.quizQuestions.length - 1 ? (
                  <button
                    onClick={() =>
                      setCurrentQuizIndex((prev) =>
                        Math.min(tp.quizQuestions.length - 1, prev + 1)
                      )
                    }
                    className="orange-glass-btn px-4 py-2 text-xs font-semibold text-white rounded-xl whitespace-nowrap shrink-0"
                  >
                    Soal Berikutnya →
                  </button>
                ) : (
                  <button
                    onClick={handleSubmitQuiz}
                    disabled={Object.keys(selectedAnswers).length === 0}
                    className="orange-glass-btn px-5 py-2 text-xs font-bold text-emerald-200 border-emerald-400/50 rounded-xl disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    Selesai &amp; Kumpulkan Nilai
                  </button>
                )}
              </div>
            </div>
          )}

          {quizSubmitted && quizScore !== null && (
            <div className="space-y-6">
              {/* Score result hero */}
              <div className="orange-glass-well rounded-2xl p-6 text-center max-w-lg mx-auto">
                <div
                  className={`orange-glass-raised w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl font-black tabular-nums ${
                    quizScore >= 70
                      ? 'text-emerald-300 border-emerald-400/50'
                      : 'text-rose-200 border-rose-400/50'
                  }`}
                >
                  {quizScore}
                </div>

                <h3 className="text-lg font-bold text-white mb-1">
                  {quizScore >= 70 ? 'Selamat! Kamu Tuntas' : 'Perlu Bimbingan Lebih Lanjut'}
                </h3>
                <p className="text-xs text-orange-50/90 mb-5">
                  {quizScore >= 70
                    ? `Kamu telah menuntaskan KKTP untuk materi ${tp.code}. Skor otomatis disimpan di Rapor Nilai.`
                    : `Skor kamu belum mencapai KKTP (70). Pelajari kembali modul Google Drive dan coba lagi.`}
                </p>

                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    onClick={handleRestartQuiz}
                    className="orange-glass-well px-4 py-2 text-xs font-semibold text-orange-50 hover:text-white rounded-xl whitespace-nowrap shrink-0"
                  >
                    Ulangi Kuis
                  </button>
                  <button
                    onClick={() => setActiveTab('video')}
                    className="orange-glass-btn px-4 py-2 text-xs font-semibold text-white rounded-xl whitespace-nowrap shrink-0"
                  >
                    Pelajari Materi Lagi
                  </button>
                </div>
              </div>

              {/* Detailed review of each question */}
              <div className="space-y-4 pt-4 border-t border-orange-200/25">
                <h4 className="text-sm font-bold text-white">
                  Pembahasan Kunci Jawaban Lengkap:
                </h4>

                {tp.quizQuestions.map((q, idx) => {
                  const userAnswer = selectedAnswers[idx];
                  const isCorrect = userAnswer === q.correctAnswerIndex;

                  return (
                    <div
                      key={q.id}
                      className={`orange-glass-card p-4 rounded-2xl text-xs ${
                        isCorrect
                          ? 'border-emerald-400/50'
                          : 'border-rose-400/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="font-semibold text-white">
                          {idx + 1}. {q.question}
                        </div>
                        {isCorrect ? (
                          <span className="flex items-center gap-1 font-bold text-emerald-300 shrink-0 whitespace-nowrap tabular-nums">
                            <CheckCircle2 className="w-4 h-4" /> Benar (+{q.points})
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 font-bold text-rose-200 shrink-0 whitespace-nowrap">
                            <XCircle className="w-4 h-4" /> Salah
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 mb-2.5 text-orange-50/95">
                        <div>
                          Jawaban Kamu:{' '}
                          <span className="font-medium text-white">
                            {userAnswer !== undefined ? q.options[userAnswer] : 'Tidak dijawab'}
                          </span>
                        </div>
                        <div className="text-emerald-300">
                          Kunci Jawaban:{' '}
                          <span className="font-bold">{q.options[q.correctAnswerIndex]}</span>
                        </div>
                      </div>

                      <div className="orange-glass-well p-3 rounded-xl text-orange-50/90">
                        <span className="font-semibold text-amber-200">Pembahasan: </span>
                        {q.explanation}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={lightboxImage}
            alt="Enlarged view"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[90vh] object-contain rounded-2xl border border-orange-200/45 shadow-[0_0_40px_rgba(249,115,22,0.35)]"
          />
        </div>
      )}
    </div>
  );
};
