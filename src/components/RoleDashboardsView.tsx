import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  FileSpreadsheet,
  FileText,
  Filter,
  GraduationCap,
  HeartHandshake,
  ImagePlus,
  LayoutDashboard,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, getTodayIsoDate, normalizeClassName } from '../data/initialData';
import { UserRole } from '../types';
import { BudayaSubTab } from './BudayaSekolahView';
import { StudentParentDashboardView } from './StudentParentDashboardView';
import { DailyQuoteWidget } from './DailyQuoteWidget';

interface UnifiedRoleDashboardProps {
  onNavigateChecklist: () => void;
  onNavigateMonitoring: () => void;
  onNavigateExam: () => void;
  onNavigateAdabReport: () => void;
  onNavigateAnalytics: () => void;
  onNavigateCalendar: () => void;
  onNavigateMaster: () => void;
  onNavigateSecurity: () => void;
  onOpenCsvModal: () => void;
  onNavigateBudaya: (subTab: BudayaSubTab) => void;
}

function resizeAndReadLogo(file: File, onDone: (dataUrl: string) => void) {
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

/* ============================================================================
   1. DASHBOARD GURU & WALI KELAS (Distinct Indigo / Royal Blue Academic Theme)
   ============================================================================ */
export const TeacherDashboardView: React.FC<UnifiedRoleDashboardProps> = ({
  onNavigateChecklist,
  onNavigateMonitoring,
  onNavigateExam,
  onNavigateAdabReport,
  onNavigateAnalytics,
  onNavigateBudaya,
}) => {
  const {
    currentUser,
    students,
    selectedStudentId,
    setSelectedStudentId,
    getStudentDateLog,
    saveDailyLog,
    sendInstantReminder,
    getHomeroomTeacherByClass,
    budayaAwards,
    budayaViolations,
    schoolSettings,
  } = useApp();

  const todayStr = getTodayIsoDate();
  const normalizedTeacherClass = currentUser?.kelasDiampu
    ? normalizeClassName(currentUser.kelasDiampu)
    : undefined;
  const defaultClass =
    normalizedTeacherClass && ALL_CLASSES.includes(normalizedTeacherClass)
      ? normalizedTeacherClass
      : students[0]?.kelas
        ? normalizeClassName(students[0].kelas)
        : '7A Tahfizh';
  const [classFilter, setClassFilter] = useState<string>(defaultClass);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const filteredStudents = (
    classFilter === 'ALL'
      ? students
      : students.filter((s) => normalizeClassName(s.kelas) === classFilter)
  )
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));

  const activeHomeroom =
    classFilter !== 'ALL' ? getHomeroomTeacherByClass(classFilter) : undefined;

  // Compute class metrics for today
  const classTodayStats = filteredStudents.map((st) => {
    const log = getStudentDateLog(st.id, todayStr);
    const sholatDoneCount = Object.values(log.sholatWajib).filter((p) => p.done).length;
    const subuhOnTime = log.sholatWajib.subuh.done && log.sholatWajib.subuh.onTime;
    const pillarsDone = [
      sholatDoneCount === 5,
      log.dhuha.done,
      log.tilawah.done,
      log.dzikirDoa.done,
      log.puasaSunnah.done,
      log.belajarMandiri.done,
      log.tugasAdab.done,
    ].filter(Boolean).length;

    const stAwards = budayaAwards.filter((a) => a.studentId === st.id);
    const stViolations = budayaViolations.filter((v) => v.studentId === st.id);

    return {
      student: st,
      log,
      sholatDoneCount,
      subuhOnTime,
      pillarsDone,
      awardsCount: stAwards.length,
      violationsCount: stViolations.reduce((acc, v) => acc + v.jumlahKali, 0),
    };
  });

  const totalInFilter = Math.max(classTodayStats.length, 1);
  const sholatCompleteStudents = classTodayStats.filter(
    (x) => x.sholatDoneCount === 5
  ).length;
  const subuhOnTimeStudents = classTodayStats.filter((x) => x.subuhOnTime).length;
  const bangunTidurStudents = classTodayStats.filter(
    (x) => x.log.belajarMandiri.done
  ).length;
  const teacherVerifiedStudents = classTodayStats.filter(
    (x) => x.log.teacherVerified
  ).length;
  const parentVerifiedStudents = classTodayStats.filter(
    (x) => x.log.parentVerified
  ).length;

  const classAwardsCount = budayaAwards.filter((a) =>
    filteredStudents.some((s) => s.id === a.studentId)
  ).length;
  const classViolations = budayaViolations.filter((v) =>
    filteredStudents.some((s) => s.id === v.studentId)
  );
  const classRingan = classViolations
    .filter((v) => v.tingkatan === 'Ringan')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const classSedang = classViolations
    .filter((v) => v.tingkatan === 'Sedang')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const classBerat = classViolations
    .filter((v) => v.tingkatan === 'Berat')
    .reduce((acc, v) => acc + v.jumlahKali, 0);

  const handleQuickVerifyStudent = (studentId: string, studentName: string) => {
    const log = getStudentDateLog(studentId, todayStr);
    const nextState = !log.teacherVerified;
    saveDailyLog(
      {
        ...log,
        teacherVerified: nextState,
        teacherVerifiedBy: currentUser?.name || 'Guru / Wali Kelas',
      },
      nextState
        ? `Verifikasi Guru (${currentUser?.name})`
        : 'Batal Verifikasi Guru'
    );
    triggerToast(
      nextState
        ? `Checklist harian ${studentName} berhasil diverifikasi Guru.`
        : `Verifikasi harian ${studentName} dibatalkan.`
    );
  };

  const handleVerifyAllClassToday = () => {
    filteredStudents.forEach((st) => {
      const log = getStudentDateLog(st.id, todayStr);
      if (!log.teacherVerified) {
        saveDailyLog(
          {
            ...log,
            teacherVerified: true,
            teacherVerifiedBy: currentUser?.name || 'Guru / Wali Kelas',
          },
          `Verifikasi Massal Guru (${currentUser?.name})`
        );
      }
    });
    triggerToast(
      `Seluruh log harian siswa (${filteredStudents.length} murid) pada filter kelas berhasil diverifikasi!`
    );
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="rounded-xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-4 py-3 text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center justify-between no-print">
          <span>✓ {toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-indigo-700 hover:underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Daily Islamic Quote Widget */}
      <DailyQuoteWidget userName={currentUser?.name} />

      {/* 1. HERO BANNER KHUSUS GURU / WALI KELAS (Indigo-Blue Academic Design) */}
      <div className="rounded-2xl border border-indigo-200 dark:border-slate-800 bg-gradient-to-br from-indigo-950 via-indigo-900 to-blue-900 text-white p-5 sm:p-6 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            {/* School Logo from Admin Upload */}
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/95 p-2 shadow-md flex items-center justify-center shrink-0">
              {schoolSettings.logoAlAzharUrl ? (
                <img
                  src={schoolSettings.logoAlAzharUrl}
                  alt="Logo Sekolah"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <UserCheck className="w-8 h-8 text-indigo-700" />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/30 border border-indigo-400/30 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-indigo-200">
                <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                <span>Dashboard Guru & Wali Kelas · Pembinaan Adab & Budaya</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {currentUser?.name || 'Nurhadi, S.Pd'} —{' '}
                {classFilter === 'ALL'
                  ? 'Pantauan Seluruh Kelas (7A–9E)'
                  : `Kelas Binaan ${classFilter}`}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-indigo-100/90">
                <span>
                  Jabatan: <strong className="text-white">{currentUser?.jabatan || 'Guru / Koordinator Adab'}</strong>
                </span>
                {currentUser?.nik && (
                  <>
                    <span>·</span>
                    <span className="font-mono">
                      NIK: <strong className="text-white">{currentUser.nik}</strong>
                    </span>
                  </>
                )}
                <span>·</span>
                <span>
                  Wali Kelas Aktif:{' '}
                  <strong className="text-white">
                    {activeHomeroom ? `${activeHomeroom.name} (${activeHomeroom.kelas})` : 'Koordinator Seluruh Rombel'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Right Controls: Class Filter & Mass Verify */}
          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-xs rounded-xl px-3 py-2 border border-white/20">
              <Filter className="w-4 h-4 text-indigo-200 shrink-0" />
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
              >
                {ALL_CLASSES.map((kls) => (
                  <option key={kls} value={kls} className="text-slate-900">
                    Kelas {kls} ({students.filter((s) => s.kelas === kls).length} Siswa)
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleVerifyAllClassToday}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition-colors cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Verifikasi Semua Kelas Hari Ini</span>
            </button>

            <button
              type="button"
              onClick={onNavigateMonitoring}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-3.5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Tabel Monitoring Penuh</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. EMPAT KARTU KPI GURU (KETUNTASAN KELAS, VERIFIKASI, SUBUH/BANGUN PAGI, BUDAYA SEKOLAH) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Ketuntasan Sholat 5 Waktu Siswa Hari Ini */}
        <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                1. Sholat 5 Waktu Kelas
              </span>
              <div className="mt-1 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {sholatCompleteStudents}/{filteredStudents.length}{' '}
                <span className="text-sm font-sans font-bold text-slate-500">Siswa</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Tuntas 5 waktu penuh pada hari ini ({todayStr})
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Sun className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Persentase Tuntas Kelas:</span>
              <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                {Math.round((sholatCompleteStudents / totalInFilter) * 100)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Belum Lengkap 5 Waktu:</span>
              <span className="font-mono font-bold text-amber-600">
                {filteredStudents.length - sholatCompleteStudents} Siswa
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Status Verifikasi Guru & Paraf Wali Murid */}
        <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                2. Verifikasi & Paraf Ortu
              </span>
              <div className="mt-1 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {teacherVerifiedStudents}/{filteredStudents.length}{' '}
                <span className="text-sm font-sans font-bold text-slate-500">Diverifikasi</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Progres validasi jurnal harian oleh Guru
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Sudah Diparaf Wali Murid:</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {parentVerifiedStudents} / {filteredStudents.length} Siswa
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Menunggu Verifikasi Guru:</span>
              <span className="font-mono font-bold text-amber-600">
                {filteredStudents.length - teacherVerifiedStudents} Siswa
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Jam Sholat Subuh & Bangun Pagi / Tidur Cepat */}
        <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                3. Subuh & Bangun Pagi
              </span>
              <div className="mt-1 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {subuhOnTimeStudents}/{filteredStudents.length}{' '}
                <span className="text-sm font-sans font-bold text-slate-500">Tepat Waktu</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Sholat Subuh tepat waktu (≤04:45 WIB)
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Tertib Bangun Pagi & Tidur:</span>
              <span className="font-mono font-bold text-sky-700 dark:text-sky-400">
                {bangunTidurStudents} / {filteredStudents.length} Siswa
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Perlu Pembinaan Subuh:</span>
              <span className="font-mono font-bold text-rose-600">
                {filteredStudents.length - subuhOnTimeStudents} Siswa
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Budaya Sekolah Kelas (Penghargaan & Pelanggaran) */}
        <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                4. Budaya & Disiplin Kelas
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                  {classAwardsCount} Prestasi
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-sm font-extrabold font-mono text-rose-600">
                  {classRingan + classSedang + classBerat}x Pelanggaran
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Rekap Penghargaan & Kode Pelanggaran
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Ringan / Sedang / Berat:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {classRingan}R · {classSedang}S · {classBerat}B
              </span>
            </div>
            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => onNavigateBudaya('PENGHARGAAN')}
                className="text-indigo-700 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
              >
                + Input Penghargaan
              </button>
              <button
                type="button"
                onClick={() => onNavigateBudaya('PELANGGARAN')}
                className="text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
              >
                + Input Pelanggaran
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. PINTASAN KERJA GURU & WALI KELAS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 no-print">
        <button
          type="button"
          onClick={onNavigateChecklist}
          className="rounded-xl border border-indigo-200 dark:border-slate-800 bg-indigo-50/70 dark:bg-slate-900 p-3.5 text-left hover:bg-indigo-100 transition-colors cursor-pointer space-y-1"
        >
          <ClipboardCheck className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
          <div className="text-xs font-extrabold text-slate-900 dark:text-white">
            Input / Cek Checklist
          </div>
          <div className="text-[11px] text-slate-500">Amalan harian murid</div>
        </button>

        <button
          type="button"
          onClick={onNavigateExam}
          className="rounded-xl border border-indigo-200 dark:border-slate-800 bg-indigo-50/70 dark:bg-slate-900 p-3.5 text-left hover:bg-indigo-100 transition-colors cursor-pointer space-y-1"
        >
          <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <div className="text-xs font-extrabold text-slate-900 dark:text-white">
            Ujian Praktik Sholat
          </div>
          <div className="text-[11px] text-slate-500">Penilaian bacaan & gerakan</div>
        </button>

        <button
          type="button"
          onClick={onNavigateAdabReport}
          className="rounded-xl border border-indigo-200 dark:border-slate-800 bg-indigo-50/70 dark:bg-slate-900 p-3.5 text-left hover:bg-indigo-100 transition-colors cursor-pointer space-y-1"
        >
          <FileText className="w-5 h-5 text-amber-600" />
          <div className="text-xs font-extrabold text-slate-900 dark:text-white">
            Raport Adab & Ibadah
          </div>
          <div className="text-[11px] text-slate-500">Cetak raport A4 resmi</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateBudaya('PENGHARGAAN')}
          className="rounded-xl border border-indigo-200 dark:border-slate-800 bg-indigo-50/70 dark:bg-slate-900 p-3.5 text-left hover:bg-indigo-100 transition-colors cursor-pointer space-y-1"
        >
          <Trophy className="w-5 h-5 text-amber-600" />
          <div className="text-xs font-extrabold text-slate-900 dark:text-white">
            Input Penghargaan
          </div>
          <div className="text-[11px] text-slate-500">Lomba & upload sertifikat</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateBudaya('PELANGGARAN')}
          className="rounded-xl border border-indigo-200 dark:border-slate-800 bg-indigo-50/70 dark:bg-slate-900 p-3.5 text-left hover:bg-indigo-100 transition-colors cursor-pointer space-y-1"
        >
          <ShieldAlert className="w-5 h-5 text-rose-600" />
          <div className="text-xs font-extrabold text-slate-900 dark:text-white">
            Input Pelanggaran
          </div>
          <div className="text-[11px] text-slate-500">Kode A–F (Ringan/Sedang/Berat)</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateBudaya('RAPORT_BUDAYA')}
          className="rounded-xl border border-indigo-200 dark:border-slate-800 bg-indigo-50/70 dark:bg-slate-900 p-3.5 text-left hover:bg-indigo-100 transition-colors cursor-pointer space-y-1"
        >
          <Award className="w-5 h-5 text-teal-700 dark:text-teal-400" />
          <div className="text-xs font-extrabold text-slate-900 dark:text-white">
            Raport Budaya Sekolah
          </div>
          <div className="text-[11px] text-slate-500">Rekap penghargaan & disiplin</div>
        </button>
      </div>

      {/* 4. TABEL ANTREAN VERIFIKASI & PANTAUAN HARIAN GURU */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>
                  Daftar Pantauan & Verifikasi Harian Siswa — Kelas {classFilter} ({filteredStudents.length} Siswa · {todayStr})
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Wali Kelas {classFilter}: <strong>{activeHomeroom?.name || '-'}</strong> · Klik tombol <strong>Verifikasi Guru</strong> untuk memvalidasi catatan harian murid.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateAnalytics}
              className="text-xs font-bold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Buka Analitik Grafik Kelas →
            </button>
          </div>

          {/* Filter Kelas Bar (Tampilkan Per Kelas Saja) */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              Pilih Kelas:
            </span>
            {ALL_CLASSES.map((kls) => {
              const count = students.filter((s) => s.kelas === kls).length;
              const isSelected = classFilter === kls;
              return (
                <button
                  key={kls}
                  type="button"
                  onClick={() => setClassFilter(kls)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? 'bg-indigo-700 text-white shadow-2xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-500'
                  }`}
                >
                  <span>{kls}</span>
                  <span
                    className={`text-[10px] px-1 rounded ${
                      isSelected
                        ? 'bg-indigo-900/60 text-indigo-100'
                        : 'bg-slate-200/70 dark:bg-slate-700 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold">
                <th className="py-3 px-4">Nama Siswa & Kelas</th>
                <th className="py-3 px-3 text-center">Sholat 5 Waktu</th>
                <th className="py-3 px-3 text-center">Jam Subuh</th>
                <th className="py-3 px-3 text-center">Bangun & Tidur</th>
                <th className="py-3 px-3 text-center">7 Pilar</th>
                <th className="py-3 px-3 text-center">Paraf Ortu</th>
                <th className="py-3 px-3 text-center">Budaya Sekolah</th>
                <th className="py-3 px-4 text-right">Aksi Guru</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {classTodayStats.map((item) => {
                const { student, log, sholatDoneCount, pillarsDone, awardsCount, violationsCount } =
                  item;
                const isSelected = student.id === selectedStudentId;
                return (
                  <tr
                    key={student.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/50 dark:bg-indigo-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {student.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Kelas {student.kelas} · NIS: {student.nis}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold">
                      <span
                        className={`px-2 py-0.5 rounded ${
                          sholatDoneCount === 5
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {sholatDoneCount}/5 Waktu
                      </span>
                    </td>

                    <td className="py-3 px-3 text-center font-mono">
                      {log.sholatWajib.subuh.done ? (
                        <span
                          className={
                            log.sholatWajib.subuh.onTime
                              ? 'font-bold text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-600 font-semibold'
                          }
                        >
                          {log.sholatWajib.subuh.time || '04:30'} WIB
                        </span>
                      ) : (
                        <span className="text-rose-500 font-semibold">Belum</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center font-mono text-[11px]">
                      {log.belajarMandiri.done ? (
                        <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                          {log.belajarMandiri.jamBangunPagi || '04:15'} /{' '}
                          {log.belajarMandiri.jamTidurCepat || '21:00'}
                        </span>
                      ) : (
                        <span className="text-slate-400">Belum diisi</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold">
                      {pillarsDone}/7
                    </td>

                    <td className="py-3 px-3 text-center">
                      {log.parentVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                          ✓ Diparaf
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Belum</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center font-mono text-[11px]">
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {awardsCount} Prestasi
                      </span>
                      {' · '}
                      <span
                        className={
                          violationsCount > 0
                            ? 'text-rose-600 font-bold'
                            : 'text-slate-400'
                        }
                      >
                        {violationsCount}x Pelanggaran
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickVerifyStudent(student.id, student.name)}
                          className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                            log.teacherVerified
                              ? 'bg-emerald-700 text-white'
                              : 'border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100'
                          }`}
                        >
                          {log.teacherVerified ? '✓ Terverifikasi' : 'Verifikasi Guru'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            sendInstantReminder(student.id);
                            triggerToast(`Pengingat ibadah dikirim ke orang tua ${student.name}.`);
                          }}
                          className="p-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 hover:bg-amber-50 cursor-pointer"
                          title="Kirim Pengingat ke Wali Murid"
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(student.id);
                            onNavigateAdabReport();
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 font-semibold cursor-pointer"
                        >
                          Raport
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. DASHBOARD ADMINISTRATOR SEKOLAH (Distinct Slate / Amber-Gold Executive Theme)
   ============================================================================ */
export const AdminDashboardView: React.FC<UnifiedRoleDashboardProps> = ({
  onNavigateMaster,
  onNavigateSecurity,
  onNavigateAdabReport,
  onNavigateMonitoring,
  onOpenCsvModal,
  onNavigateBudaya,
}) => {
  const {
    accounts,
    students,
    homeroomTeachers,
    dailyLogs,
    budayaAwards,
    budayaViolations,
    violationCodes,
    schoolSettings,
    updateSchoolSettings,
    driveSyncRecords,
  } = useApp();

  const [notice, setNotice] = useState<string | null>(null);

  const triggerNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleUploadSchoolLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    resizeAndReadLogo(file, (dataUrl) => {
      updateSchoolSettings({
        ...schoolSettings,
        logoAlAzharUrl: dataUrl,
      });
      triggerNotice(
        'Logo Sekolah Utama berhasil diunggah! Logo otomatis diterapkan pada Halaman Awal Login, Kiri Atas Aplikasi, dan Kop Raport.'
      );
    });
  };

  const handleUploadYayasanLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    resizeAndReadLogo(file, (dataUrl) => {
      updateSchoolSettings({
        ...schoolSettings,
        logoYayasanUrl: dataUrl,
      });
      triggerNotice('Logo Yayasan (Kanan Atas Raport) berhasil diperbarui.');
    });
  };

  // Compute executive school-wide statistics
  const totalViolationOccurrences = budayaViolations.reduce(
    (acc, v) => acc + v.jumlahKali,
    0
  );
  const totalRingan = budayaViolations
    .filter((v) => v.tingkatan === 'Ringan')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const totalSedang = budayaViolations
    .filter((v) => v.tingkatan === 'Sedang')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const totalBerat = budayaViolations
    .filter((v) => v.tingkatan === 'Berat')
    .reduce((acc, v) => acc + v.jumlahKali, 0);

  // Per-jenjang breakdown (Kelas 7, 8, 9)
  const jenjangStats = (['7', '8', '9'] as const).map((j) => {
    const jStudents = students.filter((s) => s.kelas.startsWith(j));
    const jTeachers = homeroomTeachers.filter((t) => t.jenjang === j);
    const jAwards = budayaAwards.filter((a) =>
      jStudents.some((s) => s.id === a.studentId)
    ).length;
    const jViolations = budayaViolations
      .filter((v) => jStudents.some((s) => s.id === v.studentId))
      .reduce((acc, v) => acc + v.jumlahKali, 0);
    return {
      jenjang: j,
      studentCount: jStudents.length,
      teacherCount: jTeachers.length,
      awardsCount: jAwards,
      violationsCount: jViolations,
    };
  });

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 px-4 py-3 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center justify-between no-print">
          <span>✓ {notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-amber-800 hover:underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 1. EXECUTIVE BANNER KHUSUS ADMIN SEKOLAH (Slate-900 & Amber-Gold Command Center) */}
      <div className="rounded-2xl border-2 border-amber-400/40 dark:border-slate-800 bg-gradient-to-br from-slate-900 via-slate-800 to-neutral-900 text-white p-5 sm:p-6 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            {/* Uploaded School Logo Box */}
            <div className="w-16 h-16 rounded-2xl bg-white p-2 shadow-md flex items-center justify-center shrink-0 border-2 border-amber-400">
              {schoolSettings.logoAlAzharUrl ? (
                <img
                  src={schoolSettings.logoAlAzharUrl}
                  alt="Logo Sekolah"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <ShieldCheck className="w-8 h-8 text-amber-600" />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Dashboard Administrator Utama · Pusat Kendali Sistem</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {schoolSettings.schoolName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                <span>
                  Kepala Sekolah: <strong className="text-white">{schoolSettings.principalName}</strong>
                </span>
                <span>·</span>
                <span>
                  Koordinator Adab: <strong className="text-white">{schoolSettings.coordinatorName}</strong>
                </span>
                <span>·</span>
                <span>
                  Tahun Ajaran: <strong className="text-amber-300 font-mono">{schoolSettings.tahunPelajaran} (Semester {schoolSettings.semester})</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Direct Admin Upload Logo Button & Master Data Shortcut */}
          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <label className="inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition-colors cursor-pointer shadow-sm">
              <Upload className="w-4 h-4" />
              <span>Upload Logo Sekolah Utama</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadSchoolLogo}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={onNavigateMaster}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-3.5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <Database className="w-4 h-4 text-amber-300" />
              <span>Kelola Data Master</span>
            </button>

            <button
              type="button"
              onClick={onOpenCsvModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Impor CSV User</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. PANEL KHUSUS ADMIN: PENGATURAN LOGO AWAL (LOGIN) & LOGO UTAMA KIRI ATAS APLIKASI */}
      <div className="rounded-2xl border-2 border-amber-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs no-print">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ImagePlus className="w-5 h-5 text-amber-600" />
              <span>
                Manajemen Logo Sekolah (Logo Awal Halaman Login, Logo Kiri Atas Aplikasi & Kop Raport)
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah logo sekolah di sini. Logo otomatis menggantikan logo awal pada halaman Login, logo utama kiri atas header/sidebar, serta kop Raport Adab & Budaya Sekolah.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Preview 1: Logo Sekolah Utama (Login & Kiri Atas) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col justify-between space-y-3">
            <div>
              <span className="inline-block rounded bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-800 dark:text-amber-300 mb-1">
                Logo Utama Aplikasi
              </span>
              <div className="font-bold text-slate-900 dark:text-white">
                Logo Awal (Login) & Logo Utama Kiri Atas
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Ditampilkan pada halaman awal masuk, pojok kiri atas aplikasi, Raport Adab, Raport Budaya, dan Sampul Buku Budaya.
              </p>
            </div>

            <div className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-3">
              {schoolSettings.logoAlAzharUrl ? (
                <img
                  src={schoolSettings.logoAlAzharUrl}
                  alt="Logo Sekolah Utama"
                  className="max-h-20 max-w-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-400 text-center">
                  Belum ada logo diunggah (Menggunakan ikon default)
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3 py-2 text-xs font-bold text-white cursor-pointer text-center">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Logo Sekolah</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadSchoolLogo}
                  className="hidden"
                />
              </label>
              {schoolSettings.logoAlAzharUrl && (
                <button
                  type="button"
                  onClick={() => {
                    updateSchoolSettings({
                      ...schoolSettings,
                      logoAlAzharUrl: undefined,
                    });
                    triggerNotice('Logo Sekolah Utama dikembalikan ke default.');
                  }}
                  className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Hapus Logo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Preview 2: Simulasi Tampilan Kiri Atas Header & Login */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col justify-between space-y-3">
            <div>
              <span className="inline-block rounded bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-800 dark:text-emerald-300 mb-1">
                Pratinjau Langsung
              </span>
              <div className="font-bold text-slate-900 dark:text-white">
                Tampilan Logo di Kiri Atas & Halaman Login
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pratinjau identitas visual aplikasi yang dilihat oleh Murid, Guru, dan Admin.
              </p>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex items-center gap-3 shadow-2xs">
              <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center p-1.5 shrink-0">
                {schoolSettings.logoAlAzharUrl ? (
                  <img
                    src={schoolSettings.logoAlAzharUrl}
                    alt="Preview Logo Kiri Atas"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <Sparkles className="w-5 h-5 text-emerald-600" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  Pantauan Adab, Ibadah dan Budaya Sekolah
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {schoolSettings.schoolName}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
              {schoolSettings.logoAlAzharUrl
                ? '✓ Logo kustom sekolah sedang aktif digunakan'
                : '• Unggah file gambar PNG/JPG/SVG untuk mengganti logo'}
            </div>
          </div>

          {/* Preview 3: Logo Yayasan / Kanan Atas Raport */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col justify-between space-y-3">
            <div>
              <span className="inline-block rounded bg-indigo-100 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-extrabold uppercase text-indigo-800 dark:text-indigo-300 mb-1">
                Kop Raport Kanan
              </span>
              <div className="font-bold text-slate-900 dark:text-white">
                Logo Yayasan / Makarim (Kanan Atas Raport)
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Ditampilkan di sebelah kanan atas pada lembar cetak Raport Adab & Ibadah Harian.
              </p>
            </div>

            <div className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-3">
              {schoolSettings.logoYayasanUrl ? (
                <img
                  src={schoolSettings.logoYayasanUrl}
                  alt="Logo Yayasan"
                  className="max-h-20 max-w-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-400 text-center">
                  Belum ada logo kanan diunggah
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 px-3 py-2 text-xs font-bold text-white cursor-pointer text-center">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Logo Kanan</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadYayasanLogo}
                  className="hidden"
                />
              </label>
              {schoolSettings.logoYayasanUrl && (
                <button
                  type="button"
                  onClick={() => {
                    updateSchoolSettings({
                      ...schoolSettings,
                      logoYayasanUrl: undefined,
                    });
                    triggerNotice('Logo Yayasan telah dihapus.');
                  }}
                  className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Hapus Logo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. EMPAT KARTU KPI EKSEKUTIF ADMIN SEKOLAH */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Populasi Data Master
              </span>
              <div className="mt-1 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {students.length}{' '}
                <span className="text-sm font-sans font-bold text-slate-500">Siswa</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Tersebar di {ALL_CLASSES.length} Rombel (7A–9E)
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Wali Kelas Terdaftar:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {homeroomTeachers.length} Guru
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Akun Multi-Peran:</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {accounts.length} Akun
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                2. Jurnal Adab & Ibadah
              </span>
              <div className="mt-1 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {dailyLogs.length}{' '}
                <span className="text-sm font-sans font-bold text-slate-500">Log Harian</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Rekaman checklist sholat, tilawah & adab
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Diverifikasi Guru:</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {dailyLogs.filter((l) => l.teacherVerified).length} Log
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Diparaf Orang Tua:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {dailyLogs.filter((l) => l.parentVerified).length} Log
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                3. Rekap Budaya Sekolah
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                  {budayaAwards.length} Prestasi
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-sm font-extrabold font-mono text-rose-600">
                  {totalViolationOccurrences}x Pelanggaran
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {violationCodes.length} Kode Tata Tertib Terdaftar
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Rincian Pelanggaran:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {totalRingan} Ringan · {totalSedang} Sedang · {totalBerat} Berat
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                4. Keamanan & Cadangan
              </span>
              <div className="mt-1 text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                AES-256-GCM
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Vault Terenkripsi & Sinkronisasi Drive
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Riwayat Backup Vault:</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {driveSyncRecords.length} Arsip
              </span>
            </div>
            <div className="flex justify-between">
              <button
                type="button"
                onClick={onNavigateSecurity}
                className="text-teal-700 dark:text-teal-400 font-bold hover:underline cursor-pointer"
              >
                Kelola Enkripsi & Backup →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. REKAPITULASI PER JENJANG (KELAS 7, 8, 9) & MODUL MANAJEMEN ADMIN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Ringkasan Eksekutif Per Jenjang (Kelas 7, Kelas 8, Kelas 9)
              </h3>
              <p className="text-xs text-slate-500">
                Distribusi siswa, wali kelas, penghargaan prestasi, dan catatan kedisiplinan
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateMonitoring}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Pantauan Kelas →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
                  <th className="py-2.5 px-3">Jenjang Rombel</th>
                  <th className="py-2.5 px-3 text-center">Wali Kelas</th>
                  <th className="py-2.5 px-3 text-center">Jumlah Siswa</th>
                  <th className="py-2.5 px-3 text-center">Penghargaan</th>
                  <th className="py-2.5 px-3 text-right">Pelanggaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {jenjangStats.map((row) => (
                  <tr key={row.jenjang}>
                    <td className="py-3 px-3 font-extrabold text-slate-900 dark:text-white">
                      Jenjang Kelas {row.jenjang} ({row.jenjang}A – {row.jenjang}E)
                    </td>
                    <td className="py-3 px-3 text-center font-mono">
                      {row.teacherCount} Guru
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold">
                      {row.studentCount} Siswa
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {row.awardsCount} Prestasi
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">
                      {row.violationsCount}x
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Quick System Modules for Admin */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-2xs">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Pintasan Manajemen Administrator
            </h3>
            <p className="text-xs text-slate-500">
              Akses cepat pengaturan sistem, data induk, dan cetak dokumen resmi
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <button
              type="button"
              onClick={onNavigateMaster}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-left hover:border-emerald-500 transition-colors cursor-pointer space-y-1"
            >
              <Database className="w-4 h-4 text-emerald-600" />
              <div className="font-bold text-slate-900 dark:text-white">
                Data Master & Wali Kelas
              </div>
              <div className="text-[11px] text-slate-500">
                Kelola 15 Wali Kelas & Siswa
              </div>
            </button>

            <button
              type="button"
              onClick={onNavigateAdabReport}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-left hover:border-emerald-500 transition-colors cursor-pointer space-y-1"
            >
              <FileText className="w-4 h-4 text-amber-600" />
              <div className="font-bold text-slate-900 dark:text-white">
                Raport Adab & Ibadah
              </div>
              <div className="text-[11px] text-slate-500">
                Kustomisasi Kop, TTD & Cetak A4
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateBudaya('RAPORT_BUDAYA')}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-left hover:border-emerald-500 transition-colors cursor-pointer space-y-1"
            >
              <Award className="w-4 h-4 text-indigo-600" />
              <div className="font-bold text-slate-900 dark:text-white">
                Raport Budaya Sekolah
              </div>
              <div className="text-[11px] text-slate-500">
                Penghargaan & Pelanggaran
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateBudaya('BUKU_FLIP')}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-left hover:border-emerald-500 transition-colors cursor-pointer space-y-1"
            >
              <BookOpen className="w-4 h-4 text-teal-600" />
              <div className="font-bold text-slate-900 dark:text-white">
                Buku Budaya Flipbook
              </div>
              <div className="text-[11px] text-slate-500">
                Buku pedoman interaktif 3D
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. DASHBOARD TIM BUDAYA SEKOLAH (Royal Purple & Gold Character Oversight Theme)
   ============================================================================ */
export const TimBudayaDashboardView: React.FC<UnifiedRoleDashboardProps> = ({
  onNavigateMonitoring,
  onNavigateBudaya,
  onNavigateAdabReport,
  onNavigateAnalytics,
}) => {
  const {
    currentUser,
    students,
    budayaAwards,
    budayaViolations,
    schoolSettings,
  } = useApp();

  const [selectedClass, setSelectedClass] = useState<string>('ALL');

  const filteredStudents = selectedClass === 'ALL'
    ? students
    : students.filter((s) => normalizeClassName(s.kelas) === selectedClass);

  const totalAwardsCount = budayaAwards.length;
  const totalViolationsCount = budayaViolations.length;
  const totalAwardPoints = budayaAwards.length * 10;
  const totalViolationPoints = budayaViolations.length * 5;

  // Top students with highest positive culture points
  const studentScores = students.map((st) => {
    const studentAwards = budayaAwards.filter((a) => a.studentId === st.id);
    const studentViols = budayaViolations.filter((v) => v.studentId === st.id);
    const posPoints = studentAwards.length * 10;
    const negPoints = studentViols.length * 5;
    return {
      student: st,
      posPoints,
      negPoints,
      netPoints: posPoints - negPoints,
      awardsCount: studentAwards.length,
      violationsCount: studentViols.length,
    };
  }).sort((a, b) => b.netPoints - a.netPoints);

  const topStudents = studentScores.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Daily Quote Widget for Tim Budaya */}
      <DailyQuoteWidget userName={currentUser?.name} />

      {/* Hero Banner Tim Budaya */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 p-6 sm:p-8 text-white shadow-xl border border-purple-800/60">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-purple-500/20 px-3 py-1 text-xs font-bold text-purple-200 border border-purple-400/30">
              <HeartHandshake className="w-4 h-4 text-purple-300" />
              <span>Tim Budaya Sekolah & Kedisiplinan 5S</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
              Portal Pengawasan Budaya & Adab Siswa
            </h1>
            <p className="text-xs sm:text-sm text-purple-200 max-w-2xl leading-relaxed">
              Supervisi pembiasaan akhlak Islami, ketertiban 5S (Senyum, Salam, Sapa, Sopan, Santun), pencatatan poin pelanggaran & prestasi santri {schoolSettings.schoolName || 'SMP Islam Al Azhar 21 Sukoharjo'}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onNavigateBudaya('PELANGGARAN')}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition flex items-center gap-2 cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>+ Catat Pelanggaran</span>
            </button>
            <button
              onClick={() => onNavigateBudaya('PENGHARGAAN')}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition flex items-center gap-2 cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              <span>+ Beri Penghargaan</span>
            </button>
            <button
              onClick={() => onNavigateBudaya('BUKU_FLIP')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs backdrop-blur-xs transition flex items-center gap-2 border border-white/20 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-amber-300" />
              <span>Buku Digital 5S</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Penghargaan 5S</span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600">
              <Trophy className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {totalAwardsCount} <span className="text-xs font-normal text-slate-400">prestasi</span>
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-1">
            +{totalAwardPoints} Total Poin Apresiasi
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Catatan Pelanggaran</span>
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {totalViolationsCount} <span className="text-xs font-normal text-slate-400">kasus</span>
          </div>
          <div className="text-[11px] text-rose-600 font-semibold mt-1">
            -{totalViolationPoints} Poin Pembinaan
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Santri Terpantau</span>
            <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {students.length} <span className="text-xs font-normal text-slate-400">santri</span>
          </div>
          <div className="text-[11px] text-purple-600 font-semibold mt-1">
            Kelas 7A Tahfizh s/d 9E Digital
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Koordinator Budaya</span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-2 truncate">
            {schoolSettings.budayaCoordinatorName || 'Wiswaskito Nugroho, S.Pd.'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {schoolSettings.budayaCoordinatorNik || 'NIK. 08.04.0159'}
          </div>
        </div>
      </div>

      {/* 5S Quick Culture Guide & Top Model Students */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 5S Cards */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-purple-600" />
                Pilar Budaya Sekolah Al Azhar 21 (5S)
              </h3>
              <p className="text-xs text-slate-500">Indikator pembiasaan harian dalam pergaulan di lingkungan sekolah.</p>
            </div>
            <button
              onClick={() => onNavigateBudaya('RAPORT_BUDAYA')}
              className="text-xs text-purple-600 dark:text-purple-400 font-bold hover:underline cursor-pointer"
            >
              Lihat Raport Budaya →
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            <div className="p-3 bg-purple-50 dark:bg-purple-950/30 rounded-xl border border-purple-200 dark:border-purple-800/40">
              <div className="text-lg">😊</div>
              <div className="font-bold text-xs text-purple-900 dark:text-purple-200 mt-1">Senyum</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Wajah berseri saat bersua</div>
            </div>
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/40">
              <div className="text-lg">🤝</div>
              <div className="font-bold text-xs text-emerald-900 dark:text-emerald-200 mt-1">Salam</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Assalamu'alaikum & jabat</div>
            </div>
            <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800/40">
              <div className="text-lg">🗣️</div>
              <div className="font-bold text-xs text-blue-900 dark:text-blue-200 mt-1">Sapa</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Memanggil santun saudara</div>
            </div>
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/40">
              <div className="text-lg">🤲</div>
              <div className="font-bold text-xs text-amber-900 dark:text-amber-200 mt-1">Sopan</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Adab berbicara pada guru</div>
            </div>
            <div className="p-3 bg-teal-50 dark:bg-teal-950/30 rounded-xl border border-teal-200 dark:border-teal-800/40">
              <div className="text-lg">🌸</div>
              <div className="font-bold text-xs text-teal-900 dark:text-teal-200 mt-1">Santun</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Rendah hati & empati</div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-500">Aksi Cepat Supervisi:</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigateBudaya('PELANGGARAN')}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cek Pelanggaran
              </button>
              <button
                onClick={() => onNavigateMonitoring()}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
              >
                Pantau Checklist Sholat
              </button>
            </div>
          </div>
        </div>

        {/* Top Model Students */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2 mb-3">
              <Trophy className="w-4 h-4 text-amber-500" />
              Santri Teladan Poin Budaya
            </h3>
            <div className="space-y-2.5">
              {topStudents.map((item, idx) => (
                <div
                  key={item.student.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 font-bold flex items-center justify-center text-[10px]">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white truncate max-w-[140px]">
                        {item.student.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {item.student.kelas}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      +{item.netPoints}
                    </span>
                    <div className="text-[9px] text-slate-400">poin bersih</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const UnifiedRoleDashboardView: React.FC<UnifiedRoleDashboardProps> = (props) => {
  const { currentUser } = useApp();
  const actualRole = currentUser?.role || UserRole.MURID;
  const [previewRole, setPreviewRole] = useState<UserRole>(actualRole);

  const effectiveRole = previewRole || actualRole;

  return (
    <div className="space-y-6">
      {/* Role Dashboard Indicator & Switcher Bar (Visible to Guru, Tim Budaya, & Admin to compare/preview dashboards) */}
      {actualRole !== UserRole.MURID && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print shadow-2xs">
          <div className="flex items-center gap-2 text-xs">
            <LayoutDashboard className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-bold text-slate-800 dark:text-slate-200">
              Mode Tampilan Dashboard Aktif:
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-extrabold uppercase text-[11px] ${
                effectiveRole === UserRole.ADMIN
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                  : effectiveRole === UserRole.TIM_BUDAYA
                  ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/60 dark:text-purple-300'
                  : effectiveRole === UserRole.GURU
                  ? 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
              }`}
            >
              {effectiveRole === UserRole.ADMIN
                ? 'Dashboard Admin Sekolah'
                : effectiveRole === UserRole.TIM_BUDAYA
                ? 'Dashboard Tim Budaya Sekolah'
                : effectiveRole === UserRole.GURU
                ? 'Dashboard Guru / Wali Kelas'
                : 'Dashboard Murid / Wali Murid'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-1">
              Lihat Tampilan Dashboard:
            </span>
            <button
              type="button"
              onClick={() => setPreviewRole(UserRole.MURID)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                effectiveRole === UserRole.MURID
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Dashboard Murid</span>
            </button>

            <button
              type="button"
              onClick={() => setPreviewRole(UserRole.GURU)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                effectiveRole === UserRole.GURU
                  ? 'bg-indigo-700 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Dashboard Guru</span>
            </button>

            <button
              type="button"
              onClick={() => setPreviewRole(UserRole.TIM_BUDAYA)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                effectiveRole === UserRole.TIM_BUDAYA
                  ? 'bg-purple-700 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Dashboard Tim Budaya</span>
            </button>

            {actualRole === UserRole.ADMIN && (
              <button
                type="button"
                onClick={() => setPreviewRole(UserRole.ADMIN)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  effectiveRole === UserRole.ADMIN
                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Dashboard Admin</span>
              </button>
            )}
          </div>
        </div>
      )}

      {effectiveRole === UserRole.ADMIN ? (
        <AdminDashboardView {...props} />
      ) : effectiveRole === UserRole.TIM_BUDAYA ? (
        <TimBudayaDashboardView {...props} />
      ) : effectiveRole === UserRole.GURU ? (
        <TeacherDashboardView {...props} />
      ) : (
        <StudentParentDashboardView
          onNavigateChecklist={props.onNavigateChecklist}
          onNavigateExam={props.onNavigateExam}
          onNavigateAdabReport={props.onNavigateAdabReport}
          onNavigateAnalytics={props.onNavigateAnalytics}
          onNavigateBudaya={props.onNavigateBudaya}
        />
      )}
    </div>
  );
};
