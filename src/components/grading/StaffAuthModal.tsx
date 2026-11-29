import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Minus,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { GradingRole } from '../../types/grading';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../services/firestoreGradingService';
import { sound } from '../../utils/audio';

const REMEMBER_STAFF_EMAIL_KEY = 'edusmart_remembered_staff_email';

interface StaffAuthModalProps {
  isOpen: boolean;
  signingIn: boolean;
  authDeniedMessage: string | null;
  onClose: () => void;
  onSignInWithGoogle: (emailHint?: string) => Promise<void>;
  onOpenAppCheckModal: () => void;
}

export const StaffAuthModal: React.FC<StaffAuthModalProps> = ({
  isOpen,
  signingIn,
  authDeniedMessage,
  onClose,
  onSignInWithGoogle,
  onOpenAppCheckModal,
}) => {
  const [selectedRole, setSelectedRole] = useState<GradingRole>('admin');
  const [emailInput, setEmailInput] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_STAFF_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberEmail, setRememberEmail] = useState(true);
  const [showQuickAccounts, setShowQuickAccounts] = useState(false);
  const [showAccessHelp, setShowAccessHelp] = useState(false);
  const [inlineError, setInlineError] = useState('');
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setInlineError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSelectRole = (role: GradingRole) => {
    sound.playTick();
    setSelectedRole(role);
    setInlineError('');
  };

  const handleQuickFillAdmin = () => {
    sound.playTick();
    setSelectedRole('admin');
    setEmailInput(BOOTSTRAPPED_ADMIN_EMAIL);
    setInlineError('');
    setShowQuickAccounts(false);
  };

  const handleQuickSelectStaff = (role: 'guru' | 'wali_kelas') => {
    sound.playTick();
    setSelectedRole(role);
    if (emailInput.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      setEmailInput('');
    }
    setInlineError('');
    setShowQuickAccounts(false);
    setTimeout(() => emailRef.current?.focus(), 60);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = emailInput.trim();
    setInlineError('');

    try {
      if (rememberEmail && trimmed) {
        localStorage.setItem(REMEMBER_STAFF_EMAIL_KEY, trimmed);
      } else if (!rememberEmail) {
        localStorage.removeItem(REMEMBER_STAFF_EMAIL_KEY);
      }
    } catch {
      // Abaikan jika storage dibatasi
    }

    try {
      await onSignInWithGoogle(trimmed || undefined);
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : String(err));
    }
  };

  const roleButtonLabel =
    selectedRole === 'admin'
      ? 'MASUK ADMIN'
      : selectedRole === 'guru'
      ? 'MASUK GURU'
      : 'MASUK WALI KELAS';

  const floatingEmailLabel =
    selectedRole === 'admin'
      ? 'Email Google Admin'
      : selectedRole === 'guru'
      ? 'Email Google Guru'
      : 'Email Google Wali Kelas';

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="orange-glass-surface rounded-[28px] max-w-md w-full p-6 sm:p-8 relative my-auto">
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Jendela Masuk Staf"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full orange-glass-btn text-orange-50 hover:text-white flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-5">
          {/* Centered Glossy Orange Glass Padlock Medallion */}
          <div className="flex flex-col items-center text-center">
            <div className="w-14 h-14 rounded-full orange-glass-raised flex items-center justify-center mb-3">
              <div className="relative flex items-center justify-center">
                <Lock className="w-5 h-5 text-yellow-200" />
                <KeyRound className="w-3.5 h-3.5 text-orange-100 -ml-1 mt-2" />
              </div>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(67,20,7,0.45)]">
              Selamat Datang
            </h2>
            <p className="text-xs text-orange-50/85 mt-1">
              Masuk Staf EDU SMART (Admin / Guru)
            </p>
          </div>

          {/* Segmented Role Switcher */}
          <div className="orange-glass-well p-1.5 rounded-2xl grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectRole('admin')}
              className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                selectedRole === 'admin'
                  ? 'orange-glass-raised text-yellow-200 font-bold'
                  : 'text-orange-100/85 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Admin</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectRole('guru')}
              className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                selectedRole === 'guru'
                  ? 'orange-glass-raised text-white font-bold'
                  : 'text-orange-100/85 hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>Guru</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectRole('wali_kelas')}
              className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                selectedRole === 'wali_kelas'
                  ? 'orange-glass-raised text-amber-100 font-bold'
                  : 'text-orange-100/85 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Wali Kelas</span>
            </button>
          </div>

          {/* Staff Google Sign-In Form */}
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {/* Floating Label Email Field */}
            <div className="relative">
              <label
                htmlFor="edusmart-staff-email"
                className="absolute -top-2.5 left-4 z-10 px-2 py-0.5 rounded-md bg-[#7c2d12]/95 border border-orange-200/45 backdrop-blur-md text-[11px] font-semibold text-amber-100 shadow-[0_0_12px_rgba(249,115,22,0.35)]"
              >
                {floatingEmailLabel}
              </label>
              <input
                ref={emailRef}
                id="edusmart-staff-email"
                type="email"
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  setInlineError('');
                }}
                placeholder={
                  selectedRole === 'admin'
                    ? BOOTSTRAPPED_ADMIN_EMAIL
                    : 'Kosongkan untuk pilih dari Google'
                }
                className="w-full px-4 py-3.5 rounded-2xl orange-glass-well text-sm font-medium text-white placeholder:text-orange-100/55 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
              />
            </div>

            {/* Floating Label Verification Method Field (replaces password box honestly with Google OAuth + App Check) */}
            <div className="relative">
              <span className="absolute -top-2.5 left-4 z-10 px-2 py-0.5 rounded-md bg-[#7c2d12]/95 border border-orange-200/45 backdrop-blur-md text-[11px] font-semibold text-amber-100 shadow-[0_0_12px_rgba(249,115,22,0.35)]">
                Verifikasi Keamanan
              </span>
              <div className="w-full px-4 py-3.5 rounded-2xl orange-glass-well flex items-center justify-between gap-2 text-xs text-orange-50">
                <span className="truncate font-medium">
                  OAuth Google Terdaftar (Kecuali Admin)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAppCheckModal();
                  }}
                  title="Periksa Status App Check"
                  className="text-amber-200 hover:text-white font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span className="text-[11px]">App Check</span>
                </button>
              </div>
            </div>

            {/* Remember Email & Access Policy Help */}
            <div className="flex items-center justify-between text-xs px-1">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-orange-50 font-medium">
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                  className="w-4 h-4 rounded accent-orange-400 cursor-pointer"
                />
                <span>Ingat saya</span>
              </label>

              <button
                type="button"
                onClick={() => setShowAccessHelp((prev) => !prev)}
                className="text-amber-200 hover:text-white font-semibold transition-colors"
              >
                Kebijakan Akses?
              </button>
            </div>

            {showAccessHelp && (
              <div className="orange-glass-well rounded-2xl p-3 text-[11px] text-orange-50 flex items-start gap-2 leading-relaxed">
                <HelpCircle className="w-4 h-4 text-amber-200 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-white block">
                    Kebijakan Akun Staf Terdaftar:
                  </span>
                  <span>
                    Hanya email Google <strong>Guru / Wali Kelas</strong> yang didaftarkan Admin pada menu{' '}
                    <em>6. Guru Mata Pelajaran</em> atau <em>Pengguna Guru & Admin</em> yang diizinkan masuk —{' '}
                    <strong>terkecuali Admin utama</strong> (<code className="font-mono text-amber-100">{BOOTSTRAPPED_ADMIN_EMAIL}</code>).
                  </span>
                </div>
              </div>
            )}

            {(inlineError || authDeniedMessage) && (
              <div className="text-xs text-rose-100 bg-rose-500/30 border border-rose-300/45 rounded-2xl px-3.5 py-2.5 font-medium flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-200 shrink-0 mt-0.5" />
                <span>{inlineError || authDeniedMessage}</span>
              </div>
            )}

            {/* Primary 3D Glossy Orange Login Button */}
            <button
              type="submit"
              disabled={signingIn}
              className="w-full py-3.5 rounded-2xl orange-glass-btn text-sm font-bold tracking-wider text-white uppercase flex items-center justify-center gap-2 disabled:opacity-65"
            >
              {signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin text-yellow-200" />
              ) : (
                <LogIn className="w-4 h-4 text-yellow-200" />
              )}
              <span>{signingIn ? 'MEMVERIFIKASI...' : roleButtonLabel}</span>
            </button>
          </form>

          {/* Bottom Quick Account Picker matching screenshot */}
          <div className="pt-1 space-y-3">
            <div className="flex items-center justify-center gap-3">
              <span className="text-xs text-orange-50/85 font-medium">
                Pilih akun terdaftar?
              </span>
              <button
                type="button"
                onClick={() => {
                  sound.playTick();
                  setShowQuickAccounts((prev) => !prev);
                }}
                title="Tampilkan pintasan akun staf"
                aria-label="Tampilkan pintasan akun staf"
                className="w-9 h-9 rounded-full orange-glass-btn text-white flex items-center justify-center"
              >
                {showQuickAccounts ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </button>
            </div>

            {showQuickAccounts && (
              <div className="orange-glass-well rounded-2xl p-3 space-y-1.5">
                <button
                  type="button"
                  onClick={handleQuickFillAdmin}
                  className="w-full p-2.5 rounded-xl bg-orange-400/15 hover:bg-orange-400/25 border border-orange-200/30 transition-all flex items-center justify-between text-left"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      Admin Utama Sekolah
                    </div>
                    <div className="text-[11px] font-mono text-amber-100 truncate">
                      {BOOTSTRAPPED_ADMIN_EMAIL}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-200 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickSelectStaff('guru')}
                  className="w-full p-2.5 rounded-xl bg-orange-400/15 hover:bg-orange-400/25 border border-orange-200/30 transition-all flex items-center justify-between text-left"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      Guru Mata Pelajaran Terdaftar
                    </div>
                    <div className="text-[11px] text-amber-100/90 truncate">
                      Masukkan email terdaftar atau pilih dari popup Google
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-200 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickSelectStaff('wali_kelas')}
                  className="w-full p-2.5 rounded-xl bg-orange-400/15 hover:bg-orange-400/25 border border-orange-200/30 transition-all flex items-center justify-between text-left"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      Wali Kelas Terdaftar
                    </div>
                    <div className="text-[11px] text-amber-100/90 truncate">
                      Akses leger kelas & cetak rapor resmi
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-200 shrink-0" />
                </button>
              </div>
            )}

            {/* 3 Circular Quick Role Buttons */}
            <div className="flex items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={handleQuickFillAdmin}
                title="Pilih & Isi Email Admin Utama"
                aria-label="Pilih Admin"
                className="w-9 h-9 rounded-full orange-glass-btn text-yellow-200 font-bold text-xs flex items-center justify-center"
              >
                <Shield className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickSelectStaff('guru')}
                title="Pilih Masuk Guru Mapel"
                aria-label="Pilih Guru"
                className="w-9 h-9 rounded-full orange-glass-btn text-white font-bold text-xs flex items-center justify-center"
              >
                <GraduationCap className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickSelectStaff('wali_kelas')}
                title="Pilih Masuk Wali Kelas"
                aria-label="Pilih Wali Kelas"
                className="w-9 h-9 rounded-full orange-glass-btn text-amber-100 font-bold text-xs flex items-center justify-center"
              >
                <UserCheck className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
