/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Volume2,
  VolumeX,
  GraduationCap,
  Sparkles,
  LogIn,
  BookOpen,
  Trophy,
  FileText,
  LayoutDashboard,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Flame,
  ArrowLeftRight,
  UserCheck,
  ShieldCheck,
  Calculator,
  Database,
  IdCard,
  UserCog,
  KeyRound,
} from 'lucide-react';
import { Student } from '../types';
import { SyncStatusBadge } from './SyncStatusBadge';
import { sanitizeImageUrl } from '../utils/googleDrive';

interface SidebarProps {
  currentRole: 'guru' | 'siswa';
  onToggleRole: () => void;
  activeNav: string;
  onSelectNav: (nav: string) => void;
  student: Student;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenLiveModal: () => void;
  isLoggedIn: boolean;
  isActualAdmin?: boolean;
  isVerifiedStaff?: boolean;
  canToggleStudentPreview?: boolean;
  onOpenAuth3DModal: () => void;
  currentUser?: {
    name: string;
    idNumber: string;
    role: 'guru' | 'siswa';
    school: string;
    avatar: string;
  };
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentRole,
  onToggleRole,
  activeNav,
  onSelectNav,
  student,
  isMuted,
  onToggleMute,
  onOpenLiveModal,
  isLoggedIn,
  isActualAdmin = false,
  isVerifiedStaff = false,
  canToggleStudentPreview = false,
  onOpenAuth3DModal,
  currentUser,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const navItems = [
    {
      id: 'subjects',
      label: 'Mata Pelajaran',
      meta: '11 Mapel',
      icon: BookOpen,
      action: () => onSelectNav('subjects'),
    },
    ...(isLoggedIn
      ? [
          {
            id: 'live',
            label: 'Kuis Real-Time',
            meta: 'Live PIN',
            icon: Sparkles,
            highlight: true,
            action: onOpenLiveModal,
          },
          {
            id: 'leaderboard',
            label: 'Peringkat',
            meta: `Lv.${student.level}`,
            icon: Trophy,
            action: () => onSelectNav('leaderboard'),
          },
          {
            id: 'report',
            label: 'Rapor Nilai',
            meta: 'Fase D',
            icon: FileText,
            action: () => onSelectNav('report'),
          },
        ]
      : []),
    ...(isLoggedIn && isVerifiedStaff && currentRole === 'guru'
      ? [
          {
            id: 'teacher',
            label: 'Dashboard Guru',
            meta: isActualAdmin ? 'Admin' : 'Guru',
            icon: LayoutDashboard,
            action: () => onSelectNav('teacher'),
          },
        ]
      : []),
  ];

  const settingNavItems = [
    {
      id: 'grading',
      label: 'Pengolahan Nilai',
      meta: 'EDU SMART',
      icon: Calculator,
      action: () => onSelectNav('grading'),
    },
    ...(isLoggedIn && isVerifiedStaff
      ? [
          {
            id: 'exam_participants',
            label: 'Peserta Ujian',
            meta: 'Ujian',
            icon: IdCard,
            action: () => onSelectNav('exam_participants'),
          },
        ]
      : []),
    ...(isLoggedIn && isActualAdmin
      ? [
          {
            id: 'settings_backup',
            label: 'Pengaturan & Cadangan',
            meta: 'Database',
            icon: Database,
            action: () => onSelectNav('settings_backup'),
          },
          {
            id: 'users_admin',
            label: 'Pengguna Guru & Admin',
            meta: 'Akun',
            icon: UserCog,
            action: () => onSelectNav('users_admin'),
          },
          {
            id: 'edumerdeka_accounts',
            label: 'Akun EduMerdeka Fase D',
            meta: 'Akun',
            icon: KeyRound,
            action: () => onSelectNav('edumerdeka_accounts'),
          },
          {
            id: 'security_audit',
            label: 'Audit Keamanan Aplikasi',
            meta: 'Admin',
            icon: ShieldCheck,
            action: () => onSelectNav('security_audit'),
          },
        ]
      : []),
  ];

  const handleNavClick = (action: () => void) => {
    action();
    setIsMobileDrawerOpen(false);
  };

  const userInitials = (currentUser?.name || 'EM')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const safeAvatarUrl = sanitizeImageUrl(currentUser?.avatar);

  const renderAvatar = (sizeClass: string) => {
    if (!safeAvatarUrl || avatarError) {
      return (
        <div
          className={`${sizeClass} rounded-full embossed-raised text-white flex items-center justify-center text-[10px] font-bold shrink-0`}
        >
          {userInitials}
        </div>
      );
    }
    return (
      <img
        src={safeAvatarUrl}
        alt={currentUser?.name || 'Profil Pengguna'}
        referrerPolicy="no-referrer"
        onError={() => setAvatarError(true)}
        className={`${sizeClass} rounded-full object-cover ring-2 ring-sky-200/80 shadow-xs shrink-0`}
      />
    );
  };

  return (
    <>
      {/* Mobile Top Header Bar (< md) */}
      <header className="md:hidden no-print sticky top-0 z-40 embossed-topbar px-4 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setIsMobileDrawerOpen(true)}
            className="w-9 h-9 rounded-xl embossed-btn text-white hover:text-sky-200 flex items-center justify-center shrink-0"
            aria-label="Buka Menu Kiri"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            onClick={() => onSelectNav('subjects')}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <div className="w-8 h-8 rounded-full embossed-raised text-amber-300 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="leading-none min-w-0">
              <span className="text-sm font-bold tracking-tight text-white block truncate">
                EduMerdeka
              </span>
              <span className="text-[11px] font-medium text-sky-200/85 block mt-0.5 truncate">
                SMP Fase D
              </span>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <SyncStatusBadge compact />
          <button
            onClick={onOpenAuth3DModal}
            className="px-3 py-1.5 text-xs font-bold rounded-xl embossed-btn text-white flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {isLoggedIn ? (
              <>
                {renderAvatar('w-4 h-4')}
                <span className="max-w-[84px] truncate text-white">
                  {currentUser?.name ? currentUser.name.split(' ')[0] : 'Akun'}
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 text-amber-300" />
                <span>Masuk</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Left Slide-Over Drawer */}
      {isMobileDrawerOpen && (
        <div className="md:hidden no-print fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setIsMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[84vw] embossed-sidebar h-full flex flex-col justify-between p-4">
            <div className="space-y-5 overflow-y-auto flex-1 pr-0.5">
              {/* Mobile Drawer Brand */}
              <div className="flex items-center justify-between pb-3.5 border-b border-sky-200/20">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full embossed-raised text-amber-300 flex items-center justify-center">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-base font-bold text-white leading-none">
                      EduMerdeka
                    </div>
                    <div className="text-[11px] font-medium text-sky-200/80 mt-1">
                      LMS Kurikulum Merdeka
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setIsMobileDrawerOpen(false)}
                  aria-label="Tutup Menu"
                  className="w-8 h-8 rounded-full embossed-btn text-sky-100 hover:text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Menu Utama */}
              <div className="space-y-2">
                <div className="px-2 text-[11px] font-semibold tracking-wide text-sky-200/75">
                  Menu Utama
                </div>
                <nav className="space-y-2">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleNavClick(item.action)}
                        className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-center justify-between transition-all whitespace-nowrap ${
                          isActive
                            ? 'embossed-raised text-white font-bold'
                            : item.highlight
                            ? 'bg-gradient-to-r from-amber-400/20 to-sky-400/20 border border-amber-300/40 text-amber-200 hover:brightness-110'
                            : 'text-sky-100/85 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive
                                ? 'text-amber-300'
                                : item.highlight
                                ? 'text-amber-300'
                                : 'text-sky-200/80'
                            }`}
                          />
                          <span>{item.label}</span>
                        </span>
                        <span
                          className={`text-[11px] font-mono tabular-nums ${
                            isActive ? 'text-sky-100' : 'text-sky-200/65'
                          }`}
                        >
                          {item.meta}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Menu Setting */}
              <div className="space-y-2 pt-3 border-t border-sky-200/15">
                <div className="px-2 text-[11px] font-semibold tracking-wide text-sky-200/75">
                  Menu Setting
                </div>
                <nav className="space-y-2">
                  {settingNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleNavClick(item.action)}
                        className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-center justify-between transition-all whitespace-nowrap ${
                          isActive
                            ? 'embossed-raised text-white font-bold'
                            : 'text-sky-100/85 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-amber-300' : 'text-sky-200/80'
                            }`}
                          />
                          <span>{item.label}</span>
                        </span>
                        <span
                          className={`text-[11px] font-mono tabular-nums ${
                            isActive ? 'text-sky-100' : 'text-sky-200/65'
                          }`}
                        >
                          {item.meta}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* Mobile Drawer Bottom Controls */}
            <div className="space-y-2.5 pt-4 border-t border-sky-200/20">
              {isLoggedIn && canToggleStudentPreview && (
                <button
                  onClick={() => {
                    onToggleRole();
                    setIsMobileDrawerOpen(false);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl text-xs font-bold embossed-btn flex items-center justify-between text-white"
                >
                  <span className="flex items-center gap-2">
                    {currentRole === 'guru' ? (
                      <ShieldCheck className="w-4 h-4 text-amber-300" />
                    ) : (
                      <UserCheck className="w-4 h-4 text-sky-200" />
                    )}
                    <span>{currentRole === 'guru' ? 'Mode Guru' : 'Pratinjau Siswa'}</span>
                  </span>
                  <ArrowLeftRight className="w-3.5 h-3.5 text-sky-200" />
                </button>
              )}

              <button
                onClick={onToggleMute}
                className="w-full px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-sky-100/85 hover:text-white hover:bg-white/10 flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2">
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{isMuted ? 'Suara Mati' : 'Suara Aktif'}</span>
                </span>
              </button>

              <button
                onClick={() => {
                  onOpenAuth3DModal();
                  setIsMobileDrawerOpen(false);
                }}
                className="w-full p-3 rounded-2xl embossed-btn text-white flex items-center justify-between text-xs font-bold"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <LogIn className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="truncate">
                    {isLoggedIn ? currentUser?.name || 'Kelola Akun' : 'Masuk Akun'}
                  </span>
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Left Sidebar (>= md) */}
      <aside
        className={`hidden md:flex no-print sticky top-0 h-screen shrink-0 embossed-sidebar flex-col justify-between transition-[width] duration-200 z-30 ${
          isCollapsed ? 'w-[84px]' : 'w-64'
        }`}
      >
        {/* Top Brand + Nav */}
        <div className="flex flex-col flex-1 min-h-0">
          {/* Brand Header */}
          <div
            className={`h-16 px-4 border-b border-sky-200/20 flex items-center ${
              isCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            {!isCollapsed && (
              <button
                onClick={() => onSelectNav('subjects')}
                className="flex items-center gap-3 text-left group min-w-0"
              >
                <div className="w-10 h-10 rounded-full embossed-raised text-amber-300 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-base font-bold tracking-tight text-white leading-none block truncate">
                    EduMerdeka
                  </span>
                  <span className="text-[11px] font-medium text-sky-200/80 block truncate mt-1">
                    Kurikulum Merdeka · Fase D
                  </span>
                </div>
              </button>
            )}

            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              title={isCollapsed ? 'Perluas Menu Kiri' : 'Ciutkan Menu Kiri'}
              aria-label={isCollapsed ? 'Perluas Menu Kiri' : 'Ciutkan Menu Kiri'}
              className="w-8 h-8 rounded-xl embossed-btn text-sky-100 hover:text-white flex items-center justify-center shrink-0"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Menu Section Label */}
          {!isCollapsed && (
            <div className="px-4 pt-5 pb-2 text-[11px] font-semibold tracking-wide text-sky-200/75">
              Menu Utama
            </div>
          )}

          {/* Vertical Navigation Links */}
          <nav className={`flex-1 overflow-y-auto px-3.5 pb-4 space-y-2 ${isCollapsed ? 'pt-4' : ''}`}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.action)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full rounded-2xl text-xs font-semibold transition-all duration-150 flex items-center whitespace-nowrap ${
                    isCollapsed ? 'justify-center p-3' : 'justify-between px-3.5 py-2.5'
                  } ${
                    isActive
                      ? 'embossed-raised text-white font-bold'
                      : item.highlight
                      ? 'bg-gradient-to-r from-amber-400/20 to-sky-400/20 border border-amber-300/40 text-amber-200 hover:brightness-110'
                      : 'text-sky-100/85 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive
                          ? 'text-amber-300'
                          : item.highlight
                          ? 'text-amber-300'
                          : 'text-sky-200/80'
                      }`}
                    />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </span>

                  {!isCollapsed && (
                    <span
                      className={`text-[11px] font-mono tabular-nums shrink-0 ${
                        isActive ? 'text-sky-100' : 'text-sky-200/65'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Menu Setting Section */}
            <div className="pt-3 mt-3 border-t border-sky-200/20 space-y-2">
              {!isCollapsed && (
                <div className="px-0.5 pb-1 text-[11px] font-semibold tracking-wide text-sky-200/75">
                  Menu Setting
                </div>
              )}
              {settingNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.action)}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full rounded-2xl text-xs font-semibold transition-all duration-150 flex items-center whitespace-nowrap ${
                      isCollapsed ? 'justify-center p-3' : 'justify-between px-3.5 py-2.5'
                    } ${
                      isActive
                        ? 'embossed-raised text-white font-bold'
                        : 'text-sky-100/85 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-amber-300' : 'text-sky-200/80'
                        }`}
                      />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </span>

                    {!isCollapsed && (
                      <span
                        className={`text-[11px] font-mono tabular-nums shrink-0 ${
                          isActive ? 'text-sky-100' : 'text-sky-200/65'
                        }`}
                      >
                        {item.meta}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Bottom Sidebar Controls & Account */}
        <div className="p-3.5 border-t border-sky-200/20 space-y-2.5">
          {/* Student Gamification Progress (when in siswa mode) */}
          {!isCollapsed && isLoggedIn && currentRole === 'siswa' && (
            <div className="px-3.5 py-2 rounded-2xl embossed-well flex items-center justify-between text-[11px] tabular-nums">
              <span className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>{student.streakDays} Hari</span>
              </span>
              <span className="font-bold text-white">
                Lv.{student.level} · {student.xp} XP
              </span>
            </div>
          )}

          {/* Switch Mode + Audio Row */}
          <div className={`flex items-center gap-2 ${isCollapsed ? 'flex-col' : ''}`}>
            {isLoggedIn && canToggleStudentPreview && (
              <button
                onClick={onToggleRole}
                title="Klik untuk beralih antara Mode Guru dan Pratinjau Siswa"
                className={`flex-1 py-2 rounded-xl text-xs font-bold embossed-btn text-white flex items-center whitespace-nowrap ${
                  isCollapsed ? 'justify-center px-2 w-full' : 'justify-between px-3'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  {currentRole === 'guru' ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  ) : (
                    <UserCheck className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                  )}
                  {!isCollapsed && (
                    <span className="truncate">
                      {currentRole === 'guru' ? 'Mode Guru' : 'Pratinjau Siswa'}
                    </span>
                  )}
                </span>
                {!isCollapsed && <ArrowLeftRight className="w-3 h-3 text-sky-200 shrink-0" />}
              </button>
            )}

            <button
              onClick={onToggleMute}
              title={isMuted ? 'Nyalakan Efek Suara' : 'Matikan Suara'}
              aria-label={isMuted ? 'Nyalakan Efek Suara' : 'Matikan Suara'}
              className={`p-2 rounded-xl embossed-btn text-sky-100 hover:text-white shrink-0 ${
                isCollapsed ? 'w-full flex justify-center' : ''
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-sky-200/70" />
              ) : (
                <Volume2 className="w-4 h-4 text-white" />
              )}
            </button>
          </div>

          {/* Login / User Profile Trigger */}
          <button
            onClick={onOpenAuth3DModal}
            title={isLoggedIn ? currentUser?.name : 'Masuk Akun'}
            className={`w-full p-2.5 rounded-2xl embossed-btn flex items-center ${
              isCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            {isLoggedIn ? (
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  {renderAvatar('w-8 h-8')}
                  {!isCollapsed && (
                    <div className="text-left min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {currentUser?.name || 'Pengguna'}
                      </div>
                      <div className="text-[11px] font-medium text-sky-200 truncate">
                        Kelola Akun
                      </div>
                    </div>
                  )}
                </div>
                {!isCollapsed && <LogIn className="w-4 h-4 text-amber-300 shrink-0" />}
              </>
            ) : (
              <div className="flex items-center justify-center gap-2 w-full py-0.5 text-xs font-bold text-white">
                <LogIn className="w-4 h-4 text-amber-300 shrink-0" />
                {!isCollapsed && <span>Masuk Akun</span>}
              </div>
            )}
          </button>
        </div>
      </aside>
    </>
  );
};
