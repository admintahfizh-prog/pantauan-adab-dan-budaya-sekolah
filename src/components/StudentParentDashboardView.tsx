import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  HeartHandshake,
  Moon,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTodayIsoDate } from '../data/initialData';
import { UserRole } from '../types';
import { BudayaSubTab } from './BudayaSekolahView';
import { DailyQuoteWidget } from './DailyQuoteWidget';
import { EmptyStudentState } from './EmptyStudentState';

interface StudentParentDashboardViewProps {
  onNavigateChecklist: () => void;
  onNavigateExam: () => void;
  onNavigateAdabReport: () => void;
  onNavigateAnalytics: () => void;
  onNavigateBudaya: (subTab: BudayaSubTab) => void;
}

export const StudentParentDashboardView: React.FC<StudentParentDashboardViewProps> = ({
  onNavigateChecklist,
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
    dailyLogs,
    getStudentDateLog,
    saveDailyLog,
    getStudentExam,
    computeStudentReportRows,
    getHomeroomTeacherByClass,
    budayaAwards,
    budayaViolations,
    schoolSettings,
  } = useApp();

  const isStudentRole = currentUser?.role === UserRole.MURID;
  const todayStr = getTodayIsoDate();

  const activeStudent =
    students.find((s) => s.id === selectedStudentId) || students[0];
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [certPreview, setCertPreview] = useState<{
    title: string;
    url: string;
  } | null>(null);

  if (!activeStudent) {
    return (
      <EmptyStudentState title="Dasbor Siswa & Orang Tua Belum Tersedia — Data Siswa Masih Kosong" />
    );
  }

  const homeroomTeacher = getHomeroomTeacherByClass(activeStudent.kelas);

  const todayLog = getStudentDateLog(activeStudent.id, todayStr);
  const examRecord = getStudentExam(activeStudent.id);
  const reportRows = computeStudentReportRows(activeStudent.id);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  // Logs for last 30 and 7 days
  const studentLogs30 = dailyLogs
    .filter((l) => l.studentId === activeStudent.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);

  const studentLogs7 = studentLogs30.slice(0, 7);

  // Compute 30-day statistics
  const totalDaysLogged = Math.max(studentLogs30.length, 1);
  const sholat5CompleteDays = studentLogs30.filter(
    (l) =>
      l.sholatWajib.subuh.done &&
      l.sholatWajib.dzuhur.done &&
      l.sholatWajib.ashar.done &&
      l.sholatWajib.maghrib.done &&
      l.sholatWajib.isya.done
  ).length;

  const subuhOnTimeDays = studentLogs30.filter(
    (l) => l.sholatWajib.subuh.done && l.sholatWajib.subuh.onTime
  ).length;

  const bangunTidurDays = studentLogs30.filter((l) => l.belajarMandiri.done).length;
  const tilawahDays = studentLogs30.filter((l) => l.tilawah.done).length;
  const dhuhaDays = studentLogs30.filter((l) => l.dhuha.done).length;
  const tugasAdabDays = studentLogs30.filter((l) => l.tugasAdab.done).length;

  // Overall 30-day completion percentage across 7 pillars
  const totalPillarPoints = studentLogs30.reduce((acc, l) => {
    const s5 =
      l.sholatWajib.subuh.done &&
      l.sholatWajib.dzuhur.done &&
      l.sholatWajib.ashar.done &&
      l.sholatWajib.maghrib.done &&
      l.sholatWajib.isya.done;
    const pts = [
      s5,
      l.dhuha.done,
      l.tilawah.done,
      l.dzikirDoa.done,
      l.puasaSunnah.done,
      l.belajarMandiri.done,
      l.tugasAdab.done,
    ].filter(Boolean).length;
    return acc + pts;
  }, 0);
  const overallAdabPct = Math.round(
    (totalPillarPoints / (totalDaysLogged * 7)) * 100
  );

  // Today's pillar count
  const todaySholatCount = Object.values(todayLog.sholatWajib).filter(
    (p) => p.done
  ).length;
  const todayPillarsDone = [
    todaySholatCount === 5,
    todayLog.dhuha.done,
    todayLog.tilawah.done,
    todayLog.dzikirDoa.done,
    todayLog.puasaSunnah.done,
    todayLog.belajarMandiri.done,
    todayLog.tugasAdab.done,
  ].filter(Boolean).length;

  // Practical Exam averages
  const shalatIndicators = examRecord.indicators.filter(
    (i) => i.category === 'Gerakan Sholat' || i.category === 'Bacaan Sholat'
  );
  const dzikirIndicators = examRecord.indicators.filter(
    (i) => i.category === "Dzikir Ba'da Sholat"
  );
  const doaIndicators = examRecord.indicators.filter(
    (i) => i.category === 'Doa Setelah Sholat'
  );

  const calcAvg = (arr: typeof examRecord.indicators) =>
    arr.length
      ? Math.round(arr.reduce((s, x) => s + x.score, 0) / arr.length)
      : 90;
  const toGrade = (sc: number) => (sc >= 85 ? 'A' : sc >= 75 ? 'B' : 'C');

  const avgShalat = calcAvg(shalatIndicators);
  const avgDzikir = calcAvg(dzikirIndicators);
  const avgDoa = calcAvg(doaIndicators);
  const avgTotalExam = Math.round((avgShalat + avgDzikir + avgDoa) / 3);

  // Budaya Sekolah: Awards & Violations for this student
  const studentAwards = budayaAwards.filter(
    (a) => a.studentId === activeStudent.id
  );
  const studentViolations = budayaViolations.filter(
    (v) => v.studentId === activeStudent.id
  );

  const totalRingan = studentViolations
    .filter((v) => v.tingkatan === 'Ringan')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const totalSedang = studentViolations
    .filter((v) => v.tingkatan === 'Sedang')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const totalBerat = studentViolations
    .filter((v) => v.tingkatan === 'Berat')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const totalViolationCount = totalRingan + totalSedang + totalBerat;

  const disciplineStatus =
    totalBerat > 0
      ? {
          label: 'Perlu Pembinaan Khusus',
          color: 'text-rose-700 dark:text-rose-400',
          bg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
        }
      : totalSedang > 0 || totalRingan >= 4
      ? {
          label: 'Pembinaan Wali Kelas',
          color: 'text-amber-700 dark:text-amber-400',
          bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
        }
      : {
          label: 'Sangat Tertib Budaya Sekolah',
          color: 'text-emerald-700 dark:text-emerald-400',
          bg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
        };

  const handleParentVerifyToday = () => {
    const nextVerified = !todayLog.parentVerified;
    saveDailyLog(
      {
        ...todayLog,
        parentVerified: nextVerified,
        parentVerifiedBy: activeStudent.parentName,
        parentVerifiedAt: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }) + ' WIB',
      },
      nextVerified
        ? `Paraf Orang Tua (${activeStudent.parentName})`
        : 'Batal Paraf Orang Tua'
    );
    triggerToast(
      nextVerified
        ? `Alhamdulillah, paraf Wali Murid (${activeStudent.parentName}) untuk hari ini berhasil disimpan.`
        : 'Paraf Wali Murid hari ini dibatalkan.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-3 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center justify-between no-print">
          <span>✓ {toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-emerald-700 hover:underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Daily Islamic Quote Widget */}
      <DailyQuoteWidget userName={activeStudent?.name} />

      {/* =====================================================================
          1. HERO BANNER: IDENTITAS MURID / WALI MURID & PINTASAN UTAMA
          ===================================================================== */}
      <div className="rounded-2xl border border-emerald-200 dark:border-slate-800 bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            {schoolSettings.logoAlAzharUrl && (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/95 p-2 shadow-md flex items-center justify-center shrink-0">
                <img
                  src={schoolSettings.logoAlAzharUrl}
                  alt="Logo Sekolah"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-200">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  Dashboard Ringkasan Murid & Wali Murid · {schoolSettings.schoolName}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Rekap Pantauan Adab, Ibadah & Kedisiplinan — {activeStudent.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-emerald-100/90">
                <span>
                  Kelas: <strong className="text-white">{activeStudent.kelas}</strong>
                </span>
                <span>·</span>
                <span className="font-mono">
                  NIS / NISN: <strong className="text-white">{activeStudent.nis} / {activeStudent.nisn}</strong>
                </span>
                <span>·</span>
                <span>
                  Orang Tua / Wali: <strong className="text-white">{activeStudent.parentName}</strong>
                </span>
                <span>·</span>
                <span>
                  Wali Kelas: <strong className="text-white">{homeroomTeacher?.name || 'Nurhadi, S.Pd'}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            {!isStudentRole && (
              <div className="flex items-center gap-2 bg-white/10 backdrop-blur-xs rounded-xl px-3 py-2 border border-white/20">
                <Users className="w-4 h-4 text-emerald-200 shrink-0" />
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id} className="text-slate-900">
                      [{s.kelas}] {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={onNavigateChecklist}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition-colors cursor-pointer shadow-xs"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Isi Checklist Hari Ini</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-3.5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Rekap</span>
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          2. EMPAT KARTU KPI RINGKASAN (ADAB, IBADAH, UJIAN SHOLAT & KEDISIPLINAN)
          ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Capaian Ibadah & Sholat 5 Waktu */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                1. Pantauan Ibadah Harian
              </span>
              <div className="mt-1 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {overallAdabPct}%
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Ketuntasan 7 Pilar (30 Hari Terakhir)
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Sun className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Sholat 5 Waktu Lengkap:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {sholat5CompleteDays} / 30 Hari
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Subuh Tepat Waktu (≤04:45):</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {subuhOnTimeDays} Hari ({todayLog.sholatWajib.subuh.time || '04:30'} WIB)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tilawah & Sholat Dhuha:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {tilawahDays} hr · {dhuhaDays} hr
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Bangun Pagi, Tidur Cepat & Tugas Adab */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                2. Bangun Pagi & Tidur Cepat
              </span>
              <div className="mt-1 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {bangunTidurDays}/30 <span className="text-base font-sans font-bold text-slate-500">Hari</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Disiplin waktu istirahat & bangun pagi
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Jam Bangun Pagi Hari Ini:</span>
              <span className="font-mono font-bold text-sky-700 dark:text-sky-400">
                {todayLog.belajarMandiri.jamBangunPagi || '04:15'} WIB
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Jam Tidur Cepat:</span>
              <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                {todayLog.belajarMandiri.jamTidurCepat || '21:00'} WIB
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Misi Tugas Adab Bulanan:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {tugasAdabDays} / 30 Hari
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Ujian Praktik Sholat, Dzikir & Doa */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                3. Nilai Praktik Ibadah
              </span>
              <div className="mt-1 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {avgTotalExam}{' '}
                <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                  ({toGrade(avgTotalExam)})
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Rata-rata Ujian Sholat, Dzikir & Doa
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Gerakan & Bacaan Sholat:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {avgShalat} ({toGrade(avgShalat)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Dzikir Ba&apos;da Sholat:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {avgDzikir} ({toGrade(avgDzikir)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Doa Setelah Sholat:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {avgDoa} ({toGrade(avgDoa)})
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Rekap Kedisiplinan & Budaya Sekolah */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                4. Kedisiplinan & Budaya
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                  {studentAwards.length} Prestasi
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span
                  className={`text-sm font-extrabold font-mono ${
                    totalViolationCount === 0
                      ? 'text-slate-600 dark:text-slate-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {totalViolationCount}x Pelanggaran
                </span>
              </div>
              <p className={`text-xs font-bold mt-1 ${disciplineStatus.color}`}>
                ✓ {disciplineStatus.label}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Pelanggaran Ringan:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {totalRingan} Kali
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Pelanggaran Sedang:</span>
              <span className="font-mono font-bold text-amber-600">
                {totalSedang} Kali
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Pelanggaran Berat:</span>
              <span className="font-mono font-bold text-rose-600">
                {totalBerat} Kali
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          3. STATUS PANTAUAN HARI INI & VERIFIKASI / PARAF WALI MURID
          ===================================================================== */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>Status Pantauan Harian Hari Ini ({todayStr})</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <p className="text-xs text-slate-500">
                Ringkasan pelaksanaan ibadah, jam Subuh, jam Bangun Pagi & Tidur Cepat hari ini.
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                {todayLog.isSubmitted ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>Sudah Dikirim ({todayLog.submittedAt?.split(' · ')[1] || 'Terkirim'})</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    <Clock className="w-3 h-3 text-amber-600" />
                    <span>Belum Dikirim (Draf)</span>
                  </span>
                )}

                {todayLog.isBerhalangan && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    <span>🌸 Berhalangan (Haid)</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <button
              type="button"
              onClick={handleParentVerifyToday}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                todayLog.parentVerified
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-xs'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>
                {todayLog.parentVerified
                  ? `✓ Sudah Diparaf Wali Murid (${activeStudent.parentName})`
                  : 'Berikan Paraf Wali Murid Hari Ini'}
              </span>
            </button>

            <button
              type="button"
              onClick={onNavigateChecklist}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              <span>Buka Detail Checklist ({todayPillarsDone}/7)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Sholat 5 Waktu & Jam Subuh */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
              <span>Sholat Wajib 5 Waktu</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400">
                {todaySholatCount}/5 Waktu
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { k: 'subuh', l: `Subuh (${todayLog.sholatWajib.subuh.time || '-'})` },
                  { k: 'dzuhur', l: 'Dzuhur' },
                  { k: 'ashar', l: 'Ashar' },
                  { k: 'maghrib', l: 'Maghrib' },
                  { k: 'isya', l: 'Isya' },
                ] as const
              ).map(({ k, l }) => {
                const done = todayLog.sholatWajib[k].done;
                return (
                  <span
                    key={k}
                    className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${
                      done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                    }`}
                  >
                    {done ? '✓ ' : ''}
                    {l}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Bangun Pagi & Tidur Cepat */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
              <span>Bangun Pagi, Tidur Cepat</span>
              <span
                className={
                  todayLog.belajarMandiri.done
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-600'
                }
              >
                {todayLog.belajarMandiri.done ? '✓ Tertib' : '▲ Belum'}
              </span>
            </div>
            <div className="font-mono text-slate-700 dark:text-slate-300">
              Bangun Pagi: <strong>{todayLog.belajarMandiri.jamBangunPagi || '04:15'} WIB</strong>
            </div>
            <div className="font-mono text-slate-700 dark:text-slate-300">
              Tidur Cepat: <strong>{todayLog.belajarMandiri.jamTidurCepat || '21:00'} WIB</strong>
            </div>
          </div>

          {/* Tilawah, Dhuha & Dzikir */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
              <span>Tilawah, Dhuha & Dzikir</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-mono">
                {[todayLog.tilawah.done, todayLog.dhuha.done, todayLog.dzikirDoa.done].filter(Boolean).length}/3
              </span>
            </div>
            <div className="text-slate-600 dark:text-slate-300 truncate">
              Tilawah: <strong>{todayLog.tilawah.done ? `${todayLog.tilawah.surah} (${todayLog.tilawah.ayatTerakhir})` : 'Belum'}</strong>
            </div>
            <div className="text-slate-600 dark:text-slate-300">
              Dhuha: <strong>{todayLog.dhuha.done ? `${todayLog.dhuha.rakaat} Rakaat` : 'Belum'}</strong> · Dzikir: <strong>{todayLog.dzikirDoa.done ? 'Selesai' : 'Belum'}</strong>
            </div>
          </div>

          {/* Tugas Adab & Verifikasi */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
              <span>Tugas Adab & Verifikasi</span>
              <span
                className={
                  todayLog.teacherVerified
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-600'
                }
              >
                {todayLog.teacherVerified ? '✓ Diverifikasi Guru' : 'Menunggu Guru'}
              </span>
            </div>
            <div className="text-slate-600 dark:text-slate-300 truncate">
              Misi: <strong>{todayLog.tugasAdab.judulTugas}</strong>
            </div>
            <div className="text-slate-500">
              Paraf Wali: <strong>{todayLog.parentVerified ? `Sudah (${todayLog.parentVerifiedBy})` : 'Belum Diparaf'}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          4. REKAPITULASI 7 PILAR ADAB & IBADAH (KONVERSI NILAI RAPORT ADAB)
          ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Rekapitulasi 7 Pilar Adab & Ibadah (30 Hari)
              </h2>
              <p className="text-xs text-slate-500">
                Ringkasan nilai predikat (A / B / C) dan ketuntasan bulanan untuk Raport Adab.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateAdabReport}
              className="no-print inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Lihat Raport Adab</span>
            </button>
          </div>

          <div className="space-y-3">
            {reportRows.map((row) => {
              const pct = Math.min(100, Math.round((row.monthlyCount / 30) * 100));
              return (
                <div
                  key={row.key}
                  className="rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {row.no}. {row.adab}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-500">
                        {row.monthlyCount}/30 Hari ({pct}%)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono font-extrabold text-xs ${
                          row.nilai === 'A'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : row.nilai === 'B'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        Nilai {row.nilai || 'A'}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        row.nilai === 'A'
                          ? 'bg-emerald-600'
                          : row.nilai === 'B'
                          ? 'bg-amber-500'
                          : 'bg-slate-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {row.deskripsi && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {row.deskripsi}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Riwayat 7 Hari Terakhir (Jam Subuh & Bangun Pagi/Tidur Cepat) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Pantauan 7 Hari Terakhir
                </h2>
                <p className="text-xs text-slate-500">
                  Rekap Jam Subuh, Jam Bangun Pagi & Tidur Cepat, serta Sholat 5 Waktu.
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateAnalytics}
                className="no-print text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Detail Analitik →
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                    <th className="py-2 px-2">Tanggal</th>
                    <th className="py-2 px-2">Jam Subuh</th>
                    <th className="py-2 px-2">Bangun & Tidur</th>
                    <th className="py-2 px-2 text-right">Sholat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studentLogs7.map((l) => {
                    const s5Count = Object.values(l.sholatWajib).filter(
                      (p) => p.done
                    ).length;
                    return (
                      <tr key={l.id}>
                        <td className="py-2.5 px-2 font-mono font-semibold text-slate-900 dark:text-white">
                          {l.date.slice(5)}
                        </td>
                        <td className="py-2.5 px-2 font-mono">
                          {l.sholatWajib.subuh.done ? (
                            <span
                              className={
                                l.sholatWajib.subuh.onTime
                                  ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                                  : 'text-amber-600'
                              }
                            >
                              {l.sholatWajib.subuh.time || '04:30'} WIB
                            </span>
                          ) : l.isBerhalangan ? (
                            <span className="text-rose-500 text-[10px] font-semibold">🌸 Haid</span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px]">
                          {l.belajarMandiri.done ? (
                            <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                              {l.belajarMandiri.jamBangunPagi || '04:15'} /{' '}
                              {l.belajarMandiri.jamTidurCepat || '21:00'}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold">
                          {l.isBerhalangan ? (
                            <span className="text-rose-600 dark:text-rose-400 font-semibold text-[10px] bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded">
                              🌸 Haid
                            </span>
                          ) : (
                            <span
                              className={
                                s5Count === 5
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-600'
                              }
                            >
                              {s5Count}/5
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Catatan Guru / Wali Kelas */}
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 p-3.5 space-y-1">
            <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center justify-between">
              <span>Catatan Pembinaan Guru / Wali Kelas</span>
              <button
                type="button"
                onClick={onNavigateExam}
                className="no-print text-[11px] underline cursor-pointer"
              >
                Lihat Ujian Sholat
              </button>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {todayLog.teacherNote || examRecord.generalFeedback}
            </p>
          </div>
        </div>
      </div>

      {/* =====================================================================
          5. REKAP KEDISIPLINAN & BUDAYA SEKOLAH (PENGHARGAAN & PELANGGARAN)
          ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel Penghargaan Murid */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Rekap Penghargaan & Prestasi ({studentAwards.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Catatan kejuaraan lomba, apresiasi adab & sertifikat murid
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateBudaya('PENGHARGAAN')}
              className="no-print text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Kelola / Tambah →
            </button>
          </div>

          {studentAwards.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Belum ada catatan penghargaan pada semester ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {studentAwards.map((aw, idx) => (
                <div
                  key={aw.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {aw.deskripsiRaport}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {aw.juara} · Tingkat {aw.tingkat} · <span className="font-mono">{aw.date}</span>
                    </div>
                  </div>
                  {aw.certificateDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setCertPreview({
                          title: aw.deskripsiRaport,
                          url: aw.certificateDataUrl!,
                        })
                      }
                      className="no-print shrink-0 inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-amber-700 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Sertifikat</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Panel Catatan Kedisiplinan / Pelanggaran */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 flex items-center justify-center">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Rekap Kedisiplinan & Pelanggaran ({studentViolations.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Pantauan kode pelanggaran tata tertib (Ringan, Sedang, Berat)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => onNavigateBudaya('RAPORT_BUDAYA')}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Raport Budaya →
              </button>
            </div>
          </div>

          {studentViolations.length === 0 ? (
            <div className="py-8 text-center space-y-1">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                Alhamdulillah, Zero Pelanggaran!
              </div>
              <p className="text-[11px] text-slate-500">
                Ananda sangat tertib mematuhi seluruh tata tertib Buku Budaya Sekolah.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {studentViolations.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white">
                        Kode {v.kode}
                      </span>
                      <span
                        className={`font-bold ${
                          v.tingkatan === 'Berat'
                            ? 'text-rose-600'
                            : v.tingkatan === 'Sedang'
                            ? 'text-amber-600'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Kategori {v.kategoriLabel || v.tingkatan}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-500">{v.date}</span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-1">
                      {v.deskripsi}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono font-extrabold text-sm text-rose-600 dark:text-rose-400">
                    {v.jumlahKali}x
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal Preview Sertifikat */}
      {certPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 no-print"
          onClick={() => setCertPreview(null)}
        >
          <div
            className="max-w-2xl w-full rounded-2xl bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {certPreview.title}
              </h4>
              <button
                type="button"
                onClick={() => setCertPreview(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex justify-center bg-slate-950 rounded-xl p-3 max-h-[70vh] overflow-auto">
              <img
                src={certPreview.url}
                alt={certPreview.title}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
