import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  HeartHandshake,
  ImagePlus,
  KeyRound,
  Lock,
  LogIn,
  Moon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Trophy,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { COLOR_THEMES, ThemePickerBar } from './ThemePickerBar';
import { DailyQuoteWidget } from './DailyQuoteWidget';

interface LoginPageProps {
  onLoginSuccess?: (role: UserRole) => void;
  onOpenCsvModal?: () => void;
}

function readAndCompressLogo(file: File, onDone: (dataUrl: string) => void) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    const raw = ev.target?.result as string;
    if (!raw) return;
    if (file.type === 'image/svg+xml') {
      onDone(raw);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 500 / Math.max(img.width, 1));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onDone(canvas.toDataURL('image/png', 0.92));
      } else {
        onDone(raw);
      }
    };
    img.onerror = () => onDone(raw);
    img.src = raw;
  };
  reader.readAsDataURL(file);
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const {
    currentUser,
    loginWithCredentials,
    signInWithGoogle,
    schoolSettings,
    updateSchoolSettings,
    darkMode,
    setDarkMode,
    colorTheme,
    setColorTheme,
    accounts,
    students,
    pullAllDataFromFirestore,
  } = useApp();

  const [usernameInput, setUsernameInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logoNotice, setLogoNotice] = useState<string | null>(null);
  const [isPullingCloud, setIsPullingCloud] = useState<boolean>(false);

  // Ensure login fields are completely blank and clean on mount
  useEffect(() => {
    setUsernameInput('');
    setPasswordInput('');
    try {
      localStorage.removeItem('alazhar21_active_user');
      localStorage.removeItem('alazhar21_logged_in_user');
      localStorage.removeItem('alazhar21_remembered_credentials');
      sessionStorage.clear();
    } catch {}

    const timer = setTimeout(() => {
      setUsernameInput('');
      setPasswordInput('');
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  const activeTheme =
    COLOR_THEMES.find((t) => t.id === colorTheme) || COLOR_THEMES[0];

  const handleAdminUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readAndCompressLogo(file, (dataUrl) => {
      updateSchoolSettings({
        ...schoolSettings,
        logoAlAzharUrl: dataUrl,
      });
      setLogoNotice('Logo Sekolah berhasil diunggah dan dipasang pada halaman Login & seluruh aplikasi!');
      setTimeout(() => setLogoNotice(null), 3500);
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = loginWithCredentials(usernameInput, passwordInput);
    if (!res.success) {
      setErrorMsg(res.message);
      return;
    }
    if (res.user && onLoginSuccess) {
      onLoginSuccess(res.user.role);
    }
  };

  return (
    <div
      data-theme={colorTheme}
      className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors"
    >
      {/* Top Bar — Displays Uploaded School Logo from Admin on Top-Left */}
      <header className="flex items-center justify-between px-4 sm:px-8 py-3.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
            {schoolSettings.logoAlAzharUrl ? (
              <img
                src={schoolSettings.logoAlAzharUrl}
                alt="Logo Sekolah"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <div
                className={`w-full h-full rounded-lg bg-gradient-to-br ${activeTheme.gradientClass} flex items-center justify-center text-white font-extrabold text-xs`}
              >
                AA
              </div>
            )}
          </div>
          <div>
            <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white block leading-tight">
              Pantauan Adab, Ibadah dan Budaya Sekolah
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              {schoolSettings.schoolName || 'SMP Islam Al Azhar 21 Sukoharjo'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Privasi Data Terlindungi</span>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content — Zero School Data Exposed, Colorful & Kid-Friendly */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-8 py-6 sm:py-10 flex flex-col justify-center">
        {logoNotice && (
          <div className="mb-4 rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-3 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center justify-between shadow-xs">
            <span>✓ {logoNotice}</span>
            <button
              type="button"
              onClick={() => setLogoNotice(null)}
              className="text-emerald-700 hover:underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
          {/* LEFT COLUMN (5 cols): Secure Login Card with Uploaded School Logo */}
          <section className="lg:col-span-5 rounded-3xl border-2 border-white dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-6 sm:p-7 shadow-xl flex flex-col justify-between space-y-5">
            {/* Banner Header inside Login Card — Uses Uploaded Logo from Admin */}
            <div
              className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${activeTheme.gradientClass} p-5 text-white shadow-md`}
            >
              <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/15 pointer-events-none" />
              <div className="relative z-10 flex items-center gap-3.5">
                {/* School Logo Box on Login Card */}
                <div className="relative group w-16 h-16 rounded-2xl bg-white p-1.5 shadow-md flex items-center justify-center shrink-0 overflow-hidden">
                  {schoolSettings.logoAlAzharUrl ? (
                    <img
                      src={schoolSettings.logoAlAzharUrl}
                      alt="Logo Sekolah"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center text-emerald-800">
                      <ShieldCheck className="w-7 h-7 text-emerald-600" />
                      <span className="text-[9px] font-extrabold uppercase leading-tight mt-0.5">
                        Logo Sekolah
                      </span>
                    </div>
                  )}

                  {/* Quick Upload Overlay on Login Logo */}
                  <label
                    className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[9px] font-bold cursor-pointer p-1 text-center"
                    title="Upload / Ganti Logo Sekolah dari Admin"
                  >
                    <Upload className="w-3.5 h-3.5 mb-0.5" />
                    <span>Upload Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAdminUploadLogo}
                      className="hidden"
                    />
                  </label>
                </div>

                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    <Star className="w-3 h-3 fill-yellow-300 text-yellow-300" />
                    Assalamu’alaikum!
                  </span>
                  <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white mt-0.5 leading-snug">
                    Masuk Portal Adab, Ibadah & Budaya Sekolah
                  </h1>
                  <p className="text-xs text-white/90 mt-0.5">
                    {schoolSettings.schoolName || 'SMP Islam Al Azhar 21 Sukoharjo'}
                  </p>
                </div>
              </div>
            </div>

            {/* Unified Login Guidance */}
            <div className="rounded-2xl border border-emerald-100 dark:border-emerald-950/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Masuk dengan Akun Masing-Masing</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Cukup masukkan <strong>Username</strong> atau <strong>NIS / NISN</strong> beserta kata sandi akun Anda. Sistem mengenali peran Murid, Guru, Tim Budaya, dan Admin secara otomatis.
              </p>
            </div>

            {/* 2. Login Form (No Personal Data Displayed) */}
            <form onSubmit={handleFormSubmit} className="space-y-4" autoComplete="off">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Username / Nomor Induk
                  </label>
                  {(usernameInput || passwordInput) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUsernameInput('');
                        setPasswordInput('');
                      }}
                      className="text-[11px] text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      Hapus Isian
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    name="login_auth_id"
                    autoComplete="off"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="Username atau NIS (contoh: 4321-2627298)..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 pl-10 pr-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="login_auth_token"
                    autoComplete="new-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Masukkan kata sandi akun..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 pl-10 pr-10 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40 p-3 text-xs font-medium text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                className={`w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${activeTheme.gradientClass} px-5 py-3.5 text-sm font-extrabold text-white shadow-lg hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer`}
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk Sekarang</span>
              </button>

              <div className="relative my-2.5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase">
                  <span className="bg-white dark:bg-slate-900 px-2 text-slate-400 font-bold tracking-wider">
                    atau masuk akun terhubung
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  try {
                    await signInWithGoogle();
                    onLoginSuccess?.(currentUser?.role || UserRole.MURID);
                  } catch (err) {
                    setErrorMsg('Gagal masuk Google Firebase: ' + String(err));
                  }
                }}
                className="w-full flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-500 bg-white dark:bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Masuk Akun Google (Auth)</span>
                <span className="ml-auto text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950 px-1.5 py-0.5 rounded-full">
                  Firebase Aktif
                </span>
              </button>

              {/* Status Sinkronisasi Multi-Device Cloud Firebase Firestore */}
              <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/90 dark:border-slate-700/80 text-[11px]">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="font-semibold truncate max-w-[190px]">
                    Firebase: {accounts.length} Akun · {students.length} Siswa
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setIsPullingCloud(true);
                    try {
                      const res = await pullAllDataFromFirestore();
                      if (res.success) {
                        setLogoNotice(`Sinkronisasi Sukses: ${res.count} data terbaru dari Cloud disinkronkan ke perangkat ini!`);
                        setTimeout(() => setLogoNotice(null), 3500);
                      } else {
                        setErrorMsg('Catatan Cloud: ' + (res.error || 'Gagal sinkron'));
                      }
                    } catch (e) {
                      setErrorMsg('Gagal sinkronisasi data: ' + String(e));
                    } finally {
                      setIsPullingCloud(false);
                    }
                  }}
                  disabled={isPullingCloud}
                  className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50 shrink-0"
                  title="Perbarui data terbaru dari Cloud Firebase Firestore"
                >
                  <RefreshCw className={`w-3 h-3 ${isPullingCloud ? 'animate-spin' : ''}`} />
                  <span>{isPullingCloud ? 'Menarik...' : 'Sinkronkan Data'}</span>
                </button>
              </div>
            </form>

            {/* Privacy Notice Footer */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                Seluruh data siswa, nilai & wali kelas disembunyikan sebelum login
              </span>
            </div>
          </section>

          {/* RIGHT COLUMN (7 cols): Mutiara Hikmah Harian, Theme Customizer & Showcase */}
          <section className="lg:col-span-7 flex flex-col justify-between rounded-3xl border-2 border-white dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-6 sm:p-7 shadow-xl space-y-5">
            {/* Mutiara Hikmah Harian untuk Menginspirasi Guru, Murid & Orang Tua */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>Mutiara Hikmah Harian</span>
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Inspirasi Adab & Ibadah Pagi
                </span>
              </div>
              <DailyQuoteWidget compact={false} className="shadow-xs border border-emerald-200 dark:border-emerald-800/60" />
            </div>

            {/* Interactive 6-Theme Switcher */}
            <ThemePickerBar
              selectedTheme={colorTheme}
              onSelectTheme={setColorTheme}
            />

            {/* Live Cheerful Preview Card for Adab, Ibadah & Budaya Sekolah */}
            <div
              className={`rounded-2xl bg-gradient-to-br ${activeTheme.cardBgClass} border border-slate-200/80 dark:border-slate-800 p-5 space-y-4`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1.5 flex items-center justify-center shadow-sm shrink-0 overflow-hidden">
                    {schoolSettings.logoAlAzharUrl ? (
                      <img
                        src={schoolSettings.logoAlAzharUrl}
                        alt="Logo Sekolah"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Sparkles className="w-6 h-6 text-emerald-600" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Portal Terpadu Adab, Ibadah & Budaya Sekolah · {activeTheme.name}
                    </div>
                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      {activeTheme.cheerMessage}
                    </h4>
                  </div>
                </div>
              </div>

              {/* Bagian 1: Pilar Adab & Ibadah Harian */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-emerald-600" />
                  <span>I. Program Pantauan Adab & Ibadah Harian</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-3 border border-sky-200 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center gap-1">
                    <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                      <Sun className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Sholat 5 Waktu
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Jam Subuh & Berjamaah
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-3 border border-amber-200 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center gap-1">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Tilawah & Dhuha
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Dzikir & Puasa Sunnah
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-3 border border-rose-200 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center gap-1">
                    <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                      <HeartHandshake className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Bangun Pagi & Adab
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Tidur Cepat & Tugas Adab
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-3 border border-emerald-200 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center gap-1">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Ujian & Raport Adab
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Praktik Sholat & Laporan A4
                    </div>
                  </div>
                </div>
              </div>

              {/* Bagian 2: Fitur Budaya Sekolah */}
              <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-600" />
                  <span>II. Program Budaya Sekolah (Prestasi, Kedisiplinan & Buku Flip)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-3 border border-amber-200 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center gap-1">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Penghargaan
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Prestasi Lomba & Sertifikat
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-3 border border-rose-200 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center gap-1">
                    <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Kedisiplinan
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Pantauan Kode Tata Tertib
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-3 border border-indigo-200 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center gap-1">
                    <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <Award className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Raport Budaya
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Rekap Penghargaan & Disiplin
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-3 border border-purple-200 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center gap-1">
                    <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Buku Budaya
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Flipbook Interaktif 3D
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

      </main>
    </div>
  );
};
