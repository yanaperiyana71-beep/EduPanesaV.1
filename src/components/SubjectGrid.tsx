/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Subject, Student } from '../types';
import { DynamicIcon } from './DynamicIcon';
import {
  Search,
  ChevronRight,
  BookOpen,
  Layers,
  CheckCircle2,
  LayoutGrid,
  List,
  Award,
} from 'lucide-react';

interface SubjectGridProps {
  subjects: Subject[];
  student: Student;
  onSelectSubject: (subject: Subject) => void;
  onSelectTP: (subject: Subject, tpId: string) => void;
}

export const SubjectGrid: React.FC<SubjectGridProps> = ({
  subjects,
  student,
  onSelectSubject,
  onSelectTP,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'compact'>('grid');

  const categories = [
    { id: 'all', label: 'Semua (11 Mapel)' },
    { id: 'Sains & Teknologi', label: 'Sains & Teknologi' },
    { id: 'Sosial & Humaniora', label: 'Sosial & Humaniora' },
    { id: 'Umum', label: 'Umum & Karakter' },
    { id: 'Keterampilan', label: 'Keterampilan & Seni' },
  ];

  const filteredSubjects = subjects.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === 'all' || s.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const totalTpCount = subjects.reduce((acc, s) => acc + s.tpList.length, 0);

  return (
    <div className="space-y-8">
      {/* Executive Orange Glassmorphism 3D Hero Header */}
      <section className="relative overflow-hidden orange-glass-surface rounded-[28px] p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        {/* Specular Glossy Amber/Orange Glass Refraction Sheen */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-orange-200/20 via-transparent to-amber-300/15 pointer-events-none"
        />

        {/* Left Column: Title, Description & Debossed Stat Wells */}
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-200 tracking-wide">
            <span>Fase D (SMP / MTs)</span>
            <span aria-hidden="true" className="text-orange-200/55">·</span>
            <span>Kurikulum Merdeka 2026/2027</span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight text-balance drop-shadow-[0_2px_12px_rgba(67,20,7,0.45)]">
            Menu <span className="text-amber-200">11 Mata Pelajaran</span> Lengkap
          </h1>

          <p className="text-orange-50/90 text-xs sm:text-sm leading-relaxed max-w-xl">
            Portal materi pembelajaran interaktif berbasis Tujuan Pembelajaran (TP). Dilengkapi video pembelajaran, infografis materi, penyimpanan Google Drive efisien, serta asesmen kuis dengan rekap nilai otomatis.
          </p>

          {/* Debossed 3D Glass Stat Wells */}
          <div className="pt-1 grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-xl">
            <div className="orange-glass-well rounded-2xl px-4 py-3 flex items-center justify-between sm:block">
              <div className="text-[11px] font-semibold text-amber-200">Mata Pelajaran</div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                11 Aktif
              </div>
            </div>

            <div className="orange-glass-well rounded-2xl px-4 py-3 flex items-center justify-between sm:block">
              <div className="text-[11px] font-semibold text-amber-200">Modul Materi</div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                {totalTpCount} TP
              </div>
            </div>

            <div className="orange-glass-well rounded-2xl px-4 py-3 flex items-center justify-between sm:block">
              <div className="text-[11px] font-semibold text-amber-200">Progres Tuntas</div>
              <div className="text-lg font-bold text-yellow-200 font-mono tabular-nums mt-0.5">
                {student.completedTpIds.length} TP
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Raised Glossy Orange Glass Medallion Card */}
        <div className="relative z-10 shrink-0 flex items-center justify-center lg:justify-end">
          <div className="w-52 rounded-[24px] orange-glass-raised p-6 flex flex-col items-center text-center gap-3.5">
            <div className="w-16 h-16 rounded-full orange-glass-raised flex items-center justify-center text-yellow-200">
              <Layers className="w-7 h-7" />
            </div>

            <div>
              <div className="text-[11px] font-bold text-orange-100 uppercase tracking-wider">
                Fase D · SMP/MTs
              </div>
              <div className="text-sm font-bold text-white mt-0.5">
                11 Bidang Studi Inti
              </div>
            </div>

            <div className="w-full py-2 px-3 rounded-xl orange-glass-well text-[11px] font-semibold text-orange-50 flex items-center justify-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-yellow-200 shrink-0" />
              <span>Standar Nasional</span>
            </div>
          </div>
        </div>
      </section>

      {/* Orange Glassmorphism 3D Filter, Search & View Toggle Toolbar */}
      <div className="orange-glass-card rounded-2xl p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5">
        {/* Category Segmented Controls inside Debossed Well */}
        <div className="orange-glass-well p-1.5 rounded-2xl flex items-center gap-1.5 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                selectedCategory === cat.id
                  ? 'orange-glass-raised text-white font-bold'
                  : 'text-orange-100/85 hover:text-white hover:bg-orange-400/15'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Debossed Search Well & View Toggle */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-200/80 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari mapel atau materi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 text-xs font-medium text-white orange-glass-well rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-300/50 placeholder:text-orange-100/60 transition-all"
            />
          </div>

          {/* Toggle Tampilan: Kartu (Grid) vs Simpel (List) */}
          <div className="orange-glass-well p-1 rounded-2xl flex items-center gap-1 shrink-0">
            <button
              onClick={() => setViewMode('grid')}
              title="Tampilan Kartu Lengkap"
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'grid'
                  ? 'orange-glass-raised text-white font-bold'
                  : 'text-orange-100/85 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kartu</span>
            </button>
            <button
              onClick={() => setViewMode('compact')}
              title="Tampilan Simpel Ramping"
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'compact'
                  ? 'orange-glass-raised text-white font-bold'
                  : 'text-orange-100/85 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Simpel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tampilan Simpel (Compact Orange Glassmorphism 3D List View) */}
      {viewMode === 'compact' ? (
        <div className="orange-glass-surface rounded-[24px] overflow-hidden divide-y divide-orange-200/20">
          {filteredSubjects.map((subject) => {
            const completedCount = subject.tpList.filter((tp) =>
              student.completedTpIds.includes(tp.id)
            ).length;
            const totalTp = subject.tpList.length;
            const progressPercent = totalTp > 0 ? Math.round((completedCount / totalTp) * 100) : 0;
            const subjectGrade = student.grades[subject.id];

            return (
              <div
                key={subject.id}
                onClick={() => onSelectSubject(subject)}
                className="p-4 sm:px-6 hover:bg-orange-300/10 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-full orange-glass-raised text-yellow-200 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <DynamicIcon name={subject.icon} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-orange-100/85">
                      <span className="font-mono font-bold text-amber-200">
                        {subject.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <h3 className="text-sm font-bold text-white group-hover:text-amber-100 transition-colors truncate">
                        {subject.name}
                      </h3>
                    </div>
                    <p className="text-xs text-orange-50/85 truncate max-w-md mt-0.5">
                      {subject.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0 pl-14 sm:pl-0">
                  <div className="text-left sm:text-right">
                    <div className="text-[11px] text-orange-100/85 tabular-nums">
                      {totalTp} TP · {subject.teacherName.split(',')[0]}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="w-24 h-2 orange-glass-well rounded-full overflow-hidden p-0.5">
                        <div
                          className="h-full bg-gradient-to-r from-amber-200 to-yellow-300 rounded-full"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-white font-mono tabular-nums">
                        {progressPercent}%
                      </span>
                    </div>
                  </div>

                  {subjectGrade && (
                    <div className="text-right tabular-nums">
                      <div className="text-[10px] font-semibold text-amber-200">Nilai Akhir</div>
                      <div className="text-xs font-bold text-yellow-200 font-mono">
                        {subjectGrade.finalScore} ({subjectGrade.letterGrade})
                      </div>
                    </div>
                  )}

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectSubject(subject);
                    }}
                    className="px-4 py-2 orange-glass-btn text-white text-xs font-bold rounded-xl flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Buka TP</span>
                    <ChevronRight className="w-3.5 h-3.5 text-amber-100" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* 11 Subjects Grid (Tampilan Kartu Orange Glassmorphism 3D) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredSubjects.map((subject) => {
            const completedCount = subject.tpList.filter((tp) =>
              student.completedTpIds.includes(tp.id)
            ).length;
            const totalTp = subject.tpList.length;
            const progressPercent = totalTp > 0 ? Math.round((completedCount / totalTp) * 100) : 0;
            const subjectGrade = student.grades[subject.id];

            return (
              <div
                key={subject.id}
                className="orange-glass-card rounded-[24px] p-5 sm:p-6 hover:-translate-y-0.5 flex flex-col justify-between group"
              >
                <div>
                  {/* Header with Circular Glossy Orange Medallion & Code/Score */}
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-12 h-12 rounded-full orange-glass-raised text-yellow-200 flex items-center justify-center group-hover:scale-105 transition-transform duration-200">
                      <DynamicIcon name={subject.icon} className="w-5 h-5" />
                    </div>

                    <div className="text-right tabular-nums">
                      <div className="text-xs font-bold font-mono text-amber-200 tracking-wide">
                        {subject.code}
                      </div>
                      {subjectGrade && (
                        <div className="text-xs font-semibold text-orange-50/90 mt-0.5">
                          Nilai:{' '}
                          <span className="font-bold text-yellow-200 font-mono">
                            {subjectGrade.finalScore}
                          </span>{' '}
                          ({subjectGrade.letterGrade})
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Subject Title */}
                  <h3 className="text-base font-bold text-white mb-1.5 line-clamp-1">
                    {subject.name}
                  </h3>

                  {/* Description */}
                  <p className="text-xs text-orange-50/85 line-clamp-2 leading-relaxed mb-3.5">
                    {subject.description}
                  </p>

                  {/* Unboxed Metadata */}
                  <div className="flex items-center gap-2 text-[11px] text-orange-100/85 mb-4 tabular-nums">
                    <span className="font-semibold text-amber-100">{subject.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{totalTp} TP</span>
                    <span aria-hidden="true">·</span>
                    <span>Fase D</span>
                  </div>

                  {/* Debossed Progress Well */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between text-[11px] mb-1.5 tabular-nums">
                      <span className="text-orange-50/85 font-medium">Progres Ketuntasan</span>
                      <span className="font-bold text-amber-200 font-mono">
                        {progressPercent}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 orange-glass-well rounded-full overflow-hidden p-0.5">
                      <div
                        className="h-full bg-gradient-to-r from-amber-200 to-yellow-300 rounded-full transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Debossed TP Preview Links */}
                  <div className="space-y-2 mb-5">
                    <div className="text-[11px] font-semibold text-amber-200">
                      Daftar TP Materi
                    </div>
                    {subject.tpList.slice(0, 2).map((tp) => {
                      const isCompleted = student.completedTpIds.includes(tp.id);
                      return (
                        <button
                          key={tp.id}
                          onClick={() => onSelectTP(subject, tp.id)}
                          className="w-full text-left px-3 py-2.5 rounded-xl orange-glass-well hover:bg-orange-400/15 transition-all flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 truncate">
                            {isCompleted ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                            )}
                            <span className="font-medium text-orange-50 truncate">
                              <span className="font-bold text-white">{tp.code}:</span>{' '}
                              {tp.title}
                            </span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-amber-200/80 shrink-0" />
                        </button>
                      );
                    })}
                    {subject.tpList.length > 2 && (
                      <div className="text-[11px] text-orange-100/80 pl-1 tabular-nums">
                        +{subject.tpList.length - 2} TP lainnya tersedia
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3.5 border-t border-orange-200/25 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-orange-50/85 truncate">
                    {subject.teacherName}
                  </span>

                  <button
                    onClick={() => onSelectSubject(subject)}
                    className="px-4 py-2 text-xs font-bold text-white orange-glass-btn rounded-xl flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Buka Semua TP</span>
                    <ChevronRight className="w-3.5 h-3.5 text-amber-100" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filteredSubjects.length === 0 && (
        <div className="text-center py-12 orange-glass-surface rounded-[24px]">
          <BookOpen className="w-10 h-10 text-amber-200/75 mx-auto mb-3" />
          <h4 className="text-base font-semibold text-white mb-1">
            Mata pelajaran tidak ditemukan
          </h4>
          <p className="text-xs text-orange-50/85 max-w-sm mx-auto">
            Tidak ada mata pelajaran yang cocok dengan pencarian "{searchQuery}". Silakan coba kata kunci lain.
          </p>
        </div>
      )}
    </div>
  );
};
