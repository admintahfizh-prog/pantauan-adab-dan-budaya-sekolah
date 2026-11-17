import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Clock,
  Flame,
  HeartHandshake,
  Moon,
  Printer,
  Sparkles,
  Sun,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName } from '../data/initialData';
import { DailyLog, UserRole } from '../types';
import { EmptyStudentState } from './EmptyStudentState';

function countLogPillarsDone(l: DailyLog): number {
  const s5 =
    l.sholatWajib.subuh.done &&
    l.sholatWajib.dzuhur.done &&
    l.sholatWajib.ashar.done &&
    l.sholatWajib.maghrib.done &&
    l.sholatWajib.isya.done;
  return [
    s5,
    l.dhuha.done,
    l.tilawah.done,
    l.dzikirDoa.done,
    l.puasaSunnah.done,
    l.belajarMandiri.done,
    l.tugasAdab.done,
  ].filter(Boolean).length;
}

export const AnalyticsAndHistoryView: React.FC = () => {
  const {
    currentUser,
    students,
    selectedStudentId,
    setSelectedStudentId,
    dailyLogs,
    computeStudentReportRows,
  } = useApp();

  const isStudentRole = currentUser?.role === UserRole.MURID;

  const [activeViewTab, setActiveViewTab] = useState<'WEEKLY' | 'MONTHLY' | 'SCHOOL_DASHBOARD'>(
    'WEEKLY'
  );

  // For Murid role, strictly lock activeStudent to the personal student account
  const activeStudent =
    (isStudentRole && currentUser?.studentId
      ? students.find((s) => s.id === currentUser.studentId)
      : undefined) ||
    students.find((s) => s.id === selectedStudentId) ||
    students[0];

  if (!activeStudent) {
    return (
      <EmptyStudentState title="Analitik & Riwayat Belum Tersedia — Data Siswa Masih Kosong" />
    );
  }

  const studentLogs30 = dailyLogs
    .filter((l) => l.studentId === activeStudent.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);

  // Current 7 days (chronological: oldest -> newest)
  const studentLogs7 = studentLogs30.slice(0, 7).reverse();
  // Previous 7 days (days 8 to 14) for week-over-week trend comparison
  const prevWeekLogs7 = studentLogs30.slice(7, 14).reverse();

  const reportRows = computeStudentReportRows(activeStudent.id);

  // =========================================================================
  // WEEKLY SUMMARY (RINGKASAN MINGGUAN) CALCULATIONS
  // =========================================================================
  const totalPossibleWeekly = Math.max(studentLogs7.length * 7, 1);
  const currentWeekPoints = studentLogs7.reduce(
    (sum, l) => sum + countLogPillarsDone(l),
    0
  );
  const prevWeekPoints = prevWeekLogs7.reduce(
    (sum, l) => sum + countLogPillarsDone(l),
    0
  );

  const currentWeekPct = Math.round((currentWeekPoints / totalPossibleWeekly) * 100);
  const prevWeekPct =
    prevWeekLogs7.length > 0
      ? Math.round((prevWeekPoints / (prevWeekLogs7.length * 7)) * 100)
      : currentWeekPct;
  const weekDeltaPct = currentWeekPct - prevWeekPct;

  // Per-pillar 7-day counts (this week vs last week)
  const sholat5Days = studentLogs7.filter(
    (l) =>
      l.sholatWajib.subuh.done &&
      l.sholatWajib.dzuhur.done &&
      l.sholatWajib.ashar.done &&
      l.sholatWajib.maghrib.done &&
      l.sholatWajib.isya.done
  ).length;
  const prevSholat5Days = prevWeekLogs7.filter(
    (l) =>
      l.sholatWajib.subuh.done &&
      l.sholatWajib.dzuhur.done &&
      l.sholatWajib.ashar.done &&
      l.sholatWajib.maghrib.done &&
      l.sholatWajib.isya.done
  ).length;

  const subuhOnTimeDays = studentLogs7.filter(
    (l) => l.sholatWajib.subuh.done && l.sholatWajib.subuh.onTime
  ).length;

  const dhuhaDays = studentLogs7.filter((l) => l.dhuha.done).length;
  const prevDhuhaDays = prevWeekLogs7.filter((l) => l.dhuha.done).length;
  const totalDhuhaRakaat = studentLogs7.reduce(
    (acc, l) => acc + (l.dhuha.done ? l.dhuha.rakaat : 0),
    0
  );

  const tilawahDays = studentLogs7.filter((l) => l.tilawah.done).length;
  const prevTilawahDays = prevWeekLogs7.filter((l) => l.tilawah.done).length;
  const totalTilawahPages = studentLogs7.reduce(
    (acc, l) => acc + (l.tilawah.done ? l.tilawah.jmlHalaman : 0),
    0
  );

  const dzikirDays = studentLogs7.filter((l) => l.dzikirDoa.done).length;
  const prevDzikirDays = prevWeekLogs7.filter((l) => l.dzikirDoa.done).length;

  const belajarDays = studentLogs7.filter((l) => l.belajarMandiri.done).length;
  const prevBelajarDays = prevWeekLogs7.filter((l) => l.belajarMandiri.done).length;
  const totalBelajarMinutes = studentLogs7.reduce(
    (acc, l) => acc + (l.belajarMandiri.done ? l.belajarMandiri.durasiMenit : 0),
    0
  );

  const adabDays = studentLogs7.filter((l) => l.tugasAdab.done).length;
  const prevAdabDays = prevWeekLogs7.filter((l) => l.tugasAdab.done).length;
  const puasaDays = studentLogs7.filter((l) => l.puasaSunnah.done).length;

  // Determine strongest pillar and focus pillar for weekly insight
  const pillarRankings = [
    { name: 'Sholat Wajib 5 Waktu', days: sholat5Days },
    { name: 'Sholat Dhuha', days: dhuhaDays },
    { name: "Tilawah Al-Qur'an", days: tilawahDays },
    { name: "Dzikir & Doa Ba'da Sholat", days: dzikirDays },
    { name: 'Bangun Pagi, Tidur Cepat', days: belajarDays },
    { name: 'Misi Tugas Adab', days: adabDays },
  ].sort((a, b) => b.days - a.days);

  const strongestPillar = pillarRankings[0];
  const focusPillar = pillarRankings[pillarRankings.length - 1];

  // School-wide visual analytics calculation
  const classSummary = ALL_CLASSES.map((kelas) => {
    const classStudents = students.filter((s) => normalizeClassName(s.kelas) === kelas);
    const classLogs = dailyLogs.filter((l) =>
      classStudents.some((s) => s.id === l.studentId)
    );
    const totalPossible = classLogs.length || 1;
    const sholat5Rate = Math.round(
      (classLogs.filter(
        (l) =>
          l.sholatWajib.subuh.done &&
          l.sholatWajib.dzuhur.done &&
          l.sholatWajib.ashar.done &&
          l.sholatWajib.maghrib.done &&
          l.sholatWajib.isya.done
      ).length /
        totalPossible) *
        100
    );
    const subuhOnTimeRate = Math.round(
      (classLogs.filter((l) => l.sholatWajib.subuh.done && l.sholatWajib.subuh.onTime).length /
        totalPossible) *
        100
    );
    const tilawahRate = Math.round(
      (classLogs.filter((l) => l.tilawah.done).length / totalPossible) * 100
    );
    const dhuhaRate = Math.round(
      (classLogs.filter((l) => l.dhuha.done).length / totalPossible) * 100
    );

    return {
      kelas,
      studentCount: classStudents.length,
      sholat5Rate,
      subuhOnTimeRate,
      tilawahRate,
      dhuhaRate,
    };
  });

  // SVG Ring Gauge parameters
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (currentWeekPct / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard Analitik Visual & Ringkasan Mingguan (Weekly Summary)
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Kartu grafis tren kedisiplinan adab & ibadah 7 hari terakhir, matriks evaluasi 30 hari, serta rekap performa karakter.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isStudentRole ? (
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.kelas})
                </option>
              ))}
            </select>
          ) : (
            <span className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Grafik Pribadi Murid Sesuai Akun: {activeStudent.name} ({activeStudent.kelas} · NIS: {activeStudent.nis})
            </span>
          )}

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Ekspor Analitik ke PDF</span>
          </button>
        </div>
      </div>

      {/* Segmented Mode Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit no-print">
        <button
          onClick={() => setActiveViewTab('WEEKLY')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeViewTab === 'WEEKLY' || (isStudentRole && activeViewTab === 'SCHOOL_DASHBOARD')
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Ringkasan Mingguan (Weekly Summary 7 Hari)
        </button>
        <button
          onClick={() => setActiveViewTab('MONTHLY')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeViewTab === 'MONTHLY'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Riwayat Progres Bulanan (Evaluasi 30 Hari)
        </button>
        {!isStudentRole && (
          <button
            onClick={() => setActiveViewTab('SCHOOL_DASHBOARD')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeViewTab === 'SCHOOL_DASHBOARD'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Dashboard Visual Performa Sekolah
          </button>
        )}
      </div>

      {/* =====================================================================
          TAB 1: RINGKASAN MINGGUAN (WEEKLY SUMMARY GRAPHIC CARDS) & ANALITIK 7 HARI
          ===================================================================== */}
      {(activeViewTab === 'WEEKLY' || (isStudentRole && activeViewTab === 'SCHOOL_DASHBOARD')) && (
        <div className="space-y-6">
          {/* 1. HERO WEEKLY SUMMARY GRAPHIC CARD (SKOR KEDISIPLINAN & TREN MINGGUAN) */}
          <div className="rounded-2xl border-2 border-emerald-200 dark:border-slate-800 bg-gradient-to-br from-emerald-50/90 via-white to-sky-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 p-5 sm:p-6 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Left (5 cols): Circular Radial Gauge & Overall Discipline Score */}
              <div className="lg:col-span-5 flex items-center gap-5 border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-slate-800 pb-4 lg:pb-0 lg:pr-5">
                <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      stroke="currentColor"
                      strokeWidth="10"
                      fill="transparent"
                      className="text-slate-200 dark:text-slate-800"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      stroke="currentColor"
                      strokeWidth="10"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      strokeLinecap="round"
                      fill="transparent"
                      className={
                        currentWeekPct >= 80
                          ? 'text-emerald-600'
                          : currentWeekPct >= 60
                          ? 'text-amber-500'
                          : 'text-rose-500'
                      }
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-extrabold font-mono text-slate-900 dark:text-white">
                      {currentWeekPct}%
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase">
                      Minggu Ini
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Ringkasan Mingguan · Weekly Summary</span>
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                    {activeStudent.name} · Kelas {activeStudent.kelas}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {currentWeekPoints}/{totalPossibleWeekly} Pilar Tuntas
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-bold ${
                        weekDeltaPct >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {weekDeltaPct >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      {weekDeltaPct >= 0 ? `+${weekDeltaPct}%` : `${weekDeltaPct}%`} vs Minggu Lalu
                    </span>
                  </div>
                </div>
              </div>

              {/* Right (7 cols): Weekly Highlight Insights (Strongest Habit, Subuh Streak, Focus Habit) */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-emerald-200 dark:border-slate-700 p-3.5 space-y-1 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    <span>🏆 Pilar Terbaik</span>
                    <Award className="w-4 h-4" />
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {strongestPillar.name}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Disiplin {strongestPillar.days}/7 hari minggu ini
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-sky-200 dark:border-slate-700 p-3.5 space-y-1 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-bold text-sky-700 dark:text-sky-400">
                    <span>🌅 Disiplin Subuh</span>
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white font-mono">
                    {subuhOnTimeDays}/7 Hari Tepat Waktu
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Sebelum batas pukul 04:45 WIB
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-amber-200 dark:border-slate-700 p-3.5 space-y-1 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-400">
                    <span>🎯 Fokus Penguatan</span>
                    <Flame className="w-4 h-4" />
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {focusPillar.name}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Capaian {focusPillar.days}/7 hari · Yuk tingkatkan!
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. 6 KARTU GRAFIS TREN KEDISIPLINAN PER PILAR (EASY-TO-UNDERSTAND VISUAL CARDS) */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Kartu Grafis Tren Kedisiplinan 7 Hari Terakhir per Pilar Ibadah & Adab
              </h3>
              <span className="text-xs text-slate-500">
                Grafik batang harian (kiri ke kanan: 7 hari terakhir)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* CARD 1: SHOLAT WAJIB 5 WAKTU */}
              <div className="rounded-2xl border border-sky-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-4 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <Sun className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Sholat Wajib 5 Waktu
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Ketertiban 5 waktu & tepat waktu
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold font-mono ${
                      sholat5Days >= prevSholat5Days
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {sholat5Days >= prevSholat5Days
                      ? `▲ +${sholat5Days - prevSholat5Days} hr`
                      : `▼ ${sholat5Days - prevSholat5Days} hr`}
                  </span>
                </div>

                {/* Mini 7-Day Bar Chart for Sholat 5 Waktu */}
                <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2 px-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2">
                  {studentLogs7.map((l) => {
                    const count5 = Object.values(l.sholatWajib).filter((p) => p.done).length;
                    const hPct = Math.max(15, Math.round((count5 / 5) * 100));
                    return (
                      <div key={l.id} className="flex flex-col items-center gap-1 h-full justify-end">
                        <div className="w-full bg-slate-200/70 dark:bg-slate-700 rounded-t h-12 flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-t transition-all ${
                              count5 === 5 ? 'bg-sky-600' : 'bg-amber-400'
                            }`}
                            style={{ height: `${hPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-slate-500">
                          {l.date.slice(8)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Lengkap 5 Waktu:</span>
                  <span className="font-mono font-extrabold text-sky-700 dark:text-sky-400">
                    {sholat5Days} / 7 Hari ({Math.round((sholat5Days / 7) * 100)}%)
                  </span>
                </div>
              </div>

              {/* CARD 2: TILAWAH AL-QUR'AN */}
              <div className="rounded-2xl border border-emerald-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-4 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Tilawah Al-Qur&apos;an
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Total {totalTilawahPages} halaman minggu ini
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold font-mono ${
                      tilawahDays >= prevTilawahDays
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {tilawahDays >= prevTilawahDays
                      ? `▲ +${tilawahDays - prevTilawahDays} hr`
                      : `▼ ${tilawahDays - prevTilawahDays} hr`}
                  </span>
                </div>

                {/* Mini 7-Day Bar Chart for Tilawah */}
                <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2 px-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2">
                  {studentLogs7.map((l) => {
                    const pages = l.tilawah.done ? l.tilawah.jmlHalaman : 0;
                    const hPct = pages > 0 ? Math.min(100, Math.max(35, pages * 40)) : 12;
                    return (
                      <div key={l.id} className="flex flex-col items-center gap-1 h-full justify-end">
                        <div className="w-full bg-slate-200/70 dark:bg-slate-700 rounded-t h-12 flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-t transition-all ${
                              l.tilawah.done ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                            style={{ height: `${hPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-slate-500">
                          {l.date.slice(8)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Konsistensi Tilawah:</span>
                  <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
                    {tilawahDays} / 7 Hari ({totalTilawahPages} Hlm)
                  </span>
                </div>
              </div>

              {/* CARD 3: SHOLAT DHUHA */}
              <div className="rounded-2xl border border-amber-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-4 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Sun className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Pembiasaan Sholat Dhuha
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Total {totalDhuhaRakaat} rakaat minggu ini
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold font-mono ${
                      dhuhaDays >= prevDhuhaDays
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {dhuhaDays >= prevDhuhaDays
                      ? `▲ +${dhuhaDays - prevDhuhaDays} hr`
                      : `▼ ${dhuhaDays - prevDhuhaDays} hr`}
                  </span>
                </div>

                {/* Mini 7-Day Bar Chart for Dhuha */}
                <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2 px-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2">
                  {studentLogs7.map((l) => {
                    const rakaat = l.dhuha.done ? l.dhuha.rakaat : 0;
                    const hPct = rakaat > 0 ? Math.min(100, Math.max(45, rakaat * 22)) : 12;
                    return (
                      <div key={l.id} className="flex flex-col items-center gap-1 h-full justify-end">
                        <div className="w-full bg-slate-200/70 dark:bg-slate-700 rounded-t h-12 flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-t transition-all ${
                              l.dhuha.done ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                            style={{ height: `${hPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-slate-500">
                          {l.date.slice(8)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Pelaksanaan Dhuha:</span>
                  <span className="font-mono font-extrabold text-amber-700 dark:text-amber-400">
                    {dhuhaDays} / 7 Hari ({totalDhuhaRakaat} Rakaat)
                  </span>
                </div>
              </div>

              {/* CARD 4: DZIKIR & DOA BA'DA SHOLAT */}
              <div className="rounded-2xl border border-violet-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-4 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                      <Moon className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Dzikir & Doa Ba&apos;da Sholat
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Ketertiban wirid & doa harian
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold font-mono ${
                      dzikirDays >= prevDzikirDays
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {dzikirDays >= prevDzikirDays
                      ? `▲ +${dzikirDays - prevDzikirDays} hr`
                      : `▼ ${dzikirDays - prevDzikirDays} hr`}
                  </span>
                </div>

                {/* Mini 7-Day Bar Chart for Dzikir */}
                <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2 px-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2">
                  {studentLogs7.map((l) => {
                    const dzCount = [
                      l.dzikirDoa.subuh,
                      l.dzikirDoa.dzuhur,
                      l.dzikirDoa.ashar,
                      l.dzikirDoa.maghrib,
                      l.dzikirDoa.isya,
                    ].filter(Boolean).length;
                    const hPct = l.dzikirDoa.done
                      ? Math.max(40, Math.round((Math.max(dzCount, 3) / 5) * 100))
                      : 12;
                    return (
                      <div key={l.id} className="flex flex-col items-center gap-1 h-full justify-end">
                        <div className="w-full bg-slate-200/70 dark:bg-slate-700 rounded-t h-12 flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-t transition-all ${
                              l.dzikirDoa.done ? 'bg-violet-600' : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                            style={{ height: `${hPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-slate-500">
                          {l.date.slice(8)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Ketuntasan Dzikir:</span>
                  <span className="font-mono font-extrabold text-violet-700 dark:text-violet-400">
                    {dzikirDays} / 7 Hari ({Math.round((dzikirDays / 7) * 100)}%)
                  </span>
                </div>
              </div>

              {/* CARD 5: BANGUN PAGI, TIDUR CEPAT */}
              <div className="rounded-2xl border border-indigo-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-4 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Bangun Pagi, Tidur Cepat
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Ketertiban jam bangun pagi & jam tidur malam
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold font-mono ${
                      belajarDays >= prevBelajarDays
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {belajarDays >= prevBelajarDays
                      ? `▲ +${belajarDays - prevBelajarDays} hr`
                      : `▼ ${belajarDays - prevBelajarDays} hr`}
                  </span>
                </div>

                {/* Mini 7-Day Bar Chart for Bangun Pagi, Tidur Cepat */}
                <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2 px-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2">
                  {studentLogs7.map((l) => {
                    const hPct = l.belajarMandiri.done ? 95 : 15;
                    return (
                      <div key={l.id} className="flex flex-col items-center gap-1 h-full justify-end" title={l.belajarMandiri.done ? `Bangun ${l.belajarMandiri.jamBangunPagi || '04:15'} · Tidur ${l.belajarMandiri.jamTidurCepat || '21:00'}` : 'Belum'}>
                        <div className="w-full bg-slate-200/70 dark:bg-slate-700 rounded-t h-12 flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-t transition-all ${
                              l.belajarMandiri.done
                                ? 'bg-indigo-600'
                                : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                            style={{ height: `${hPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-slate-500">
                          {l.date.slice(8)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Ketertiban Bangun & Tidur:</span>
                  <span className="font-mono font-extrabold text-indigo-700 dark:text-indigo-400">
                    {belajarDays} / 7 Hari ({Math.round((belajarDays / 7) * 100)}%)
                  </span>
                </div>
              </div>

              {/* CARD 6: MISI TUGAS ADAB & PUASA SUNNAH */}
              <div className="rounded-2xl border border-rose-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-4 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <HeartHandshake className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Tugas Adab & Puasa Sunnah
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Birrul walidain & puasa ({puasaDays} hr puasa)
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold font-mono ${
                      adabDays >= prevAdabDays
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {adabDays >= prevAdabDays
                      ? `▲ +${adabDays - prevAdabDays} hr`
                      : `▼ ${adabDays - prevAdabDays} hr`}
                  </span>
                </div>

                {/* Mini 7-Day Bar Chart for Tugas Adab & Puasa */}
                <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2 px-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2">
                  {studentLogs7.map((l) => {
                    const hPct =
                      l.tugasAdab.done && l.puasaSunnah.done
                        ? 100
                        : l.tugasAdab.done || l.puasaSunnah.done
                        ? 65
                        : 12;
                    return (
                      <div key={l.id} className="flex flex-col items-center gap-1 h-full justify-end">
                        <div className="w-full bg-slate-200/70 dark:bg-slate-700 rounded-t h-12 flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-t transition-all ${
                              l.tugasAdab.done ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                            style={{ height: `${hPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-slate-500">
                          {l.date.slice(8)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Misi Adab & Puasa:</span>
                  <span className="font-mono font-extrabold text-rose-600 dark:text-rose-400">
                    Adab {adabDays}/7 · Puasa {puasaDays} Hr
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. GRAFIK GABUNGAN SKOR HARIAN & TABEL RINCIAN 7 HARI */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Grafik Skor Gabungan 7 Pilar Harian & Tabel Rincian Mingguan · {activeStudent.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Menampilkan total ketuntasan 7 pilar adab setiap hari beserta jam bangun Sholat Subuh dan bacaan Tilawah.
                </p>
              </div>
              <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                Target Ideal: ≥ 6/7 Pilar per Hari
              </span>
            </div>

            <div className="grid grid-cols-7 gap-3 items-end h-48 pt-6 pb-2 px-2 border-b border-slate-200 dark:border-slate-800">
              {studentLogs7.map((l) => {
                const score = countLogPillarsDone(l);
                const pct = Math.round((score / 7) * 100);

                return (
                  <div key={l.id} className="flex flex-col items-center h-full justify-end gap-2">
                    <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                      {score}/7
                    </span>
                    <div className="w-full max-w-[44px] bg-slate-100 dark:bg-slate-800 rounded-t-lg h-32 flex items-end overflow-hidden">
                      <div
                        className={`w-full transition-all rounded-t-lg ${
                          score >= 6
                            ? 'bg-emerald-600'
                            : score >= 4
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {l.date.slice(5)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Subuh Wake-up Time & Tilawah Weekly Table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3">Jam Sholat Subuh</th>
                    <th className="py-2.5 px-3">Bangun Pagi & Tidur Cepat</th>
                    <th className="py-2.5 px-3">Sholat 5 Waktu</th>
                    <th className="py-2.5 px-3">Sholat Dhuha</th>
                    <th className="py-2.5 px-3">Surat & Ayat Tilawah</th>
                    <th className="py-2.5 px-3 text-right">Tugas Adab</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {studentLogs7.map((l) => {
                    const count5 = Object.values(l.sholatWajib).filter((p) => p.done).length;
                    return (
                      <tr key={l.id}>
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-900 dark:text-white">
                          {l.date}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          <span
                            className={
                              l.sholatWajib.subuh.onTime
                                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                : 'text-amber-600'
                            }
                          >
                            {l.sholatWajib.subuh.time || '-'} WIB
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {l.belajarMandiri.done ? (
                            <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                              Bangun {l.belajarMandiri.jamBangunPagi || '04:15'} · Tidur {l.belajarMandiri.jamTidurCepat || '21:00'}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono">{count5}/5 Waktu</td>
                        <td className="py-2.5 px-3 font-mono">
                          {l.dhuha.done ? `${l.dhuha.rakaat} Rakaat` : '-'}
                        </td>
                        <td className="py-2.5 px-3">
                          {l.tilawah.done ? `${l.tilawah.surah} (${l.tilawah.ayatTerakhir})` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {l.tugasAdab.done ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              ✓ Selesai
                            </span>
                          ) : (
                            <span className="text-amber-600">▲ Belum</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: RIWAYAT PROGRES BULANAN (EVALUASI JANGKA PANJANG 30 HARI)
          ===================================================================== */}
      {activeViewTab === 'MONTHLY' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Rekapitulasi Progres Bulanan (30 Hari) & Konversi Nilai Raport (X) · {activeStudent.name}
              </h2>
              <p className="text-xs text-slate-500">
                Setiap kotak merepresentasikan ketuntasan harian selama 30 hari terakhir. Total capaian (X) menentukan Nilai Raport Adab (A: ≥ 20, B: 15–24, C: ≤ 14).
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                    <th className="py-3 px-3">Aspek Adab & Ibadah</th>
                    <th className="py-3 px-3">Matriks Riwayat 30 Hari Terakhir</th>
                    <th className="py-3 px-3 text-right">Skor Bulanan (X)</th>
                    <th className="py-3 px-3 text-center">Predikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {reportRows.map((row) => {
                    const dayStatuses = studentLogs30
                      .slice()
                      .reverse()
                      .map((l) => {
                        if (row.key === 'shalatWajib') {
                          return (
                            l.sholatWajib.subuh.done &&
                            l.sholatWajib.dzuhur.done &&
                            l.sholatWajib.ashar.done &&
                            l.sholatWajib.maghrib.done &&
                            l.sholatWajib.isya.done
                          );
                        }
                        if (row.key === 'shalatDhuha') return l.dhuha.done;
                        if (row.key === 'tilawah') return l.tilawah.done;
                        if (row.key === 'dzikirDoa') return l.dzikirDoa.done;
                        if (row.key === 'puasaSunah') return l.puasaSunnah.done;
                        if (row.key === 'belajarMandiri') return l.belajarMandiri.done;
                        return l.tugasAdab.done;
                      });

                    return (
                      <tr key={row.key}>
                        <td className="py-3.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.no}. {row.adab}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-1">
                            {dayStatuses.map((done, dIdx) => (
                              <div
                                key={dIdx}
                                title={`Hari ke-${dIdx + 1}: ${done ? 'Terlaksana' : 'Tidak'}`}
                                className={`w-3.5 h-5 rounded-xs ${
                                  done
                                    ? 'bg-emerald-600 dark:bg-emerald-500'
                                    : 'bg-slate-200 dark:bg-slate-800'
                                }`}
                              />
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {row.monthlyCount} / 30 Hari
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono font-bold">
                          <span
                            className={
                              row.nilai === 'A'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : row.nilai === 'B'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                            }
                          >
                            {row.nilai || 'A'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: DASHBOARD ANALITIK VISUAL KESELURUHAN SEKOLAH
          ===================================================================== */}
      {activeViewTab === 'SCHOOL_DASHBOARD' && !isStudentRole && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {classSummary.map((cls) => (
              <div
                key={cls.kelas}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Performa Kelas {cls.kelas}
                    </h3>
                    <p className="text-xs text-slate-500">{cls.studentCount} Murid Terdaftar</p>
                  </div>
                  <span className="text-sm font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    Rata-rata {Math.round((cls.sholat5Rate + cls.tilawahRate + cls.dhuhaRate) / 3)}%
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-600 dark:text-slate-400">Ketertiban Sholat 5 Waktu</span>
                      <span className="font-mono font-semibold">{cls.sholat5Rate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${cls.sholat5Rate}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-600 dark:text-slate-400">Sholat Subuh Tepat Waktu (≤ 04:45)</span>
                      <span className="font-mono font-semibold">{cls.subuhOnTimeRate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${cls.subuhOnTimeRate}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-600 dark:text-slate-400">Konsistensi Tilawah Al-Qur&apos;an</span>
                      <span className="font-mono font-semibold">{cls.tilawahRate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-600 rounded-full"
                        style={{ width: `${cls.tilawahRate}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-600 dark:text-slate-400">Pembiasaan Sholat Dhuha</span>
                      <span className="font-mono font-semibold">{cls.dhuhaRate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{ width: `${cls.dhuhaRate}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
