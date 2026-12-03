import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  CloudOff,
  Database,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Upload,
  UserCheck,
  Users,
  X,
  HeartHandshake,
  Menu,
} from 'lucide-react';
import { AppProvider, getStudentDeviceCodes, useApp } from './context/AppContext';
import { UserRole } from './types';
import { PWAInstallButton } from './components/PWAInstallButton';
import { LoginModal } from './components/LoginModal';
import { LoginPage } from './components/LoginPage';
import { DailyChecklistView } from './components/DailyChecklistView';
import { TeacherMonitoringView } from './components/TeacherMonitoringView';
import { PracticalExamView } from './components/PracticalExamView';
import { compressImageForUpload } from './utils/imageCompressor';
import { ReportCardView } from './components/ReportCardView';
import { AnalyticsAndHistoryView } from './components/AnalyticsAndHistoryView';
import { CalendarIntegrationView } from './components/CalendarIntegrationView';
import { SecurityAndSyncView } from './components/SecurityAndSyncView';
import { AdminMasterView } from './components/AdminMasterView';
import { BudayaSekolahView, BudayaSubTab } from './components/BudayaSekolahView';
import { UnifiedRoleDashboardView } from './components/RoleDashboardsView';
import { FocusModeAlertSystem } from './components/FocusModeAlertSystem';
import { CsvUserUploadModal } from './components/CsvUserUploadModal';
import { KidFriendlyHeroBanner, ThemePickerBar } from './components/ThemePickerBar';
import { AutoUpdateManager } from './components/AutoUpdateManager';
import {
  AttendanceSubTab,
  SchoolAttendanceView,
} from './components/SchoolAttendanceView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initFloating3DEngine } from './utils/floating3dEngine';

type ActiveMenuKey =
  | 'dashboard'
  | 'absensi'
  | 'checklist'
  | 'pantauan'
  | 'ujian'
  | 'budaya'
  | 'raport'
  | 'analitik'
  | 'kalender'
  | 'keamanan'
  | 'master';

const VALID_MENU_KEYS: ActiveMenuKey[] = [
  'dashboard',
  'absensi',
  'checklist',
  'pantauan',
  'ujian',
  'budaya',
  'raport',
  'analitik',
  'kalender',
  'keamanan',
  'master',
];

const getStoredActiveMenu = (userRole?: UserRole): ActiveMenuKey => {
  try {
    // 1. Check window.location.hash first (e.g. #absensi, #master, #budaya)
    const hash = window.location.hash.replace(/^#/, '').toLowerCase().trim();
    if (hash && (VALID_MENU_KEYS as string[]).includes(hash)) {
      const menu = hash as ActiveMenuKey;
      if (menu === 'master' && userRole && userRole !== UserRole.ADMIN) {
        return 'dashboard';
      }
      if ((menu === 'pantauan' || menu === 'keamanan') && userRole === UserRole.MURID) {
        return 'checklist';
      }
      return menu;
    }

    // 2. Check localStorage
    const saved = localStorage.getItem('alazhar21_active_menu');
    if (saved && (VALID_MENU_KEYS as string[]).includes(saved)) {
      const menu = saved as ActiveMenuKey;
      if (menu === 'master' && userRole && userRole !== UserRole.ADMIN) {
        return 'dashboard';
      }
      if ((menu === 'pantauan' || menu === 'keamanan') && userRole === UserRole.MURID) {
        return 'checklist';
      }
      return menu;
    }
  } catch {}
  return 'dashboard';
};

const getStoredBudayaSubTab = (): BudayaSubTab => {
  try {
    const saved = localStorage.getItem('alazhar21_budaya_subtab');
    if (
      saved &&
      ['PENGHARGAAN', 'PELANGGARAN', 'RAPORT_BUDAYA', 'BUKU_FLIP'].includes(saved)
    ) {
      return saved as BudayaSubTab;
    }
  } catch {}
  return 'PENGHARGAAN';
};

const getStoredAttendanceSubTab = (): AttendanceSubTab | undefined => {
  try {
    const saved = localStorage.getItem('alazhar21_attendance_subtab');
    if (
      saved &&
      ['TERMINAL_SCAN', 'LAPORAN_ABSENSI', 'LOG_WA_ORTU', 'KARTU_BARCODE'].includes(saved)
    ) {
      return saved as AttendanceSubTab;
    }
  } catch {}
  return undefined;
};

const MainShell: React.FC = () => {
  const {
    currentUser,
    isLoginPageOpen,
    setIsLoginPageOpen,
    students,
    selectedStudentId,
    setSelectedStudentId,
    schoolSettings,
    updateSchoolSettings,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    focusModeEnabled,
    setFocusModeEnabled,
    focusAlerts,
    resetDismissedFocusAlerts,
    isOnline,
    darkMode,
    setDarkMode,
    colorTheme,
    setColorTheme,
    firebaseSyncStatus,
    firebaseUser,
    pullAllDataFromFirestore,
    lastSyncTime,
    syncTransportMode,
    lastSyncError,
    pendingSyncCount,
    accounts,
  } = useApp();

  const role = currentUser?.role || UserRole.MURID;

  // Persisted navigation: remembers the last page opened across refresh
  const [activeMenu, setActiveMenu] = useState<ActiveMenuKey>(() =>
    getStoredActiveMenu(currentUser?.role)
  );
  const [budayaSubTab, setBudayaSubTab] = useState<BudayaSubTab>(getStoredBudayaSubTab);
  const [attendanceSubTab, setAttendanceSubTab] = useState<
    AttendanceSubTab | undefined
  >(getStoredAttendanceSubTab);
  const [attendanceQuickTrigger, setAttendanceQuickTrigger] = useState<number>(0);
  const [violationQuickTrigger, setViolationQuickTrigger] = useState<number>(0);
  const [showStudentQrModal, setShowStudentQrModal] = useState<boolean>(false);
  const [studentQrDataUrl, setStudentQrDataUrl] = useState<string>('');

  // Sidebar visibility (Hide / Show Sidebar) & Dropdown states
  const [isSidebarHidden, setIsSidebarHidden] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [adabDropdownOpen, setAdabDropdownOpen] = useState<boolean>(true);
  const [budayaDropdownOpen, setBudayaDropdownOpen] = useState<boolean>(true);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);

  const activeStudent =
    ( currentUser?.role === UserRole.MURID && currentUser?.studentId
      ? students.find((s) => s.id === currentUser.studentId)
      : undefined ) ||
    students.find((s) => s.id === selectedStudentId) ||
    students[0];

  // Persist activeMenu and sync URL hash across page refresh
  useEffect(() => {
    try {
      localStorage.setItem('alazhar21_active_menu', activeMenu);
      if (window.location.hash !== `#${activeMenu}`) {
        window.history.replaceState(null, '', `#${activeMenu}`);
      }
    } catch {}
  }, [activeMenu]);

  // Persist subtabs across page refresh
  useEffect(() => {
    try {
      localStorage.setItem('alazhar21_budaya_subtab', budayaSubTab);
    } catch {}
  }, [budayaSubTab]);

  useEffect(() => {
    if (attendanceSubTab) {
      try {
        localStorage.setItem('alazhar21_attendance_subtab', attendanceSubTab);
      } catch {}
    }
  }, [attendanceSubTab]);

  // Handle browser Back / Forward buttons (hashchange)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '').toLowerCase().trim();
      if (hash && (VALID_MENU_KEYS as string[]).includes(hash)) {
        const nextMenu = hash as ActiveMenuKey;
        if (nextMenu === 'master' && role !== UserRole.ADMIN) return;
        if ((nextMenu === 'pantauan' || nextMenu === 'keamanan') && role === UserRole.MURID) return;
        setActiveMenu(nextMenu);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [role]);

  useEffect(() => {
    if (!activeStudent) return;
    let cancelled = false;
    const { barcode } = getStudentDeviceCodes(activeStudent);
    QRCode.toDataURL(barcode, {
      width: 240,
      margin: 1,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setStudentQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeStudent]);

  useEffect(() => {
    return initFloating3DEngine();
  }, []);

  const handleHeaderLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageForUpload(file, 'logo');
      updateSchoolSettings({
        ...schoolSettings,
        logoAlAzharUrl: url,
      });
    } catch (err) {
      console.error('Logo upload error:', err);
    }
  };

  if (isLoginPageOpen || !currentUser) {
    return (
      <>
        <LoginPage
          onLoginSuccess={() => {
            setActiveMenu('dashboard');
          }}
          onOpenCsvModal={() => setShowCsvModal(true)}
        />
        <CsvUserUploadModal
          isOpen={showCsvModal}
          onClose={() => setShowCsvModal(false)}
        />
      </>
    );
  }

  const visibleNotifications =
    role === UserRole.MURID
      ? notifications.filter(
          (n) =>
            (!n.studentId || n.studentId === activeStudent?.id) &&
            (n.targetRole === UserRole.MURID || n.targetRole === 'all')
        )
      : notifications;

  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const isAdabGroupActive = [
    'checklist',
    'ujian',
    'raport',
    'analitik',
    'kalender',
  ].includes(activeMenu);

  const isBudayaGroupActive = activeMenu === 'budaya';

  const handleSelectMenu = (menu: ActiveMenuKey) => {
    setActiveMenu(menu);
    setIsMobileSidebarOpen(false);
  };

  const handleSelectBudayaSubMenu = (subTab: BudayaSubTab) => {
    setBudayaSubTab(subTab);
    setActiveMenu('budaya');
    setBudayaDropdownOpen(true);
    setIsMobileSidebarOpen(false);
  };

  return (
    <div
      data-theme={colorTheme}
      className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors"
    >
      {/* Auto-Update Manager (Detects New Builds Without Requiring Manual Cache Clearing) */}
      <AutoUpdateManager />
      {/* =====================================================================
          TOP HEADER BAR (Displays Uploaded School Logo in Top-Left + Hide Sidebar)
          ===================================================================== */}
      {/* =====================================================================
          TOP HEADER BAR: Clean, Minimalist, Elegant & Mobile-Optimized
          ===================================================================== */}
      <header className="sticky top-0 z-30 flex items-center justify-between h-14 sm:h-16 px-3 sm:px-4 lg:px-6 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 backdrop-blur-md no-print gap-2">
        {/* Left: Sidebar Toggle + Uploaded School Logo + Brand */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Desktop Hide/Show Sidebar Button */}
          <button
            type="button"
            onClick={() => setIsSidebarHidden(!isSidebarHidden)}
            className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:border-emerald-300 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title={isSidebarHidden ? 'Tampilkan Sidebar Menu' : 'Sembunyikan Sidebar Menu'}
            aria-label="Toggle Sidebar"
          >
            {isSidebarHidden ? (
              <PanelLeftOpen className="w-4 h-4 text-emerald-600" />
            ) : (
              <PanelLeftClose className="w-4 h-4 text-emerald-600" />
            )}
          </button>

          {/* Mobile/Tablet Open Sidebar Drawer Button */}
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
            title="Buka Menu Navigasi"
            aria-label="Buka Menu"
          >
            <PanelLeftOpen className="w-4 h-4 text-emerald-600" />
          </button>

          {/* Logo Sekolah */}
          <div className="relative group shrink-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveMenu('dashboard');
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shadow-2xs overflow-hidden shrink-0"
              title="Beranda Dashboard"
            >
              {schoolSettings.logoAlAzharUrl ? (
                <img
                  src={schoolSettings.logoAlAzharUrl}
                  alt="Logo Sekolah"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <Sparkles className="w-5 h-5 text-emerald-600" />
              )}
            </a>

            {role === UserRole.ADMIN && (
              <label
                className="absolute -bottom-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
                title="Admin: Klik untuk Ganti/Upload Logo Sekolah Utama"
              >
                <Upload className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleHeaderLogoUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Clean Responsive Brand Header */}
          <div className="min-w-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveMenu('dashboard');
              }}
              className="text-xs sm:text-sm lg:text-base font-extrabold tracking-tight text-slate-900 dark:text-white block leading-tight truncate"
            >
              <span className="hidden xl:inline">Pantauan Adab, Ibadah & Budaya</span>
              <span className="hidden sm:inline xl:hidden">Pantauan Adab & Budaya</span>
              <span className="sm:hidden">Pantauan Adab</span>
            </a>
            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate leading-none mt-0.5">
              <span className="hidden md:inline">
                {schoolSettings.schoolName || 'SMP Islam Al Azhar 21 Sukoharjo'} ·{' '}
                {role === UserRole.MURID
                  ? `${activeStudent?.name.split(' ')[0]} (${activeStudent?.kelas})`
                  : currentUser?.name.split(' ')[0] || 'User'}
              </span>
              <span className="md:hidden">
                {schoolSettings.schoolName ? schoolSettings.schoolName.replace('SMP Islam ', '') : 'Al Azhar 21'}
              </span>
            </p>
          </div>
        </div>

        {/* Right: Quick Actions - Clean, Elegant & Clutter-Free */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* QUICK ACCESS FOR MURID: Checklist & QR Code Siswa */}
          {role === UserRole.MURID && (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveMenu('checklist');
                  setIsMobileSidebarOpen(false);
                  setTimeout(() => {
                    const el = document.getElementById('section-tugas-adab');
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }, 80);
                }}
                className={`inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  activeMenu === 'checklist'
                    ? 'border-emerald-700 bg-emerald-700 text-white shadow-xs'
                    : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100'
                }`}
                title="Input Checklist Adab & Ibadah Harian"
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline text-xs font-bold">Checklist</span>
              </button>

              <button
                type="button"
                onClick={() => setShowStudentQrModal(true)}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-xs font-bold text-indigo-800 dark:text-indigo-300 transition-all cursor-pointer shrink-0"
                title="Tampilkan QR Code & Barcode Siswa"
              >
                <QrCode className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline text-xs font-bold">QR Saya</span>
              </button>
            </>
          )}

          {/* QUICK ACCESS FOR GURU & ADMIN: Scanner QR Code Absen */}
          {role !== UserRole.MURID && (
            <button
              type="button"
              onClick={() => {
                setAttendanceSubTab('TERMINAL_SCAN');
                setAttendanceQuickTrigger((prev) => prev + 1);
                setActiveMenu('absensi');
                setIsMobileSidebarOpen(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeMenu === 'absensi'
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-xs'
                  : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100'
              }`}
              title="Scanner QR Code & Barcode Absensi"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline text-xs font-bold">QR Absen</span>
            </button>
          )}

          {/* QUICK ACCESS: Input Pelanggaran - Elegant icon on mobile/tablet */}
          <button
            type="button"
            onClick={() => {
              setBudayaSubTab('PELANGGARAN');
              setViolationQuickTrigger((prev) => prev + 1);
              setActiveMenu('budaya');
              setIsMobileSidebarOpen(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-2 sm:px-2.5 xl:px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer shrink-0 shadow-2xs ${
              activeMenu === 'budaya' && budayaSubTab === 'PELANGGARAN'
                ? 'border-amber-600 bg-amber-600 text-white ring-2 ring-amber-400'
                : 'border-amber-300 dark:border-amber-700/80 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white'
            }`}
            title="Input Pelanggaran Budaya Sekolah"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-white" />
            <span className="hidden xl:inline text-xs font-bold">+ Pelanggaran</span>
          </button>

          {/* MySQL Hostinger Sync Status Indicator */}
          <button
            type="button"
            onClick={async () => {
              setActiveMenu('keamanan');
              try {
                await pullAllDataFromFirestore();
              } catch {}
            }}
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-2 sm:px-2.5 rounded-xl border text-xs font-bold cursor-pointer shrink-0 transition-colors ${
              firebaseSyncStatus === 'error'
                ? 'border-rose-300 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40'
                : firebaseSyncStatus === 'syncing' || pendingSyncCount > 0
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                : firebaseSyncStatus === 'offline' || syncTransportMode === 'offline' || !isOnline
                ? 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
            }`}
            title={
              firebaseSyncStatus === 'error'
                ? `Sinkronisasi MySQL Hostinger Bermasalah (${pendingSyncCount} antrean). ${lastSyncError || 'Klik untuk periksa status.'}`
                : syncTransportMode === 'offline' || !isOnline
                ? `Mode Lokal / Preview (${pendingSyncCount} antrean lokal). ${lastSyncError || 'Klik untuk konfigurasi API MySQL Hostinger (/api.php).'}`
                : `MySQL Hostinger Terhubung (${students.length} Siswa, ${accounts.length} Akun). Terakhir disinkronkan: ${lastSyncTime || 'Otomatis'}. Klik untuk manajemen database.`
            }
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                firebaseSyncStatus === 'error'
                  ? 'bg-rose-500 animate-ping'
                  : firebaseSyncStatus === 'syncing' || pendingSyncCount > 0
                  ? 'bg-amber-500 animate-pulse'
                  : firebaseSyncStatus === 'connected'
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-slate-400'
              }`}
            />
            <Database
              className={`w-3.5 h-3.5 shrink-0 ${
                firebaseSyncStatus === 'error'
                  ? 'text-rose-600 dark:text-rose-400'
                  : firebaseSyncStatus === 'syncing' || pendingSyncCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : firebaseSyncStatus === 'connected'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500'
              }`}
            />
            <span className="hidden 2xl:inline text-[11px]">
              {firebaseSyncStatus === 'error'
                ? `MySQL Bermasalah${pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}`
                : firebaseSyncStatus === 'offline' || syncTransportMode === 'offline' || !isOnline
                ? `Lokal${pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}`
                : firebaseSyncStatus === 'syncing'
                ? 'Sinkron...'
                : pendingSyncCount > 0
                ? `Antrean (${pendingSyncCount})`
                : `MySQL (${students.length})`}
            </span>
          </button>

          {/* Theme Palette Button */}
          <button
            type="button"
            onClick={() => setShowThemePicker(!showThemePicker)}
            className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
            title="Pilih Tema Warna Aplikasi"
          >
            <Palette className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </button>

          {/* Focus Mode Button */}
          <button
            type="button"
            onClick={() => {
              const next = !focusModeEnabled;
              setFocusModeEnabled(next);
              if (next) resetDismissedFocusAlerts();
            }}
            className={`hidden 2xl:inline-flex items-center gap-1 h-9 rounded-xl border px-2.5 text-xs font-semibold cursor-pointer shrink-0 ${
              focusModeEnabled
                ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-800 text-slate-500'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Focus {focusModeEnabled ? `(${focusAlerts.length})` : 'Off'}</span>
          </button>

          <PWAInstallButton />

          {/* Notification Bell */}
          <button
            onClick={() => setShowNotifDrawer(!showNotifDrawer)}
            className="relative flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title="Notifikasi Instan & Pengingat Harian"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-mono font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Dark Mode Toggle */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Active User Badge - Elegant compact chip on tablet/desktop */}
          {role === UserRole.MURID ? (
            <div
              className="hidden md:flex items-center gap-1.5 h-9 rounded-xl bg-emerald-700 px-2.5 sm:px-3 text-xs font-semibold text-white whitespace-nowrap shrink-0 max-w-[130px] lg:max-w-[160px] shadow-2xs"
              title={`Murid/Wali: ${activeStudent?.name} (${activeStudent?.kelas})`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {activeStudent?.name.split(' ')[0]}
              </span>
            </div>
          ) : (
            <button
              onClick={() => setShowLoginModal(true)}
              className="hidden md:flex items-center gap-1.5 h-9 rounded-xl bg-slate-900 dark:bg-emerald-700 px-2.5 sm:px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-600 transition-colors whitespace-nowrap shrink-0 max-w-[130px] lg:max-w-[160px] cursor-pointer shadow-2xs"
              title={currentUser ? `${currentUser.role}: ${currentUser.name}` : 'Pilih Akun'}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {currentUser ? currentUser.name.split(' ')[0] : 'Akun'}
              </span>
            </button>
          )}

          {/* Return to Full Login Page Button */}
          <button
            onClick={() => setIsLoginPageOpen(true)}
            className="flex items-center justify-center w-9 h-9 xl:w-auto xl:px-2.5 h-9 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 dark:hover:bg-rose-950/40 dark:hover:border-rose-900 transition-colors shrink-0 cursor-pointer"
            title="Keluar ke Halaman Login"
          >
            <LogOut className="w-4 h-4 shrink-0 text-slate-500" />
            <span className="hidden xl:inline text-xs font-semibold">Keluar</span>
          </button>
        </div>
      </header>

      {/* =====================================================================
          BODY LAYOUT: COLLAPSIBLE SIDEBAR + MAIN CONTENT WORKSPACE
          ===================================================================== */}
      <div className="flex-1 flex relative">
        {/* Mobile Sidebar Backdrop */}
        {isMobileSidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden no-print"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
        )}

        {/* ===================================================================
            SIDEBAR NAVIGATION (With Hide Sidebar & Dropdowns Adab & Budaya Sekolah)
            =================================================================== */}
        <aside
          className={`no-print z-40 lg:z-20 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-all duration-200 shrink-0 ${
            isMobileSidebarOpen
              ? 'fixed inset-y-0 left-0 w-72 shadow-2xl'
              : 'hidden lg:flex'
          } ${isSidebarHidden ? 'lg:hidden' : 'lg:w-72'}`}
        >
          <div className="p-4 space-y-5 overflow-y-auto flex-1">
            {/* Sidebar Header + Uploaded School Logo + Hide Sidebar Button */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0">
                  {schoolSettings.logoAlAzharUrl ? (
                    <img
                      src={schoolSettings.logoAlAzharUrl}
                      alt="Logo Sekolah"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 truncate">
                    Navigasi Utama
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Adab, Ibadah & Budaya
                  </div>
                </div>
              </div>

              {/* Hide / Close Sidebar Button inside Sidebar */}
              <button
                type="button"
                onClick={() => {
                  if (isMobileSidebarOpen) {
                    setIsMobileSidebarOpen(false);
                  } else {
                    setIsSidebarHidden(true);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                title={isMobileSidebarOpen ? 'Tutup Menu' : 'Sembunyikan Sidebar'}
              >
                {isMobileSidebarOpen ? (
                  <>
                    <X className="w-3.5 h-3.5 text-slate-500" />
                    <span>Tutup</span>
                  </>
                ) : (
                  <>
                    <PanelLeftClose className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Hide</span>
                  </>
                )}
              </button>
            </div>

            {/* 1. DASHBOARD SESUAI PERAN AKUN (MURID / GURU / ADMIN) */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleSelectMenu('dashboard')}
                className={`sidebar-nav-btn w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                  activeMenu === 'dashboard'
                    ? role === UserRole.ADMIN
                      ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                      : role === UserRole.TIM_BUDAYA
                      ? 'bg-purple-800 text-white shadow-xs'
                      : role === UserRole.GURU
                      ? 'bg-indigo-700 text-white shadow-xs'
                      : 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>
                    {role === UserRole.ADMIN
                      ? 'Dashboard Admin'
                      : role === UserRole.TIM_BUDAYA
                      ? 'Dashboard Budaya 5S'
                      : role === UserRole.GURU
                      ? 'Dashboard Guru / Wali'
                      : 'Dashboard Murid / Wali'}
                  </span>
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    activeMenu === 'dashboard'
                      ? 'bg-white/20 text-current'
                      : role === UserRole.ADMIN
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      : role === UserRole.TIM_BUDAYA
                      ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300'
                      : role === UserRole.GURU
                      ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300'
                      : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {role === UserRole.ADMIN
                    ? 'Admin'
                    : role === UserRole.TIM_BUDAYA
                    ? 'Budaya'
                    : role === UserRole.GURU
                    ? 'Guru'
                    : 'Murid'}
                </span>
              </button>

              {/* 1B. ABSENSI KEDATANGAN, KEPULANGAN & SHOLAT (Scan Barcode/RFID/Finger khusus Guru & Admin) */}
              <button
                type="button"
                onClick={() => handleSelectMenu('absensi')}
                className={`sidebar-nav-btn w-full mt-1.5 flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                  activeMenu === 'absensi'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span className="text-left">
                    {role === UserRole.MURID
                      ? 'Rekap Absensi & Sholat'
                      : 'Absensi & Sholat (WA)'}
                  </span>
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
                    activeMenu === 'absensi'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {role === UserRole.MURID ? 'REKAP' : 'SCAN'}
                </span>
              </button>
            </div>

            {/* 2. DROPDOWN MENU: ADAB */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setAdabDropdownOpen(!adabDropdownOpen)}
                className={`sidebar-nav-btn w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                  isAdabGroupActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sun className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Adab</span>
                </span>
                {adabDropdownOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {adabDropdownOpen && (
                <div className="sidebar-submenu-enter pl-4 pr-1 py-1 space-y-1 border-l-2 border-emerald-200 dark:border-slate-800 ml-4">
                  <button
                    type="button"
                    onClick={() => handleSelectMenu('checklist')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'checklist'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Checklist</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectMenu('ujian')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'ujian'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>Ujian Sholat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectMenu('raport')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'raport'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>Raport Adab</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectMenu('analitik')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'analitik'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                    <span>Analitik</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectMenu('kalender')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'kalender'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>Kalender Keagamaan</span>
                  </button>
                </div>
              )}
            </div>

            {/* 3. DROPDOWN MENU: BUDAYA SEKOLAH */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setBudayaDropdownOpen(!budayaDropdownOpen)}
                className={`sidebar-nav-btn w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                  isBudayaGroupActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Budaya Sekolah</span>
                </span>
                {budayaDropdownOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {budayaDropdownOpen && (
                <div className="sidebar-submenu-enter pl-4 pr-1 py-1 space-y-1 border-l-2 border-amber-200 dark:border-slate-800 ml-4">
                  <button
                    type="button"
                    onClick={() => handleSelectBudayaSubMenu('PENGHARGAAN')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'budaya' && budayaSubTab === 'PENGHARGAAN'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5 shrink-0" />
                    <span>Penghargaan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectBudayaSubMenu('PELANGGARAN')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'budaya' && budayaSubTab === 'PELANGGARAN'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>Pelanggaran</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectBudayaSubMenu('RAPORT_BUDAYA')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'budaya' && budayaSubTab === 'RAPORT_BUDAYA'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>Raport Budaya Sekolah</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectBudayaSubMenu('BUKU_FLIP')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeMenu === 'budaya' && budayaSubTab === 'BUKU_FLIP'
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>Buku Budaya Sekolah</span>
                  </button>
                </div>
              )}
            </div>

            {/* 4. PANEL GURU & ADMIN (Data Master disembunyikan pada Panel Guru, khusus Admin) */}
            {role !== UserRole.MURID && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
                <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {role === UserRole.ADMIN
                    ? 'Panel Administrator'
                    : 'Panel Guru & Wali Kelas'}
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectMenu('pantauan')}
                  className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    activeMenu === 'pantauan'
                      ? 'bg-emerald-700 text-white font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Pantauan Kelas Real-Time</span>
                </button>

                {role === UserRole.ADMIN && (
                  <button
                    type="button"
                    onClick={() => handleSelectMenu('master')}
                    className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      activeMenu === 'master'
                        ? 'bg-emerald-700 text-white font-bold'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Database className="w-4 h-4 shrink-0" />
                    <span>Data Master & Wali Kelas</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSelectMenu('keamanan')}
                  className={`sidebar-nav-btn w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    activeMenu === 'keamanan'
                      ? 'bg-emerald-700 text-white font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Enkripsi & Sinkron Drive</span>
                </button>

                {role === UserRole.ADMIN && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowCsvModal(true);
                      setIsMobileSidebarOpen(false);
                    }}
                    className="sidebar-nav-btn w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 shrink-0" />
                    <span>Upload CSV Akun User</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Sidebar Footer: Active Student / Role Info */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2 text-xs">
            <div className="font-bold text-slate-900 dark:text-white truncate">
              {role === UserRole.MURID ? activeStudent?.name : currentUser?.name}
            </div>
            <div className="text-[11px] text-slate-500">
              {role === UserRole.MURID
                ? `Kelas ${activeStudent?.kelas} · Wali: ${activeStudent?.parentName}`
                : currentUser?.jabatan}
            </div>
            {role !== UserRole.MURID && (
              <button
                type="button"
                onClick={() => setShowLoginModal(true)}
                className="sidebar-nav-btn w-full mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 py-1.5 text-center text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:bg-slate-50 cursor-pointer"
              >
                Ganti Akun (Guru / Admin)
              </button>
            )}
          </div>
        </aside>

        {/* Main Content Container */}
        <main className="flex-1 min-w-0 w-full max-w-[1280px] mx-auto px-3 sm:px-8 pt-4 pb-24 sm:py-6 space-y-5 sm:space-y-6">
          {/* Kid-Friendly Colorful Hero & Instant Theme Switcher */}
          <KidFriendlyHeroBanner
            selectedTheme={colorTheme}
            onSelectTheme={setColorTheme}
            studentName={
              role === UserRole.MURID ? activeStudent?.name : currentUser?.name
            }
            studentKelas={
              role === UserRole.MURID
                ? activeStudent?.kelas
                : currentUser?.jabatan
            }
            logoUrl={schoolSettings.logoAlAzharUrl}
          />

          {/* Expandable 6-Card Colorful Theme Gallery */}
          {showThemePicker && (
            <div className="rounded-2xl border-2 border-amber-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-md no-print">
              <ThemePickerBar
                selectedTheme={colorTheme}
                onSelectTheme={setColorTheme}
              />
            </div>
          )}

          <div
            key={activeMenu}
            className="tab-stage-enter space-y-5 sm:space-y-6"
          >
            {(activeMenu === 'dashboard' ||
              (activeMenu === 'master' && role !== UserRole.ADMIN)) && (
              <UnifiedRoleDashboardView
                onNavigateChecklist={() => setActiveMenu('checklist')}
                onNavigateMonitoring={() => setActiveMenu('pantauan')}
                onNavigateExam={() => setActiveMenu('ujian')}
                onNavigateAdabReport={() => setActiveMenu('raport')}
                onNavigateAnalytics={() => setActiveMenu('analitik')}
                onNavigateCalendar={() => setActiveMenu('kalender')}
                onNavigateMaster={() => setActiveMenu('master')}
                onNavigateSecurity={() => setActiveMenu('keamanan')}
                onOpenCsvModal={() => setShowCsvModal(true)}
                onNavigateBudaya={(subTab) => {
                  setBudayaSubTab(subTab);
                  setActiveMenu('budaya');
                }}
              />
            )}

            {activeMenu === 'absensi' && (
              <SchoolAttendanceView
                initialSubTab={attendanceSubTab}
                quickTriggerToken={attendanceQuickTrigger}
              />
            )}

            {(activeMenu === 'checklist' ||
              (role === UserRole.MURID &&
                (activeMenu === 'pantauan' || activeMenu === 'keamanan'))) && (
              <DailyChecklistView />
            )}

            {activeMenu === 'pantauan' && role !== UserRole.MURID && (
              <TeacherMonitoringView
                onOpenStudentChecklist={(studentId) => {
                  setSelectedStudentId(studentId);
                  setActiveMenu('checklist');
                }}
                onOpenStudentReport={(studentId) => {
                  setSelectedStudentId(studentId);
                  setActiveMenu('raport');
                }}
              />
            )}

            {activeMenu === 'ujian' && <PracticalExamView />}

            {activeMenu === 'budaya' && (
              <BudayaSekolahView
                activeSubTab={budayaSubTab}
                onSelectSubTab={(tab) => setBudayaSubTab(tab)}
                openViolationModalTrigger={violationQuickTrigger}
              />
            )}

            {activeMenu === 'raport' && <ReportCardView />}
            {activeMenu === 'analitik' && <AnalyticsAndHistoryView />}
            {activeMenu === 'kalender' && <CalendarIntegrationView />}
            {activeMenu === 'keamanan' && role !== UserRole.MURID && <SecurityAndSyncView />}
            {activeMenu === 'master' && role === UserRole.ADMIN && <AdminMasterView />}
          </div>
        </main>
      </div>

      {/* Notification Drawer */}
      {showNotifDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 no-print"
          onClick={() => setShowNotifDrawer(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Pusat Notifikasi Instan & Pengingat Ibadah
                </h3>
                <p className="text-xs text-slate-500">
                  Pemberitahuan real-time target harian yang belum terpenuhi & verifikasi guru
                </p>
              </div>
              <button
                onClick={() => setShowNotifDrawer(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                {unreadCount} notifikasi belum dibaca
              </span>
              <button
                onClick={markAllNotificationsRead}
                className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Tandai Semua Dibaca
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
              {visibleNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markNotificationRead(n.id)}
                  className={`p-4 transition-colors cursor-pointer ${
                    !n.read
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono mb-1">
                    <span>{n.senderName}</span>
                    <span>{n.createdAt}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {!n.read && <span className="text-amber-600 mr-1">●</span>}
                    {n.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {n.message}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Role Login / Switcher Modal */}
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onOpenCsvUpload={() => setShowCsvModal(true)}
      />

      {/* CSV Bulk User Upload Modal */}
      <CsvUserUploadModal
        isOpen={showCsvModal}
        onClose={() => setShowCsvModal(false)}
      />

      {/* Quick Access Student QR Code & Barcode Pop-up Modal (For Murid Account) */}
      {showStudentQrModal && activeStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print"
          onClick={() => setShowStudentQrModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border-2 border-emerald-500 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-300">
                  <QrCode className="w-3 h-3" />
                  <span>KARTU QR CODE ABSENSI SISWA</span>
                </span>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                  {activeStudent.name}
                </h3>
                <p className="text-xs font-mono text-slate-500">
                  Kelas {activeStudent.kelas} · NIS: {activeStudent.nis}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStudentQrModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 flex flex-col items-center space-y-3">
              {studentQrDataUrl ? (
                <img
                  src={studentQrDataUrl}
                  alt={`QR Code ${activeStudent.name}`}
                  className="w-48 h-48 object-contain rounded-lg border border-slate-200"
                />
              ) : (
                <div className="w-48 h-48 rounded-lg bg-slate-100 flex items-center justify-center">
                  <QrCode className="w-20 h-20 text-slate-800" />
                </div>
              )}

              <div className="w-full max-w-[220px] space-y-1 text-center">
                <div
                  className="h-9 w-full"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, #000 0px, #000 2px, transparent 2px, transparent 4px, #000 4px, #000 5px, transparent 5px, transparent 8px, #000 8px, #000 11px, transparent 11px, transparent 13px)',
                  }}
                />
                <div className="font-mono text-xs font-extrabold tracking-widest text-slate-900">
                  {getStudentDeviceCodes(activeStudent).barcode}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-2.5">
                <div className="text-[10px] text-slate-400">UID Kartu RFID:</div>
                <div className="font-bold text-slate-800 dark:text-slate-200">
                  {getStudentDeviceCodes(activeStudent).rfidUid}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-2.5">
                <div className="text-[10px] text-slate-400">ID Fingerprint:</div>
                <div className="font-bold text-slate-800 dark:text-slate-200">
                  {getStudentDeviceCodes(activeStudent).fingerprintId}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
              Tunjukkan QR Code / Barcode ini ke kamera Guru Piket atau Admin saat absensi Kedatangan, Sholat Dzuhur, Sholat Ashar, & Kepulangan.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowStudentQrModal(false);
                  setAttendanceSubTab('KARTU_BARCODE');
                  setAttendanceQuickTrigger((prev) => prev + 1);
                  setActiveMenu('absensi');
                }}
                className="flex-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 py-2.5 px-3 text-xs font-extrabold text-white cursor-pointer"
              >
                Lihat Rekap & Kartu Lengkap
              </button>
              <button
                type="button"
                onClick={() => setShowStudentQrModal(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gentle, Non-Intrusive Focus Mode Notification System */}
      <FocusModeAlertSystem
        onNavigateToChecklistSection={(section) => {
          setActiveMenu('checklist');
          setTimeout(() => {
            const targetId =
              section === 'adab' ? 'section-tugas-adab' : 'section-sholat-wajib';
            const el = document.getElementById(targetId);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }, 100);
        }}
      />

      {/* Non-Intrusive Offline Mode Indicator */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg no-print">
          <CloudOff className="w-4 h-4 shrink-0" />
          <span>
            Mode Akses Offline Aktif — Guru & Murid tetap dapat mencatat progres tanpa internet.
          </span>
        </div>
      )}

      {/* Clean Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4 px-4 sm:px-8 pb-20 sm:pb-4 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2 no-print">
        <div>
          Pantauan Adab, Ibadah dan Budaya Sekolah · SMP Islam Al Azhar 21 Sukoharjo
        </div>
        <div className="flex items-center gap-3">
          <span>Enkripsi AES-256-GCM</span>
          <span>·</span>
          <span>Akses Offline PWA</span>
          <span>·</span>
          <span>Cetak Raport A4 PDF</span>
        </div>
      </footer>

      {/* =====================================================================
          MOBILE BOTTOM NAVIGATION BAR (Smart Quick-Access on Phones)
          ===================================================================== */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-xl px-2 py-1.5 flex items-center justify-around no-print"
        style={{ paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* 1. Beranda / Dashboard */}
        <button
          type="button"
          onClick={() => handleSelectMenu('dashboard')}
          className={`flex flex-col items-center justify-center py-1 px-2 min-w-[56px] rounded-xl transition-all cursor-pointer ${
            activeMenu === 'dashboard'
              ? 'text-emerald-700 dark:text-emerald-400 font-extrabold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
          }`}
        >
          <LayoutDashboard className={`w-5 h-5 ${activeMenu === 'dashboard' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-[10px] mt-0.5 tracking-tight">Beranda</span>
        </button>

        {/* 2. Checklist (Murid) OR Absensi (Guru/Admin) */}
        {role === UserRole.MURID ? (
          <button
            type="button"
            onClick={() => handleSelectMenu('checklist')}
            className={`flex flex-col items-center justify-center py-1 px-2 min-w-[56px] rounded-xl transition-all cursor-pointer ${
              activeMenu === 'checklist'
                ? 'text-emerald-700 dark:text-emerald-400 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <ClipboardCheck className={`w-5 h-5 ${activeMenu === 'checklist' ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className="text-[10px] mt-0.5 tracking-tight">Checklist</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSelectMenu('absensi')}
            className={`flex flex-col items-center justify-center py-1 px-2 min-w-[56px] rounded-xl transition-all cursor-pointer ${
              activeMenu === 'absensi'
                ? 'text-emerald-700 dark:text-emerald-400 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <QrCode className={`w-5 h-5 ${activeMenu === 'absensi' ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className="text-[10px] mt-0.5 tracking-tight">Absensi</span>
          </button>
        )}

        {/* 3. Center Highlight: QR Siswa (Murid) OR Master (Admin) OR Pantauan (Guru) */}
        {role === UserRole.MURID ? (
          <button
            type="button"
            onClick={() => setShowStudentQrModal(true)}
            className="flex flex-col items-center justify-center -mt-3.5 p-1 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-600/40 min-w-[56px] cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <QrCode className="w-6 h-6 text-white stroke-[2.5]" />
            </div>
            <span className="text-[9px] font-extrabold mt-0.5 text-white">QR Siswa</span>
          </button>
        ) : role === UserRole.ADMIN ? (
          <button
            type="button"
            onClick={() => handleSelectMenu('master')}
            className={`flex flex-col items-center justify-center py-1 px-2 min-w-[56px] rounded-xl transition-all cursor-pointer ${
              activeMenu === 'master'
                ? 'text-emerald-700 dark:text-emerald-400 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <Database className={`w-5 h-5 ${activeMenu === 'master' ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className="text-[10px] mt-0.5 tracking-tight">Master</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSelectMenu('pantauan')}
            className={`flex flex-col items-center justify-center py-1 px-2 min-w-[56px] rounded-xl transition-all cursor-pointer ${
              activeMenu === 'pantauan'
                ? 'text-emerald-700 dark:text-emerald-400 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <Users className={`w-5 h-5 ${activeMenu === 'pantauan' ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className="text-[10px] mt-0.5 tracking-tight">Pantauan</span>
          </button>
        )}

        {/* 4. Budaya Sekolah */}
        <button
          type="button"
          onClick={() => handleSelectMenu('budaya')}
          className={`flex flex-col items-center justify-center py-1 px-2 min-w-[56px] rounded-xl transition-all cursor-pointer ${
            activeMenu === 'budaya'
              ? 'text-emerald-700 dark:text-emerald-400 font-extrabold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
          }`}
        >
          <Trophy className={`w-5 h-5 ${activeMenu === 'budaya' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-[10px] mt-0.5 tracking-tight">Budaya</span>
        </button>

        {/* 5. Menu Lainnya (Buka Sidebar Navigasi Penuh) */}
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(true)}
          className="flex flex-col items-center justify-center py-1 px-2 min-w-[56px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 transition-all cursor-pointer"
        >
          <Menu className="w-5 h-5 stroke-2" />
          <span className="text-[10px] mt-0.5 tracking-tight">Menu</span>
        </button>
      </nav>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <ErrorBoundary>
          <MainShell />
        </ErrorBoundary>
      </AppProvider>
    </ErrorBoundary>
  );
}
