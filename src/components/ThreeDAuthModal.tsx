/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  linkWithCredential,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updatePassword,
} from 'firebase/auth';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import { Student, TeacherAccount } from '../types';
import { auth } from '../firebase';
import { useFirestoreSync } from '../context/FirestoreSyncContext';
import { sanitizeImageUrl } from '../utils/googleDrive';
import {
  X,
  GraduationCap,
  UserCheck,
  LogOut,
  LogIn,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  Shield,
  Lock,
  Eye,
  EyeOff,
  Plus,
  Minus,
  ChevronRight,
  HelpCircle,
  Loader2,
  Mail,
} from 'lucide-react';

interface ThreeDAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLoggedIn: boolean;
  currentRole: 'guru' | 'siswa';
  currentUser: {
    name: string;
    idNumber: string;
    role: 'guru' | 'siswa';
    school: string;
    avatar: string;
  };
  teachers?: TeacherAccount[];
  students?: Student[];
  isActualAdmin?: boolean;
  onResolveLoginIdentifier?: (rawInput: string, role: 'admin' | 'guru' | 'siswa') => string;
  onUpdateOwnStaffUsername?: (newNipOrUsername: string) => Promise<void> | void;
  onAfterLogout?: () => void;
}

const REMEMBER_STORAGE_KEY = 'edumerdeka_remembered_user';

export const ThreeDAuthModal: React.FC<ThreeDAuthModalProps> = ({
  isOpen,
  onClose,
  isLoggedIn,
  currentRole,
  currentUser,
  teachers = [],
  students = [],
  isActualAdmin = false,
  onResolveLoginIdentifier,
  onUpdateOwnStaffUsername,
  onAfterLogout,
}) => {
  const {
    firebaseUser,
    signingIn,
    bootstrapping,
    authDeniedMessage,
    clearAuthDeniedMessage,
    signInWithGoogle,
    signOutCloud,
  } = useFirestoreSync();

  const [selectedRole, setSelectedRole] = useState<'admin' | 'guru' | 'siswa'>('guru');
  const [authMode, setAuthMode] = useState<'login' | 'logout'>(isLoggedIn ? 'logout' : 'login');

  // Username (NIP/NISN) or Email hint & password (memory-only, never persisted)
  const [idInput, setIdInput] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [passwordInput, setPasswordInput] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showQuickAccounts, setShowQuickAccounts] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  // Active session: Change Username (NIP) & Change Password (memory-only)
  const [showChangePasswordPanel, setShowChangePasswordPanel] = useState(false);
  const [showEditUsernamePanel, setShowEditUsernamePanel] = useState(false);
  const [newUsernameInput, setNewUsernameInput] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const clearCredentialForms = () => {
    setPasswordInput('');
    setCurrentPassInput('');
    setNewPassInput('');
    setConfirmPassInput('');
    setShowPassword(false);
    setShowCurrentPass(false);
    setShowNewPass(false);
  };

  useEffect(() => {
    if (!isOpen) {
      clearCredentialForms();
      setShowChangePasswordPanel(false);
      setShowEditUsernamePanel(false);
      return;
    }
    setSelectedRole(currentRole === 'guru' ? 'admin' : 'siswa');
    setAuthMode(isLoggedIn ? 'logout' : 'login');
    setAvatarError(false);
    setErrorMsg('');
    setInfoMsg('');
    setNewUsernameInput(
      currentUser.idNumber && currentUser.idNumber !== '-'
        ? currentUser.idNumber.replace(/\s+/g, '')
        : ''
    );
  }, [isOpen, currentRole, isLoggedIn, currentUser.idNumber]);

  const handleSelectEmailHint = (role: 'admin' | 'guru' | 'siswa', identifierHint: string) => {
    sound.playTick();
    setSelectedRole(role);
    if (identifierHint) {
      setIdInput(identifierHint);
    }
    setPasswordInput('');
    setErrorMsg('');
    setInfoMsg('');
    setShowQuickAccounts(false);
  };

  const resolveEmailHint = (rawInput: string): string => {
    const trimmed = rawInput.trim().toLowerCase();
    if (!trimmed) return '';
    if (trimmed.includes('@')) return trimmed;

    if (onResolveLoginIdentifier) {
      const resolved = onResolveLoginIdentifier(rawInput, selectedRole);
      if (resolved && resolved.includes('@')) {
        return resolved.trim().toLowerCase();
      }
    }

    const compact = trimmed.replace(/\s+/g, '');
    if (selectedRole === 'siswa') {
      const matchedStudent = students.find(
        (s) =>
          s.nisn.replace(/\s+/g, '').toLowerCase() === compact ||
          (s.username || '').replace(/\s+/g, '').toLowerCase() === compact ||
          (s.email || '').toLowerCase() === trimmed
      );
      return (matchedStudent?.email || '').trim().toLowerCase();
    }

    const matchedTeacher = teachers.find(
      (t) =>
        t.nip.replace(/\s+/g, '').toLowerCase() === compact ||
        (t.username || '').replace(/\s+/g, '').toLowerCase() === compact ||
        t.email.toLowerCase() === trimmed
    );
    return (matchedTeacher?.email || '').trim().toLowerCase();
  };

  const persistIdentifierIfRemembered = (identifier: string) => {
    try {
      if (rememberMe && identifier) {
        localStorage.setItem(REMEMBER_STORAGE_KEY, identifier);
      } else {
        localStorage.removeItem(REMEMBER_STORAGE_KEY);
      }
    } catch {
      // Abaikan kegagalan kuota penyimpanan browser
    }
  };

  const handleGoogleLogin = async () => {
    sound.playTick();
    clearAuthDeniedMessage();
    setErrorMsg('');
    setInfoMsg('');
    const resolvedHint = resolveEmailHint(idInput);
    persistIdentifierIfRemembered(idInput.trim() || resolvedHint);

    try {
      await signInWithGoogle(resolvedHint || undefined);
      setPasswordInput('');
      sound.playCorrect();
      confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
      onClose();
    } catch (err) {
      sound.playWrong();
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Login Google dibatalkan atau akun belum terdaftar.'
      );
    }
  };

  const handleSubmitEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthDeniedMessage();
    setErrorMsg('');
    setInfoMsg('');

    const resolvedEmail = resolveEmailHint(idInput);
    const enteredPass = passwordInput;

    if (!resolvedEmail || !resolvedEmail.includes('@')) {
      setErrorMsg(
        selectedRole === 'siswa'
          ? 'NISN / Username / Email siswa belum terdaftar. Gunakan email terdaftar atau Masuk Google.'
          : 'Username atau Email tidak ditemukan. Pastikan akun sudah terdaftar oleh Admin atau gunakan Masuk Google.'
      );
      sound.playWrong();
      return;
    }

    if (!enteredPass) {
      setErrorMsg('Password wajib diisi untuk masuk.');
      sound.playWrong();
      return;
    }

    persistIdentifierIfRemembered(idInput.trim() || resolvedEmail);
    setSubmittingEmail(true);

    try {
      await signInWithEmailAndPassword(auth, resolvedEmail, enteredPass);
      setPasswordInput('');
      sound.playCorrect();
      confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
      onClose();
    } catch (err: unknown) {
      sound.playWrong();
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('Username / Email atau password tidak sesuai di Firebase Authentication.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Terlalu banyak percobaan login. Silakan tunggu beberapa menit atau reset password.');
      } else if (code === 'auth/invalid-email') {
        setErrorMsg('Format alamat email tidak valid.');
      } else {
        setErrorMsg('Gagal masuk dengan Username/Email & password. Anda juga dapat masuk menggunakan Google.');
      }
    } finally {
      setSubmittingEmail(false);
    }
  };

  const handleSendPasswordReset = async (targetEmailOverride?: string) => {
    clearAuthDeniedMessage();
    setErrorMsg('');
    setInfoMsg('');
    const resolvedEmail = targetEmailOverride || resolveEmailHint(idInput);
    if (!resolvedEmail || !resolvedEmail.includes('@')) {
      setErrorMsg('Isi Username atau alamat email terdaftar Anda terlebih dahulu untuk mengirim tautan reset password.');
      sound.playWrong();
      return;
    }
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, resolvedEmail);
      sound.playCorrect();
      setInfoMsg(`Tautan ubah/reset password dikirim ke ${resolvedEmail}. Periksa kotak masuk atau folder spam.`);
      setShowForgotHelp(false);
    } catch {
      sound.playWrong();
      setErrorMsg('Tidak dapat mengirim email reset password. Pastikan email terdaftar di Firebase Authentication.');
    } finally {
      setSendingReset(false);
    }
  };

  const handleSaveOwnUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateOwnStaffUsername) return;
    setErrorMsg('');
    setInfoMsg('');
    const cleaned = newUsernameInput.trim();
    if (cleaned.replace(/\s+/g, '').length < 4) {
      setErrorMsg('Username minimal 4 karakter.');
      sound.playWrong();
      return;
    }
    setSavingUsername(true);
    try {
      await onUpdateOwnStaffUsername(cleaned);
      sound.playCorrect();
      setInfoMsg(`Username berhasil diperbarui menjadi ${cleaned.replace(/\s+/g, '')}.`);
      setShowEditUsernamePanel(false);
    } catch (err) {
      sound.playWrong();
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui Username.');
    } finally {
      setSavingUsername(false);
    }
  };

  const handleUpdateOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const activeFirebaseUser = auth.currentUser || firebaseUser;
    const activeEmail = activeFirebaseUser?.email || '';
    if (!activeFirebaseUser || !activeEmail) {
      setErrorMsg('Sesi Firebase Authentication tidak ditemukan. Silakan masuk ulang.');
      sound.playWrong();
      return;
    }

    const hasPasswordProvider = Boolean(
      activeFirebaseUser.providerData?.some((p) => p.providerId === 'password')
    );

    if (hasPasswordProvider && !currentPassInput) {
      setErrorMsg('Masukkan password saat ini terlebih dahulu.');
      sound.playWrong();
      return;
    }

    if (newPassInput.length < 8) {
      setErrorMsg('Password baru minimal harus terdiri dari 8 karakter.');
      sound.playWrong();
      return;
    }

    if (newPassInput !== confirmPassInput) {
      setErrorMsg('Konfirmasi password baru tidak cocok.');
      sound.playWrong();
      return;
    }

    setUpdatingPassword(true);
    try {
      if (hasPasswordProvider) {
        const cred = EmailAuthProvider.credential(activeEmail, currentPassInput);
        await reauthenticateWithCredential(activeFirebaseUser, cred);
        await updatePassword(activeFirebaseUser, newPassInput);
      } else {
        const cred = EmailAuthProvider.credential(activeEmail, newPassInput);
        await linkWithCredential(activeFirebaseUser, cred);
      }

      clearCredentialForms();
      setShowChangePasswordPanel(false);
      sound.playCorrect();
      setInfoMsg(
        'Password berhasil diperbarui! Anda dapat login menggunakan Username & password baru.'
      );
    } catch (err: unknown) {
      sound.playWrong();
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setErrorMsg('Password saat ini tidak sesuai.');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('Password baru terlalu lemah. Gunakan kombinasi huruf dan angka minimal 8 karakter.');
      } else if (code === 'auth/requires-recent-login') {
        setErrorMsg(
          'Demi keamanan, sesi perlu verifikasi ulang. Silakan Logout lalu masuk lagi atau klik Kirim Link Reset Password ke Email.'
        );
      } else if (code === 'auth/provider-already-linked') {
        setErrorMsg(
          'Password sudah tertaut pada akun ini. Silakan isi Password Saat Ini atau gunakan Kirim Link Reset Password ke Email.'
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Gagal memperbarui password di Firebase Authentication.'
        );
      }
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleExecuteLogout = async () => {
    sound.playTick();
    clearCredentialForms();
    setShowChangePasswordPanel(false);
    setShowEditUsernamePanel(false);
    setErrorMsg('');
    setInfoMsg('');
    await signOutCloud();
    onAfterLogout?.();
    setAuthMode('login');
  };

  if (!isOpen) return null;

  const userInitials = (currentUser.name || 'EM')
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  const safeAvatarUrl = sanitizeImageUrl(currentUser.avatar);
  const busy =
    signingIn ||
    bootstrapping ||
    submittingEmail ||
    sendingReset ||
    updatingPassword ||
    savingUsername;
  const activeError = errorMsg || authDeniedMessage || '';
  const hasPasswordProvider = Boolean(
    (auth.currentUser || firebaseUser)?.providerData?.some((p) => p.providerId === 'password')
  );
  const normalizedIdDisplay =
    currentUser.idNumber && currentUser.idNumber !== '-'
      ? currentUser.idNumber.replace(/\s+/g, '')
      : '-';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="orange-glass-surface rounded-[28px] max-w-md w-full p-6 sm:p-8 relative my-auto">
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={() => {
            clearCredentialForms();
            onClose();
          }}
          aria-label="Tutup Jendela Masuk"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full orange-glass-btn text-orange-50 hover:text-white flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        {authMode === 'login' ? (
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
                Masuk ke akun EduMerdeka SMP Fase D
              </p>
            </div>

            {/* Compact Segmented Role Switcher */}
            <div className="orange-glass-well p-1.5 rounded-2xl grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sound.playTick();
                  setSelectedRole('admin');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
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
                onClick={() => {
                  sound.playTick();
                  setSelectedRole('guru');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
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
                onClick={() => {
                  sound.playTick();
                  setSelectedRole('siswa');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                  selectedRole === 'siswa'
                    ? 'orange-glass-raised text-amber-100 font-bold'
                    : 'text-orange-100/85 hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Siswa</span>
              </button>
            </div>

            {/* Primary Google Authentication Button */}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleLogin()}
              className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-orange-50 text-slate-900 text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 shadow-lg transition-all disabled:opacity-60"
            >
              {signingIn || bootstrapping ? (
                <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>
                Masuk Google ({selectedRole === 'admin' ? 'Admin' : selectedRole === 'guru' ? 'Guru' : 'Siswa'})
              </span>
            </button>

            <div className="flex items-center gap-2 text-[11px] text-orange-100/70">
              <span className="h-px flex-1 bg-orange-200/25" />
              <span>
                {selectedRole === 'siswa'
                  ? 'atau dengan NISN / Email & Password'
                  : 'atau dengan Username & Password'}
              </span>
              <span className="h-px flex-1 bg-orange-200/25" />
            </div>

            {/* Username / Email & Password Firebase Auth Form */}
            <form onSubmit={(e) => void handleSubmitEmailLogin(e)} className="space-y-4 pt-1">
              {/* Username / Email Field */}
              <div className="relative">
                <label
                  htmlFor="edumerdeka-login-id"
                  className="absolute -top-2.5 left-4 z-10 px-2 py-0.5 rounded-md bg-[#7c2d12]/95 border border-orange-200/45 backdrop-blur-md text-[11px] font-semibold text-amber-100 shadow-[0_0_12px_rgba(249,115,22,0.35)]"
                >
                  {selectedRole === 'siswa'
                    ? 'Username / NISN / Email Siswa'
                    : selectedRole === 'admin'
                    ? 'Username Admin / Email'
                    : 'Username Guru / Wali Kelas / Email'}
                </label>
                <input
                  id="edumerdeka-login-id"
                  type="text"
                  autoComplete="username"
                  value={idInput}
                  onChange={(e) => {
                    setIdInput(e.target.value);
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  placeholder={
                    selectedRole === 'siswa'
                      ? '0089123401 atau email siswa'
                      : 'Masukkan Username atau Email'
                  }
                  required
                  className="w-full px-4 py-3.5 rounded-2xl orange-glass-well text-sm font-medium text-white placeholder:text-orange-100/55 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                />
              </div>

              {/* Password Field */}
              <div className="relative">
                <label
                  htmlFor="edumerdeka-login-pass"
                  className="absolute -top-2.5 left-4 z-10 px-2 py-0.5 rounded-md bg-[#7c2d12]/95 border border-orange-200/45 backdrop-blur-md text-[11px] font-semibold text-amber-100 shadow-[0_0_12px_rgba(249,115,22,0.35)]"
                >
                  Password
                </label>
                <input
                  id="edumerdeka-login-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="••••••••"
                  required
                  className="w-full px-4 py-3.5 pr-11 rounded-2xl orange-glass-well text-sm font-medium text-white placeholder:text-orange-100/55 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-amber-200 hover:text-white rounded-lg transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Remember email hint & Forgot password */}
              <div className="flex items-center justify-between text-xs px-1">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none text-orange-50 font-medium">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-orange-400 cursor-pointer"
                  />
                  <span>Ingat Username / Email</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowForgotHelp((prev) => !prev)}
                  className="text-amber-200 hover:text-white font-semibold transition-colors"
                >
                  Lupa Password?
                </button>
              </div>

              {/* Password Reset Action Panel (no default passwords exposed) */}
              {showForgotHelp && (
                <div className="orange-glass-well rounded-2xl p-3.5 text-[11px] text-orange-50 space-y-2">
                  <div className="flex items-start gap-2">
                    <HelpCircle className="w-4 h-4 text-amber-200 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Kredensial dikelola melalui Firebase Authentication. Kirim tautan pengaturan
                      ulang kata sandi ke email terdaftar Anda atau gunakan tombol Masuk Google.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSendPasswordReset()}
                    className="w-full py-2 px-3 rounded-xl orange-glass-btn text-xs font-bold text-amber-100 flex items-center justify-center gap-1.5"
                  >
                    {sendingReset ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Mail className="w-3.5 h-3.5" />
                    )}
                    <span>Kirim Email Reset Password</span>
                  </button>
                </div>
              )}

              {infoMsg && (
                <div className="text-xs text-emerald-100 bg-emerald-500/25 border border-emerald-300/45 rounded-2xl px-3.5 py-2.5 font-medium">
                  {infoMsg}
                </div>
              )}

              {activeError && (
                <div className="text-xs text-rose-100 bg-rose-500/30 border border-rose-300/45 rounded-2xl px-3.5 py-2.5 font-medium">
                  {activeError}
                </div>
              )}

              {/* Primary Email Submit Button */}
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 rounded-2xl orange-glass-btn text-sm font-bold tracking-wider text-white uppercase flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submittingEmail ? (
                  <Loader2 className="w-4 h-4 animate-spin text-yellow-200" />
                ) : (
                  <LogIn className="w-4 h-4 text-yellow-200" />
                )}
                <span>
                  Masuk {selectedRole === 'admin' ? 'Admin' : selectedRole === 'guru' ? 'Guru' : 'Siswa'}
                </span>
              </button>
            </form>

            {/* Quick Registered Email Hint Picker (Never stores or reveals passwords) */}
            <div className="pt-1 space-y-3">
              <div className="flex items-center justify-center gap-3">
                <span className="text-xs text-orange-50/85 font-medium">
                  Pilih email akun terdaftar?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sound.playTick();
                    setShowQuickAccounts((prev) => !prev);
                  }}
                  title="Tampilkan email akun terdaftar"
                  aria-label="Tampilkan email akun terdaftar"
                  className="w-9 h-9 rounded-full orange-glass-btn text-white flex items-center justify-center"
                >
                  {showQuickAccounts ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
              </div>

              {showQuickAccounts && (
                <div className="orange-glass-well rounded-2xl p-3 space-y-1.5 max-h-40 overflow-y-auto">
                  {selectedRole === 'admin' &&
                    teachers
                      .filter((t) => t.role === 'Admin' || t.role === 'Administrator')
                      .map((adm) => {
                        const userHint = adm.username || adm.email.split('@')[0] || adm.email;
                        return (
                          <button
                            key={adm.id}
                            type="button"
                            onClick={() => handleSelectEmailHint('admin', userHint)}
                            className="w-full p-2.5 rounded-xl bg-orange-400/15 hover:bg-orange-400/25 border border-orange-200/30 transition-all flex items-center justify-between text-left"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {adm.name} ({adm.role})
                              </div>
                              <div className="text-[11px] font-mono text-amber-100 truncate">
                                Username: {userHint} · {adm.email}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-amber-200 shrink-0" />
                          </button>
                        );
                      })}

                  {selectedRole === 'guru' &&
                    teachers.map((t, idx) => {
                      const userHint = t.username || t.email.split('@')[0] || t.email;
                      return (
                        <button
                          key={t.id || idx}
                          type="button"
                          onClick={() => handleSelectEmailHint('guru', userHint)}
                          className="w-full p-2.5 rounded-xl bg-orange-400/15 hover:bg-orange-400/25 border border-orange-200/30 transition-all flex items-center justify-between text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {t.name} ({t.role})
                            </div>
                            <div className="text-[11px] font-mono text-amber-100 truncate">
                              Username: {userHint} · {t.email}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-amber-200 shrink-0" />
                        </button>
                      );
                    })}

                  {selectedRole === 'siswa' &&
                    students.map((s, idx) => (
                      <button
                        key={s.id || idx}
                        type="button"
                        onClick={() => handleSelectEmailHint('siswa', s.nisn || s.email || '')}
                        className="w-full p-2.5 rounded-xl bg-orange-400/15 hover:bg-orange-400/25 border border-orange-200/30 transition-all flex items-center justify-between text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {s.name}
                          </div>
                          <div className="text-[11px] font-mono text-amber-100 truncate">
                            NISN: {s.nisn} {s.email ? `· ${s.email}` : ''}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-amber-200 shrink-0" />
                      </button>
                    ))}
                </div>
              )}

              {/* 3 Compact Role Hint Buttons (Identifier hint only, zero passwords) */}
              <div className="flex items-center justify-center gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    const admin = teachers.find(
                      (t) => t.role === 'Admin' || t.role === 'Administrator'
                    );
                    const hint = admin?.username || admin?.email?.split('@')[0] || admin?.email || '';
                    handleSelectEmailHint('admin', hint);
                  }}
                  title="Pilih Mode Admin"
                  className="w-9 h-9 rounded-full orange-glass-btn text-yellow-200 font-bold text-xs flex items-center justify-center"
                >
                  <Shield className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const guru = teachers[0];
                    const hint = guru?.username || guru?.email?.split('@')[0] || guru?.email || '';
                    handleSelectEmailHint('guru', hint);
                  }}
                  title="Pilih Mode Guru"
                  className="w-9 h-9 rounded-full orange-glass-btn text-white font-bold text-xs flex items-center justify-center"
                >
                  <GraduationCap className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSelectEmailHint('siswa', students[0]?.nisn || students[0]?.email || '')
                  }
                  title="Pilih Mode Siswa"
                  className="w-9 h-9 rounded-full orange-glass-btn text-amber-100 font-bold text-xs flex items-center justify-center"
                >
                  <UserCheck className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Active Firebase Authenticated Session / Account & Password Management Panel */
          <div className="space-y-4 pt-1">
            <div className="flex flex-col items-center text-center">
              <div className="w-18 h-18 rounded-full orange-glass-raised p-1.5 flex items-center justify-center mb-3">
                {!safeAvatarUrl || avatarError ? (
                  <div className="w-full h-full rounded-full bg-orange-950 text-yellow-200 flex items-center justify-center text-lg font-bold">
                    {userInitials}
                  </div>
                ) : (
                  <img
                    src={safeAvatarUrl}
                    alt={currentUser.name}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-full h-full rounded-full object-cover"
                  />
                )}
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>Sesi Aktif · {currentUser.role === 'guru' ? 'Mode Guru / Admin' : 'Mode Siswa'}</span>
              </div>
              <h2 className="text-xl font-bold text-white mt-1">
                {currentUser.name}
              </h2>
              <p className="text-xs text-amber-100/95 mt-0.5 font-mono tabular-nums">
                {currentUser.role === 'guru'
                  ? `Username: ${normalizedIdDisplay}`
                  : `NISN: ${normalizedIdDisplay}`}
              </p>
              <p className="text-[11px] text-orange-100/80 mt-0.5">
                {(auth.currentUser || firebaseUser)?.email || '-'} · {currentUser.school}
              </p>
            </div>

            {infoMsg && (
              <div className="text-xs text-emerald-100 bg-emerald-500/25 border border-emerald-300/45 rounded-2xl px-3.5 py-2.5 font-medium">
                {infoMsg}
              </div>
            )}

            {activeError && (
              <div className="text-xs text-rose-100 bg-rose-500/30 border border-rose-300/45 rounded-2xl px-3.5 py-2.5 font-medium">
                {activeError}
              </div>
            )}

            {/* Quick Account Security Action Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sound.playTick();
                  setErrorMsg('');
                  setInfoMsg('');
                  setShowEditUsernamePanel(false);
                  setShowChangePasswordPanel((prev) => !prev);
                }}
                className={`py-2.5 px-3.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  showChangePasswordPanel
                    ? 'orange-glass-raised text-yellow-200'
                    : 'orange-glass-btn text-white'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-200" />
                <span>{hasPasswordProvider ? 'Ubah Password' : 'Atur Password'}</span>
              </button>

              {isActualAdmin && onUpdateOwnStaffUsername ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playTick();
                    setErrorMsg('');
                    setInfoMsg('');
                    setShowChangePasswordPanel(false);
                    setShowEditUsernamePanel((prev) => !prev);
                  }}
                  className={`py-2.5 px-3.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    showEditUsernamePanel
                      ? 'orange-glass-raised text-yellow-200'
                      : 'orange-glass-btn text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-200" />
                  <span>Ubah Username</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleSendPasswordReset((auth.currentUser || firebaseUser)?.email || '')
                  }
                  className="py-2.5 px-3.5 rounded-2xl orange-glass-btn text-xs font-bold text-amber-100 flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {sendingReset ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Mail className="w-3.5 h-3.5 text-amber-200" />
                  )}
                  <span>Email Reset Password</span>
                </button>
              )}
            </div>

            {/* Expandable Edit Username Panel (Admin) */}
            {showEditUsernamePanel && isActualAdmin && onUpdateOwnStaffUsername && (
              <form
                onSubmit={(e) => void handleSaveOwnUsername(e)}
                className="orange-glass-well rounded-2xl p-4 space-y-3 text-xs"
              >
                <div className="font-bold text-amber-100 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <span>Ubah Username Administrator</span>
                </div>
                <input
                  type="text"
                  value={newUsernameInput}
                  onChange={(e) => setNewUsernameInput(e.target.value)}
                  placeholder="Masukkan Username baru (contoh: admin)"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/25 border border-orange-200/30 text-white font-mono placeholder:text-orange-100/50 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditUsernamePanel(false)}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-orange-100 font-semibold"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2 px-3 rounded-xl orange-glass-btn font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {savingUsername ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    )}
                    <span>Simpan Username</span>
                  </button>
                </div>
              </form>
            )}

            {/* Expandable Change / Set Password Panel */}
            {showChangePasswordPanel && (
              <form
                onSubmit={(e) => void handleUpdateOwnPassword(e)}
                className="orange-glass-well rounded-2xl p-4 space-y-3 text-xs"
              >
                <div className="font-bold text-amber-100 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-amber-300" />
                  <span>{hasPasswordProvider ? 'Ubah Password Akun' : 'Atur Password Akun'}</span>
                </div>
                <p className="text-[11px] text-orange-100/85 leading-relaxed">
                  {hasPasswordProvider
                    ? 'Masukkan password lama Anda, lalu tetapkan password baru minimal 8 karakter.'
                    : 'Akun Anda terhubung lewat Google. Tetapkan password baru agar bisa masuk menggunakan Username & Password.'}
                </p>

                {hasPasswordProvider && (
                  <div className="relative">
                    <input
                      type={showCurrentPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={currentPassInput}
                      onChange={(e) => setCurrentPassInput(e.target.value)}
                      placeholder="Password saat ini"
                      required
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-black/25 border border-orange-200/30 text-white placeholder:text-orange-100/50 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPass((p) => !p)}
                      aria-label="Lihat password saat ini"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-amber-200 hover:text-white"
                    >
                      {showCurrentPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}

                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassInput}
                    onChange={(e) => setNewPassInput(e.target.value)}
                    placeholder="Password baru (min. 8 karakter)"
                    required
                    minLength={8}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-black/25 border border-orange-200/30 text-white placeholder:text-orange-100/50 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((p) => !p)}
                    aria-label="Lihat password baru"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-amber-200 hover:text-white"
                  >
                    {showNewPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <input
                  type={showNewPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  placeholder="Konfirmasi password baru"
                  required
                  minLength={8}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/25 border border-orange-200/30 text-white placeholder:text-orange-100/50 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                />

                <div className="flex flex-wrap gap-2 pt-0.5">
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2.5 px-3 rounded-xl orange-glass-btn font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {updatingPassword ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="w-3.5 h-3.5 text-amber-200" />
                    )}
                    <span>Simpan Password Baru</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleSendPasswordReset((auth.currentUser || firebaseUser)?.email || '')
                    }
                    className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-amber-100 font-semibold flex items-center gap-1.5 disabled:opacity-60"
                    title="Kirim link reset password ke email Anda"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Reset via Email</span>
                  </button>
                </div>
              </form>
            )}

            <div className="orange-glass-well rounded-2xl p-3 text-[11px] text-orange-50/90 leading-relaxed text-center">
              {currentUser.role === 'guru' && !isActualAdmin
                ? 'Sesi Guru & Wali Kelas dikelola aman oleh Firebase Authentication. Perubahan akun dikelola Administrator di Menu Setting.'
                : 'Sesi & kata sandi dikelola aman oleh Firebase Authentication. Data Cloud Firestore tetap tersimpan saat logout.'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  clearCredentialForms();
                  setErrorMsg('');
                  setInfoMsg('');
                  setAuthMode('login');
                }}
                className="py-3 px-4 rounded-2xl orange-glass-btn text-xs font-bold text-white flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 text-amber-200" />
                <span>Ganti Akun Lain</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExecuteLogout()}
                className="py-3 px-4 rounded-2xl orange-glass-btn text-xs font-bold text-rose-100 hover:text-white flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 text-rose-200" />
                <span>Keluar (Logout)</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
