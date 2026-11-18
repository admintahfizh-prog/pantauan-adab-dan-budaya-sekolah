import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CloudOff,
  Eye,
  HeartHandshake,
  Image as ImageIcon,
  Moon,
  Sparkles,
  Sun,
  Upload,
  UserCheck,
  X,
  Heart,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName, QURAN_SURAHS } from '../data/initialData';
import { DailyLog, PrayerMode, UserRole } from '../types';
import { EmptyStudentState } from './EmptyStudentState';
import { ModalPortal } from './ModalPortal';
const proofTilawahImg = '/assets/images/adab_proof_tilawah_home_1790646102822.jpg';
const proofAdabHomeImg = '/assets/images/adab_proof_helping_parents_1790646118348.jpg';

const PRAYER_NAMES: {
  key: keyof DailyLog['sholatWajib'];
  label: string;
  defaultTime: string;
  deadlineTime: string;
  requireTimeHighlight?: boolean;
}[] = [
  { key: 'subuh', label: 'Sholat Subuh', defaultTime: '04:28', deadlineTime: '04:45', requireTimeHighlight: true },
  { key: 'dzuhur', label: 'Sholat Dzuhur', defaultTime: '12:05', deadlineTime: '14:45' },
  { key: 'ashar', label: 'Sholat Ashar', defaultTime: '15:20', deadlineTime: '17:35' },
  { key: 'maghrib', label: 'Sholat Maghrib', defaultTime: '17:55', deadlineTime: '18:55' },
  { key: 'isya', label: 'Sholat Isya', defaultTime: '19:10', deadlineTime: '21:30' },
];

export const DailyChecklistView: React.FC = () => {
  const {
    currentUser,
    schoolSettings,
    getHomeroomTeacherByClass,
    students,
    selectedStudentId,
    setSelectedStudentId,
    selectedDate,
    setSelectedDate,
    getStudentDateLog,
    saveDailyLog,
    sendInstantReminder,
    focusModeEnabled,
    setFocusModeEnabled,
    focusAlerts,
    resetDismissedFocusAlerts,
    isOnline,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  const activeStudent =
    students.find((s) => s.id === selectedStudentId) || students[0];
  const [checklistClassFilter, setChecklistClassFilter] = useState<string>(
    normalizeClassName(activeStudent?.kelas || '7A Tahfizh')
  );
  if (!activeStudent) {
    return (
      <EmptyStudentState title="Checklist Harian Belum Tersedia — Data Siswa Masih Kosong" />
    );
  }
  const log = getStudentDateLog(activeStudent.id, selectedDate);

  const triggerSaveFeedback = (msg: string) => {
    setSaveBanner(msg);
    setTimeout(() => {
      setSaveBanner(null);
    }, 2500);
  };

  // Compute completion metrics & missing daily targets for Instant Notification Banner
  const isBerhalangan = Boolean(log.isBerhalangan);
  const sholatDoneCount = Object.values(log.sholatWajib).filter((p) => p.done).length;
  const missingTargets: string[] = [];

  // Fiqh Rukhshah: if student is in menstrual period (haid), sholat fardhu, subuh time, and dhuha are excused
  if (!isBerhalangan) {
    if (sholatDoneCount < 5) {
      missingTargets.push(`Sholat Wajib (${sholatDoneCount}/5 waktu)`);
    }
    if (!log.sholatWajib.subuh.time) {
      missingTargets.push('Keterangan Jam Sholat Subuh');
    }
    if (!log.dhuha.done) {
      missingTargets.push('Sholat Sunnah Dhuha');
    }
  }

  if (!log.tilawah.done || !log.tilawah.surah || !log.tilawah.ayatTerakhir) {
    missingTargets.push('Tilawah Al-Qur\'an (Surat & Ayat Terakhir)');
  }
  if (!log.dzikirDoa.done) {
    missingTargets.push('Dzikir & Do\'a Ba\'da Sholat Wajib');
  }
  if (!log.belajarMandiri.done) {
    missingTargets.push('Bangun Pagi & Tidur Cepat');
  }
  if (!log.tugasAdab.done || !log.tugasAdab.photoDataUrl) {
    missingTargets.push('Tugas Adab & Bukti Foto');
  }

  const totalPillarCompleted = [
    isBerhalangan ? true : sholatDoneCount === 5,
    isBerhalangan ? true : log.dhuha.done,
    log.tilawah.done,
    log.dzikirDoa.done,
    isBerhalangan ? true : log.puasaSunnah.done,
    log.belajarMandiri.done,
    log.tugasAdab.done,
  ].filter(Boolean).length;

  const handleToggleBerhalangan = (active: boolean, note?: string) => {
    const updated: DailyLog = {
      ...log,
      isBerhalangan: active,
      berhalanganNote: note !== undefined ? note : (log.berhalanganNote || 'Haid / Udzur Syar\'i'),
    };
    saveDailyLog(
      updated,
      active
        ? `Status Berhalangan Syar'i (Haid) Diaktifkan`
        : `Status Berhalangan Syar'i (Haid) Dinonaktifkan (Suci)`
    );
    triggerSaveFeedback(
      active
        ? 'Status Berhalangan Syar\'i (Haid) aktif: Diberikan rukhshah ibadah sholat.'
        : 'Status Suci aktif: Ibadah sholat wajib kembali diwajibkan.'
    );
  };

  const handleSubmitChecklist = (submitStatus: boolean) => {
    const nowTime =
      new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
      ' WIB';
    const updated: DailyLog = {
      ...log,
      isSubmitted: submitStatus,
      submittedAt: submitStatus ? `${selectedDate} · ${nowTime}` : undefined,
      submittedBy: submitStatus
        ? (currentUser?.name || activeStudent.name)
        : undefined,
    };
    saveDailyLog(
      updated,
      submitStatus
        ? `Konfirmasi Kirim Checklist Harian (${activeStudent.name})`
        : `Buka Kembali Checklist Harian (${activeStudent.name})`
    );
    triggerSaveFeedback(
      submitStatus
        ? 'Alhamdulillah! Checklist harian telah dikonfirmasi dan dikirim.'
        : 'Status checklist dikembalikan ke Draf untuk pengeditan.'
    );
  };

  const handleTogglePrayer = (key: keyof DailyLog['sholatWajib']) => {
    const current = log.sholatWajib[key];
    const nextDone = !current.done;
    const updated: DailyLog = {
      ...log,
      sholatWajib: {
        ...log.sholatWajib,
        [key]: {
          ...current,
          done: nextDone,
          time: key === 'subuh' ? (nextDone && !current.time ? '04:30' : current.time) : '',
        },
      },
    };
    saveDailyLog(updated, `Update Sholat ${key.toUpperCase()}`);
    triggerSaveFeedback(`Status Sholat ${key.toUpperCase()} diperbarui secara real-time.`);
  };

  const handlePrayerTimeChange = (key: keyof DailyLog['sholatWajib'], timeValue: string) => {
    const current = log.sholatWajib[key];
    let onTime = true;
    if (key === 'subuh' && timeValue) {
      const [h, m] = timeValue.split(':').map(Number);
      onTime = h < 4 || (h === 4 && m <= 45);
    }
    const updated: DailyLog = {
      ...log,
      sholatWajib: {
        ...log.sholatWajib,
        [key]: {
          ...current,
          time: timeValue,
          onTime,
          done: Boolean(timeValue) || current.done,
        },
      },
    };
    saveDailyLog(updated, `Input Jam Sholat ${key.toUpperCase()} (${timeValue})`);
  };

  const handlePrayerModeChange = (key: keyof DailyLog['sholatWajib'], mode: PrayerMode) => {
    const current = log.sholatWajib[key];
    const updated: DailyLog = {
      ...log,
      sholatWajib: {
        ...log.sholatWajib,
        [key]: {
          ...current,
          mode,
        },
      },
    };
    saveDailyLog(updated, `Ubah Cara Pelaksanaan Sholat ${key.toUpperCase()}`);
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 800;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.8);
          const nowTime =
            new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
            ' WIB';
          const updated: DailyLog = {
            ...log,
            tugasAdab: {
              ...log.tugasAdab,
              done: true,
              photoDataUrl: compressedDataUrl,
              photoFileName: file.name,
              uploadedAt: `${selectedDate} · ${nowTime}`,
            },
          };
          saveDailyLog(updated, `Unggah Bukti Foto Tugas Adab (${file.name})`);
          triggerSaveFeedback('Bukti file foto Tugas Adab berhasil diunggah dan disimpan.');
        }
      };
      if (typeof ev.target?.result === 'string') {
        img.src = ev.target.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseSamplePhoto = (sampleUrl: string, sampleTitle: string) => {
    const nowTime =
      new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    const updated: DailyLog = {
      ...log,
      tugasAdab: {
        ...log.tugasAdab,
        done: true,
        judulTugas: sampleTitle,
        photoDataUrl: sampleUrl,
        photoFileName: 'bukti_adab_harian.jpg',
        uploadedAt: `${selectedDate} · ${nowTime}`,
      },
    };
    saveDailyLog(updated, 'Unggah Contoh Bukti Foto Tugas Adab');
    triggerSaveFeedback('Bukti foto Tugas Adab berhasil dilampirkan.');
  };

  return (
    <div className="space-y-6">
      {/* Top Filter & Context Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Checklist Harian Adab & Ibadah Murid
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {activeStudent.name}
            </span>
            <span>·</span>
            <span className="font-mono">
              NIS/NISN: {activeStudent.nis} / {activeStudent.nisn}
            </span>
            <span>·</span>
            <span>Kelas {activeStudent.kelas}</span>
            <span>·</span>
            <span>
              Wali Kelas: {getHomeroomTeacherByClass(activeStudent.kelas)?.name || '-'}
            </span>
            <span>·</span>
            <span>Koordinator: {schoolSettings.coordinatorName}</span>

            {/* Badges Status Kirim & Berhalangan */}
            <span className="ml-1 flex items-center gap-1.5 flex-wrap">
              {log.isSubmitted ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Sudah Dikirim ({log.submittedAt?.split(' · ')[1] || 'Terkonfirmasi'})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Belum Dikirim (Draf)</span>
                </span>
              )}

              {log.isBerhalangan && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                  <Heart className="w-3.5 h-3.5 text-rose-600 fill-rose-500/20" />
                  <span>Berhalangan (Haid)</span>
                </span>
              )}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Filter Kelas & Student Selector (Per Kelas Saja) */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
              Kelas:
            </label>
            <select
              value={checklistClassFilter}
              onChange={(e) => {
                const nextKelas = e.target.value;
                setChecklistClassFilter(nextKelas);
                const firstInClass = students.find((s) => s.kelas === nextKelas);
                if (firstInClass) {
                  setSelectedStudentId(firstInClass.id);
                }
              }}
              className="rounded-lg border border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 px-2.5 py-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 cursor-pointer"
            >
              {ALL_CLASSES.map((kls) => (
                <option
                  key={kls}
                  value={kls}
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  Kelas {kls} ({students.filter((s) => s.kelas === kls).length})
                </option>
              ))}
            </select>

            <label className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
              Murid:
            </label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white"
            >
              {students
                .filter((s) => s.kelas === checklistClassFilter)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.kelas})
                  </option>
                ))}
            </select>
          </div>

          {/* Date Selector */}
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
            />
          </div>

          {/* Focus Mode Gentle Alert Toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !focusModeEnabled;
              setFocusModeEnabled(next);
              if (next) resetDismissedFocusAlerts();
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              focusModeEnabled
                ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
            }`}
            title="Mode Fokus: Pengingat tenang saat batas waktu sholat terlewat atau tugas adab belum diunggah"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Focus Mode: {focusModeEnabled ? `Aktif (${focusAlerts.length})` : 'Nonaktif'}
            </span>
          </button>
        </div>
      </div>

      {/* Real-time Save Toast / Offline Status Banner */}
      {saveBanner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveBanner}</span>
          </div>
          <span className="font-mono text-emerald-700 dark:text-emerald-400">
            {isOnline ? '● Tersinkron Real-Time' : '▲ Tersimpan di Antrean Offline'}
          </span>
        </div>
      )}

      {/* Instant Notification Alert when Daily Targets are Incomplete */}
      {missingTargets.length > 0 ? (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 p-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                  Peringatan Target Amalan Harian Belum Terpenuhi ({missingTargets.length} Item Belum Selesai)
                </h3>
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                  Target yang belum diperbarui pada tanggal{' '}
                  <span className="font-mono font-semibold">{selectedDate}</span>:{' '}
                  {missingTargets.join(' · ')}.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                sendInstantReminder(
                  activeStudent.id,
                  `Pengingat Target Harian (${selectedDate}): Ananda ${activeStudent.name} masih memiliki ${missingTargets.length} target yang belum diperbarui (${missingTargets.slice(0, 3).join(', ')}).`
                );
                triggerSaveFeedback(
                  `Notifikasi pengingat instan berhasil dikirim ke akun ${activeStudent.name} & Orang Tua.`
                );
              }}
              className="flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Kirim Notifikasi Pengingat</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                Alhamdulillah! Seluruh Target Ibadah Wajib & Tugas Adab Hari Ini Telah Terpenuhi
              </h3>
              <p className="text-xs text-emerald-700 dark:text-emerald-300/80">
                Data langsung dapat dipantau secara real-time oleh Orang Tua ({activeStudent.parentName}) dan Koordinator Adab.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
            ✓ TUNTAS 100%
          </span>
        </div>
      )}

      {/* Summary Metrics Strip — Colorful Kid-Friendly Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border-2 border-sky-200 dark:border-sky-900/60 bg-gradient-to-br from-sky-50/90 to-white dark:from-sky-950/30 dark:to-slate-900 p-4 shadow-2xs">
          <div className="text-xs font-bold text-sky-700 dark:text-sky-300">
            🕌 Sholat Wajib 5 Waktu
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
              {sholatDoneCount}/5
            </span>
            <span
              className={`text-xs font-bold ${
                sholatDoneCount === 5
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {sholatDoneCount === 5 ? '★ Lengkap!' : '▲ Yuk Lengkapi'}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono">
            Subuh: {log.sholatWajib.subuh.done ? `${log.sholatWajib.subuh.time} WIB` : 'Belum diisi'}
          </div>
        </div>

        <div className="rounded-2xl border-2 border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/90 to-white dark:from-emerald-950/30 dark:to-slate-900 p-4 shadow-2xs">
          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
            📖 Tilawah Al-Qur&apos;an Terakhir
          </div>
          <div className="mt-1 text-base font-extrabold text-slate-900 dark:text-white truncate">
            {log.tilawah.done ? log.tilawah.surah : 'Belum Tilawah'}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono truncate">
            {log.tilawah.done
              ? `${log.tilawah.ayatTerakhir} (${log.tilawah.jmlHalaman} hlm)`
              : 'Target min. 1 halaman/hari'}
          </div>
        </div>

        <div className="rounded-2xl border-2 border-amber-200 dark:border-amber-900/60 bg-gradient-to-br from-amber-50/90 to-white dark:from-amber-950/30 dark:to-slate-900 p-4 shadow-2xs">
          <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
            ☀️ Sholat Dhuha & Puasa Sunnah
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
              {log.dhuha.done ? `Dhuha ${log.dhuha.rakaat} Rakaat` : 'Dhuha: -'}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Puasa: {log.puasaSunnah.done ? log.puasaSunnah.jenis : 'Tidak Puasa'}
          </div>
        </div>

        <div className="rounded-2xl border-2 border-purple-200 dark:border-purple-900/60 bg-gradient-to-br from-purple-50/90 to-white dark:from-purple-950/30 dark:to-slate-900 p-4 shadow-2xs">
          <div className="text-xs font-bold text-purple-700 dark:text-purple-300">
            🏆 Bintang Kebaikan Harian
          </div>
          <div className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
            {log.teacherVerified
              ? '★ Diverifikasi Guru & Ortu'
              : log.parentVerified
              ? '● Diverifikasi Orang Tua'
              : '▲ Menunggu Paraf'}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono">
            Misi Selesai: {totalPillarCompleted}/7 Pilar Adab
          </div>
        </div>
      </div>

      {/* KETERANGAN KHUSUS: BERHALANGAN SYAR'I (HAID / UDZUR) */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 transition-all shadow-2xs ${
          isBerhalangan
            ? 'border-rose-300 dark:border-rose-800 bg-gradient-to-br from-rose-50/90 via-pink-50/40 to-white dark:from-rose-950/40 dark:via-pink-950/20 dark:to-slate-900 ring-2 ring-rose-400/30'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isBerhalangan
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              <Heart className={`w-5 h-5 ${isBerhalangan ? 'fill-white' : ''}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Keterangan Khusus: Berhalangan Syar&apos;i (Haid / Udzur)
                </h3>
                {isBerhalangan && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-100">
                    Aktif (Rukhshah Fiqih)
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Fitur khusus siswi yang sedang haid. Amalan Sholat Wajib dan Sholat Sunnah tidak dihitung sebagai kekurangan target amalan (Rukhshah Fiqih Islam).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleBerhalangan(!isBerhalangan)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs ${
                isBerhalangan
                  ? 'bg-rose-600 text-white hover:bg-rose-700 ring-2 ring-rose-400/50'
                  : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/30'
              }`}
            >
              <Heart className="w-4 h-4" />
              <span>{isBerhalangan ? '🌸 Sedang Berhalangan (Haid)' : 'Aktifkan Keterangan Haid'}</span>
            </button>
          </div>
        </div>

        {isBerhalangan && (
          <div className="mt-4 pt-3.5 border-t border-rose-200 dark:border-rose-900/60 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-1">
              <span className="font-semibold text-rose-900 dark:text-rose-200 whitespace-nowrap">
                Keterangan / Hari ke-:
              </span>
              <input
                type="text"
                value={log.berhalanganNote || ''}
                placeholder="Contoh: Hari ke-2 haid / udzur syar'i..."
                onChange={(e) => handleToggleBerhalangan(true, e.target.value)}
                className="w-full max-w-md rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div className="text-[11px] text-rose-800 dark:text-rose-300/90 font-medium">
              💡 Dianjurkan: Dzikir pagi/petang, membaca terjemahan/tadabbur Al-Qur&apos;an, dan tugas adab di rumah.
            </div>
          </div>
        )}
      </div>

      {/* SECTION 1: SHOLAT WAJIB 5 WAKTU (SUBUH DENGAN KETERANGAN JAM) */}
      <div
        id="section-sholat-wajib"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
      >
        <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                01. Pantauan Sholat Wajib 5 Waktu (Subuh Wajib Keterangan Jam)
              </h2>
              {isBerhalangan && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                  🌸 Keringanan Haid Aktif
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Centang pelaksanaan sholat, catat jam pelaksanaan khusus Sholat Subuh, serta pilih cara pelaksanaan (Berjamaah / Munfarid).
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500">
            Batas Tepat Waktu Subuh: ≤ 04:45 WIB
          </div>
        </div>

        {isBerhalangan && (
          <div className="px-5 py-2.5 bg-rose-50/70 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900/50 flex items-center gap-2 text-xs text-rose-900 dark:text-rose-200">
            <Heart className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              <strong>Rukhshah Fiqih Aktif:</strong> Ananda sedang berhalangan syar&apos;i (haid). Sholat wajib dan sunnah tidak diwajibkan serta tidak dihitung sebagai pelanggaran/kekurangan raport.
            </span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-4">Waktu Sholat</th>
                <th className="py-3 px-4">Jam Pelaksanaan (Khusus Subuh)</th>
                <th className="py-3 px-4">Cara Pelaksanaan</th>
                <th className="py-3 px-5 text-right">Keterangan Ketertiban</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {PRAYER_NAMES.map(({ key, label, deadlineTime, requireTimeHighlight }) => {
                const item = log.sholatWajib[key];
                const isSubuh = key === 'subuh';
                return (
                  <tr
                    key={key}
                    className={`transition-colors ${
                      requireTimeHighlight
                        ? 'bg-emerald-50/30 dark:bg-emerald-950/15'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    <td className="py-3.5 px-5">
                      <button
                        onClick={() => handleTogglePrayer(key)}
                        className={`w-6 h-6 rounded-md flex items-center justify-center border transition-colors cursor-pointer ${
                          item.done
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-transparent'
                        }`}
                        aria-label={`Toggle ${label}`}
                      >
                        <Check className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{label}</div>
                      {isSubuh ? (
                        <div className="text-xs text-slate-500 font-mono">
                          Batas waktu: {deadlineTime} WIB
                          <span className="text-emerald-700 dark:text-emerald-400 font-sans font-medium ml-1.5">
                            · Wajib isi jam Subuh
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400">
                          Sholat Fardhu Harian
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isSubuh ? (
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                          <input
                            type="time"
                            value={item.time}
                            onChange={(e) => handlePrayerTimeChange(key, e.target.value)}
                            className="rounded-lg border border-emerald-500 dark:border-emerald-600 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-white"
                          />
                          <span className="text-xs font-mono text-slate-500">WIB</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-mono">
                          — (Hanya Subuh)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={item.mode}
                        onChange={(e) =>
                          handlePrayerModeChange(key, e.target.value as PrayerMode)
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <option value="Berjamaah Masjid">Berjamaah di Masjid</option>
                        <option value="Berjamaah Sekolah">Berjamaah di Sekolah</option>
                        <option value="Berjamaah Rumah">Berjamaah di Rumah</option>
                        <option value="Munfarid">Munfarid (Sendiri)</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs">
                      {!item.done ? (
                        isBerhalangan ? (
                          <span className="text-rose-600 dark:text-rose-400 font-medium">
                            🌸 Udzur Syar&apos;i (Haid)
                          </span>
                        ) : (
                          <span className="text-slate-400">▲ Belum Dilaksanakan</span>
                        )
                      ) : isSubuh ? (
                        item.onTime ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            ✓ Subuh Tepat Waktu ({item.time} WIB)
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">
                            ▲ Lewat 04:45 ({item.time} WIB)
                          </span>
                        )
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          ✓ Tertib Dilaksanakan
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

      {/* SECTION 2: TILAWAH AL-QUR'AN, SHOLAT DHUHA, PUASA SUNNAH & DZIKIR */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tilawah Al-Qur'an & Sinkronisasi Data Tahfizh */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 mb-1">
                <BookOpen className="w-3 h-3" />
                <span>Terhubung Data Tahfizh & Adab</span>
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                02. Tilawah & Setoran Tahfizh Al-Qur&apos;an (Surat & Ayat Terakhir)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catat nama surat, ayat terakhir, dan jenis setoran (Tilawah / Ziyadah / Murajaah) yang otomatis disesuaikan dengan Data Tahfizh.
              </p>
            </div>
            <button
              onClick={() => {
                saveDailyLog(
                  {
                    ...log,
                    tilawah: { ...log.tilawah, done: !log.tilawah.done },
                  },
                  'Toggle Tilawah & Tahfizh Al-Qur\'an'
                );
                triggerSaveFeedback('Data Tilawah & Tahfizh Al-Qur\'an berhasil disimpan.');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                log.tilawah.done
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {log.tilawah.done ? '✓ Sudah Tilawah / Setoran' : 'Tandai Selesai'}
            </button>
          </div>

          {/* Tahfizh Student Profile Summary Banner */}
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-emerald-950 dark:text-emerald-200">
                {activeStudent.halaqah || `Halaqah Kelas ${activeStudent.kelas}`}
              </span>
              <span className="font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                Predikat Tahfizh & Adab: {activeStudent.predikatTahfizh || 'A'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-600 dark:text-slate-300">
              <div>
                Target: <strong className="text-slate-900 dark:text-white">{activeStudent.targetJuz || 'Juz 30 & Juz 29'}</strong>
              </div>
              <div>
                Capaian: <strong className="text-emerald-800 dark:text-emerald-300">{activeStudent.capaianJuz || 'Juz 30 Tuntas'}</strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jenis Aktivitas Al-Qur&apos;an
              </label>
              <select
                value={log.tilawah.jenisSetoran || 'Tilawah Harian'}
                onChange={(e) =>
                  saveDailyLog(
                    {
                      ...log,
                      tilawah: {
                        ...log.tilawah,
                        done: true,
                        jenisSetoran: e.target.value as DailyLog['tilawah']['jenisSetoran'],
                      },
                    },
                    `Pilih Jenis Setoran (${e.target.value})`
                  )
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="Tilawah Harian">Tilawah Harian</option>
                <option value="Ziyadah Hafalan">Ziyadah Hafalan (Tahfizh)</option>
                <option value="Murajaah Hafalan">Murajaah Hafalan (Tahfizh)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Surat Al-Qur&apos;an
              </label>
              <select
                value={log.tilawah.surah}
                onChange={(e) =>
                  saveDailyLog(
                    {
                      ...log,
                      tilawah: { ...log.tilawah, done: true, surah: e.target.value },
                    },
                    `Pilih Surat Tilawah (${e.target.value})`
                  )
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {log.tilawah.surah && !QURAN_SURAHS.includes(log.tilawah.surah) && (
                  <option value={log.tilawah.surah}>{log.tilawah.surah}</option>
                )}
                {QURAN_SURAHS.map((s, idx) => (
                  <option key={s} value={s}>
                    {idx + 1}. {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Ayat Terakhir (Sinkron Tahfizh)
              </label>
              <input
                type="text"
                value={log.tilawah.ayatTerakhir}
                placeholder="Contoh: Ayat 1 - 15"
                onChange={(e) =>
                  saveDailyLog(
                    {
                      ...log,
                      tilawah: {
                        ...log.tilawah,
                        done: true,
                        ayatTerakhir: e.target.value.slice(0, 60),
                      },
                    },
                    'Update Ayat Terakhir Tilawah & Tahfizh'
                  )
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-600 dark:text-slate-400">Jumlah Halaman Tilawah / Mutaba&apos;ah Hari Ini:</span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((hlm) => (
                <button
                  key={hlm}
                  onClick={() =>
                    saveDailyLog(
                      {
                        ...log,
                        tilawah: { ...log.tilawah, done: true, jmlHalaman: hlm },
                      },
                      `Set ${hlm} Halaman Tilawah`
                    )
                  }
                  className={`px-2.5 py-1 rounded font-mono text-xs font-semibold cursor-pointer ${
                    log.tilawah.jmlHalaman === hlm && log.tilawah.done
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {hlm} Hlm
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sholat Dhuha & Puasa Sunnah */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                03. Sholat Sunnah Dhuha & Puasa Sunnah
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pembiasaan ibadah sunnah harian di sekolah maupun di rumah.
              </p>
            </div>
            <button
              onClick={() => {
                const next = !log.dhuha.done;
                saveDailyLog(
                  {
                    ...log,
                    dhuha: {
                      ...log.dhuha,
                      done: next,
                      rakaat: next ? log.dhuha.rakaat || 2 : 0,
                      time: next ? log.dhuha.time || '07:10' : '',
                    },
                  },
                  'Toggle Sholat Dhuha'
                );
                triggerSaveFeedback('Status Sholat Dhuha diperbarui.');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                log.dhuha.done
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {log.dhuha.done ? '✓ Sudah Dhuha' : 'Belum Dhuha'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jumlah Rakaat Sholat Dhuha
              </label>
              <div className="flex items-center gap-1.5">
                {[2, 4, 6, 8].map((rak) => (
                  <button
                    key={rak}
                    onClick={() =>
                      saveDailyLog(
                        {
                          ...log,
                          dhuha: {
                            done: true,
                            rakaat: rak,
                            time: log.dhuha.time || '07:10',
                          },
                        },
                        `Sholat Dhuha ${rak} Rakaat`
                      )
                    }
                    className={`flex-1 py-1.5 rounded-lg font-mono text-xs font-semibold cursor-pointer ${
                      log.dhuha.done && log.dhuha.rakaat === rak
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {rak} Rakaat
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Puasa Sunnah (Senin / Kamis / Lainnya)
              </label>
              <select
                value={log.puasaSunnah.jenis}
                onChange={(e) => {
                  const val = e.target.value as DailyLog['puasaSunnah']['jenis'];
                  saveDailyLog(
                    {
                      ...log,
                      puasaSunnah: {
                        done: val !== 'Tidak Puasa',
                        jenis: val,
                      },
                    },
                    `Update Puasa Sunnah (${val})`
                  );
                  triggerSaveFeedback(`Status Puasa Sunnah (${val}) disimpan.`);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="Tidak Puasa">Tidak Sedang Puasa Sunnah</option>
                <option value="Puasa Senin">✓ Melaksanakan Puasa Sunnah Senin</option>
                <option value="Puasa Kamis">✓ Melaksanakan Puasa Sunnah Kamis</option>
                <option value="Puasa Ayyamul Bidh">✓ Puasa Ayyamul Bidh (Tengah Bulan)</option>
                <option value="Puasa Daud">✓ Puasa Sunnah Daud</option>
                <option value="Puasa Sunnah Lainnya">✓ Puasa Sunnah Lainnya</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: DZIKIR & DOA BA'DA SHOLAT + BELAJAR MANDIRI */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Dzikir & Do'a Ba'da Sholat Wajib */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                04. Dzikir & Do&apos;a Ba&apos;da Sholat Wajib
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Istighfar, Tasbih 33x, Tahmid 33x, Takbir 33x, Ayat Kursi & Doa Kedua Orang Tua.
              </p>
            </div>
            <button
              onClick={() => {
                const next = !log.dzikirDoa.done;
                saveDailyLog(
                  {
                    ...log,
                    dzikirDoa: {
                      ...log.dzikirDoa,
                      done: next,
                      subuh: next,
                      dzuhur: next,
                      ashar: next,
                      maghrib: next,
                      isya: next,
                    },
                  },
                  'Toggle Dzikir & Doa Ba\'da Sholat'
                );
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                log.dzikirDoa.done
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {log.dzikirDoa.done ? '✓ Tertib Dzikir' : 'Tandai Lengkap'}
            </button>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {(['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'] as const).map((waktu) => {
              const active = log.dzikirDoa[waktu];
              return (
                <button
                  key={waktu}
                  onClick={() => {
                    const nextVal = !active;
                    const nextObj = { ...log.dzikirDoa, [waktu]: nextVal };
                    const anyDone =
                      nextObj.subuh ||
                      nextObj.dzuhur ||
                      nextObj.ashar ||
                      nextObj.maghrib ||
                      nextObj.isya;
                    saveDailyLog(
                      {
                        ...log,
                        dzikirDoa: { ...nextObj, done: anyDone },
                      },
                      `Update Dzikir Ba'da ${waktu}`
                    );
                  }}
                  className={`py-2 px-2 rounded-lg border text-center text-xs font-medium capitalize transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {waktu}
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Catatan Doa Khusus yang Dipanjatkan Hari Ini
            </label>
            <input
              type="text"
              value={log.dzikirDoa.catatan}
              placeholder="Contoh: Doa kesehatan orang tua & kelancaran ujian sekolah"
              onChange={(e) =>
                saveDailyLog(
                  {
                    ...log,
                    dzikirDoa: {
                      ...log.dzikirDoa,
                      catatan: e.target.value.slice(0, 120),
                    },
                  },
                  'Update Catatan Doa'
                )
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Bangun Pagi, Tidur Cepat (Keterangan Jam) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                05. Bangun Pagi, Tidur Cepat (Keterangan Jam)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catat jam bangun pagi sebelum Subuh dan jam tidur malam tepat waktu di rumah.
              </p>
            </div>
            <button
              onClick={() => {
                const nextDone = !log.belajarMandiri.done;
                const bangun = log.belajarMandiri.jamBangunPagi || '04:15';
                const tidur = log.belajarMandiri.jamTidurCepat || '21:00';
                saveDailyLog(
                  {
                    ...log,
                    belajarMandiri: {
                      ...log.belajarMandiri,
                      done: nextDone,
                      jamBangunPagi: bangun,
                      jamTidurCepat: tidur,
                      materi: `Bangun Pagi ${bangun} WIB & Tidur Cepat ${tidur} WIB`,
                    },
                  },
                  'Toggle Bangun Pagi, Tidur Cepat'
                );
                triggerSaveFeedback('Status Bangun Pagi & Tidur Cepat berhasil disimpan.');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                log.belajarMandiri.done
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {log.belajarMandiri.done ? '✓ Tertib Bangun & Tidur' : 'Belum Diisi'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Jam Bangun Pagi */}
            <div className="rounded-xl border border-sky-200 dark:border-slate-800 bg-sky-50/40 dark:bg-slate-800/40 p-3 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-sky-800 dark:text-sky-300">
                <Sun className="w-4 h-4 text-amber-500" />
                <span>Jam Bangun Pagi (WIB)</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={log.belajarMandiri.jamBangunPagi || '04:15'}
                  onChange={(e) => {
                    const bangun = e.target.value;
                    const tidur = log.belajarMandiri.jamTidurCepat || '21:00';
                    saveDailyLog(
                      {
                        ...log,
                        belajarMandiri: {
                          ...log.belajarMandiri,
                          done: true,
                          jamBangunPagi: bangun,
                          jamTidurCepat: tidur,
                          materi: `Bangun Pagi ${bangun} WIB & Tidur Cepat ${tidur} WIB`,
                        },
                      },
                      `Input Jam Bangun Pagi (${bangun} WIB)`
                    );
                    triggerSaveFeedback(`Jam Bangun Pagi (${bangun} WIB) disimpan.`);
                  }}
                  className="w-full rounded-lg border border-sky-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
                <span className="text-xs font-mono text-slate-500">WIB</span>
              </div>
              <div className="flex items-center gap-1">
                {['04:00', '04:15', '04:30'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      const tidur = log.belajarMandiri.jamTidurCepat || '21:00';
                      saveDailyLog(
                        {
                          ...log,
                          belajarMandiri: {
                            ...log.belajarMandiri,
                            done: true,
                            jamBangunPagi: preset,
                            jamTidurCepat: tidur,
                            materi: `Bangun Pagi ${preset} WIB & Tidur Cepat ${tidur} WIB`,
                          },
                        },
                        `Set Bangun Pagi ${preset} WIB`
                      );
                    }}
                    className={`flex-1 py-1 rounded text-[11px] font-mono font-bold cursor-pointer ${
                      (log.belajarMandiri.jamBangunPagi || '04:15') === preset &&
                      log.belajarMandiri.done
                        ? 'bg-sky-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Jam Tidur Cepat */}
            <div className="rounded-xl border border-indigo-200 dark:border-slate-800 bg-indigo-50/40 dark:bg-slate-800/40 p-3 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-indigo-800 dark:text-indigo-300">
                <Moon className="w-4 h-4 text-indigo-500" />
                <span>Jam Tidur Cepat (WIB)</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={log.belajarMandiri.jamTidurCepat || '21:00'}
                  onChange={(e) => {
                    const tidur = e.target.value;
                    const bangun = log.belajarMandiri.jamBangunPagi || '04:15';
                    saveDailyLog(
                      {
                        ...log,
                        belajarMandiri: {
                          ...log.belajarMandiri,
                          done: true,
                          jamBangunPagi: bangun,
                          jamTidurCepat: tidur,
                          materi: `Bangun Pagi ${bangun} WIB & Tidur Cepat ${tidur} WIB`,
                        },
                      },
                      `Input Jam Tidur Cepat (${tidur} WIB)`
                    );
                    triggerSaveFeedback(`Jam Tidur Cepat (${tidur} WIB) disimpan.`);
                  }}
                  className="w-full rounded-lg border border-indigo-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
                <span className="text-xs font-mono text-slate-500">WIB</span>
              </div>
              <div className="flex items-center gap-1">
                {['20:30', '21:00', '21:30'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      const bangun = log.belajarMandiri.jamBangunPagi || '04:15';
                      saveDailyLog(
                        {
                          ...log,
                          belajarMandiri: {
                            ...log.belajarMandiri,
                            done: true,
                            jamBangunPagi: bangun,
                            jamTidurCepat: preset,
                            materi: `Bangun Pagi ${bangun} WIB & Tidur Cepat ${preset} WIB`,
                          },
                        },
                        `Set Tidur Cepat ${preset} WIB`
                      );
                    }}
                    className={`flex-1 py-1 rounded text-[11px] font-mono font-bold cursor-pointer ${
                      (log.belajarMandiri.jamTidurCepat || '21:00') === preset &&
                      log.belajarMandiri.done
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Keterangan Jam Bangun Pagi & Tidur Cepat
            </label>
            <input
              type="text"
              value={
                log.belajarMandiri.materi ||
                `Bangun Pagi ${log.belajarMandiri.jamBangunPagi || '04:15'} WIB & Tidur Cepat ${
                  log.belajarMandiri.jamTidurCepat || '21:00'
                } WIB`
              }
              placeholder="Contoh: Bangun Pagi 04:15 WIB & Tidur Cepat 21:00 WIB"
              onChange={(e) =>
                saveDailyLog(
                  {
                    ...log,
                    belajarMandiri: {
                      ...log.belajarMandiri,
                      done: true,
                      materi: e.target.value.slice(0, 120),
                    },
                  },
                  'Update Keterangan Bangun Pagi & Tidur Cepat'
                )
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* SECTION 4: TUGAS ADAB & KIRIM BUKTI FILE FOTO */}
      <div
        id="section-tugas-adab"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              06. Tugas Adab Harian & Pengiriman Bukti File Foto
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Unggah foto dokumentasi nyata pelaksanaan adab di rumah (birrul walidain, kerapian, adab makan/tidur, membantu orang tua).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoFileChange}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Pilih / Ambil File Foto Bukti</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Judul Amalan / Tugas Adab
              </label>
              <input
                type="text"
                value={log.tugasAdab.judulTugas}
                onChange={(e) =>
                  saveDailyLog(
                    {
                      ...log,
                      tugasAdab: {
                        ...log.tugasAdab,
                        done: true,
                        judulTugas: e.target.value.slice(0, 100),
                      },
                    },
                    'Update Judul Tugas Adab'
                  )
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cerita / Deskripsi Pelaksanaan Tugas Adab
              </label>
              <textarea
                rows={3}
                value={log.tugasAdab.deskripsi}
                placeholder="Tuliskan kegiatan adab yang dilakukan murid hari ini..."
                onChange={(e) =>
                  saveDailyLog(
                    {
                      ...log,
                      tugasAdab: {
                        ...log.tugasAdab,
                        done: true,
                        deskripsi: e.target.value.slice(0, 300),
                      },
                    },
                    'Update Deskripsi Tugas Adab'
                  )
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-500">Gunakan Contoh Bukti Foto Cepat:</span>
              <button
                onClick={() =>
                  handleUseSamplePhoto(
                    proofTilawahImg,
                    'Adab Tilawah & Menjaga Mushaf Al-Qur\'an di Rumah'
                  )
                }
                className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Foto Tilawah di Rumah
              </button>
              <button
                onClick={() =>
                  handleUseSamplePhoto(
                    proofAdabHomeImg,
                    'Adab Merapikan Kamar Tidur & Meja Belajar Mandiri'
                  )
                }
                className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Foto Merapikan Kamar & Meja Belajar
              </button>
            </div>
          </div>

          {/* Photo Proof Preview Box */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 flex flex-col justify-between">
            {log.tugasAdab.photoDataUrl ? (
              <div className="space-y-2">
                <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 aspect-4/3 bg-slate-900">
                  <img
                    src={log.tugasAdab.photoDataUrl}
                    alt="Bukti Pelaksanaan Tugas Adab"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    onClick={() => setPreviewPhotoUrl(log.tugasAdab.photoDataUrl || null)}
                    className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-900 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Perbesar Foto</span>
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                  <span className="truncate">{log.tugasAdab.photoFileName || 'bukti_foto.jpg'}</span>
                  <span>{log.tugasAdab.uploadedAt || 'Terunggah'}</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-44 text-center px-4">
                <Camera className="w-8 h-8 text-slate-400 mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Belum Ada Bukti Foto Diunggah
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Klik tombol &ldquo;Pilih / Ambil File Foto Bukti&rdquo; untuk melampirkan dokumentasi Tugas Adab.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KONFIRMASI & TOMBOL KIRIM CHECKLIST HARIAN */}
      <div
        className={`rounded-2xl border p-5 transition-all shadow-sm ${
          log.isSubmitted
            ? 'border-emerald-300 dark:border-emerald-800 bg-gradient-to-br from-emerald-50/90 via-emerald-50/40 to-white dark:from-emerald-950/40 dark:via-emerald-950/20 dark:to-slate-900 ring-2 ring-emerald-500/20'
            : 'border-amber-300 dark:border-amber-800 bg-gradient-to-br from-amber-50/90 via-amber-50/30 to-white dark:from-amber-950/40 dark:via-amber-950/20 dark:to-slate-900'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
                log.isSubmitted
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-600 text-white'
              }`}
            >
              {log.isSubmitted ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <Send className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {log.isSubmitted
                    ? 'Alhamdulillah! Checklist Hari Ini Telah Dikirim & Terkonfirmasi'
                    : 'Konfirmasi & Kirim Checklist Harian'}
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    log.isSubmitted
                      ? 'bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100'
                      : 'bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100'
                  }`}
                >
                  {log.isSubmitted ? '✓ SUDAH MENGISI & DIKIRIM' : '● BELUM DIKIRIM'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                {log.isSubmitted
                  ? `Checklist Ananda ${activeStudent.name} (${activeStudent.kelas}) tanggal ${selectedDate} telah resmi dikirim pada ${log.submittedAt} oleh ${log.submittedBy || activeStudent.name}. Wali Kelas dan Orang Tua dapat memantau keterisian ini secara langsung.`
                  : `Setelah selesai mengisi seluruh amalan harian, klik tombol kirim di samping sebagai konfirmasi resmi bahwa ananda sudah mengisi checklist hari ini untuk dipantau oleh Wali Kelas.`}
              </p>

              {/* Status Ringkasan Amalan */}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  Sholat:{' '}
                  <strong
                    className={
                      isBerhalangan
                        ? 'text-rose-600'
                        : sholatDoneCount === 5
                        ? 'text-emerald-600'
                        : 'text-amber-600'
                    }
                  >
                    {isBerhalangan ? '🌸 Haid (Rukhshah)' : `${sholatDoneCount}/5 Waktu`}
                  </strong>
                </span>
                <span className="font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  Tilawah:{' '}
                  <strong className={log.tilawah.done ? 'text-emerald-600' : 'text-slate-400'}>
                    {log.tilawah.done ? log.tilawah.surah : 'Belum'}
                  </strong>
                </span>
                <span className="font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  Dhuha:{' '}
                  <strong
                    className={
                      isBerhalangan
                        ? 'text-rose-600'
                        : log.dhuha.done
                        ? 'text-emerald-600'
                        : 'text-slate-400'
                    }
                  >
                    {isBerhalangan ? '🌸 Keringanan' : log.dhuha.done ? `${log.dhuha.rakaat} Rk` : 'Belum'}
                  </strong>
                </span>
                <span className="font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  Tugas Adab:{' '}
                  <strong className={log.tugasAdab.done ? 'text-emerald-600' : 'text-slate-400'}>
                    {log.tugasAdab.done ? '✓ Terisi' : 'Belum'}
                  </strong>
                </span>
                <span className="font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  Total Rukun: <strong>{totalPillarCompleted}/7 Tuntas</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 shrink-0">
            {log.isSubmitted ? (
              <button
                type="button"
                onClick={() => handleSubmitChecklist(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
              >
                ↺ Buka Kembali untuk Koreksi
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmitChecklist(true)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-md hover:shadow-lg transition-all cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>Kirim Checklist Hari Ini</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 5: KOLABORASI REAL-TIME ORANG TUA & GURU */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Parent Verification */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Paraf & Pemantauan Orang Tua / Wali Murid
                </h3>
                <p className="text-xs text-slate-500">
                  Wali Murid: <strong>{activeStudent.parentName}</strong> ({activeStudent.parentPhone})
                </p>
              </div>
              <button
                onClick={() => {
                  const next = !log.parentVerified;
                  saveDailyLog(
                    {
                      ...log,
                      parentVerified: next,
                      parentVerifiedBy: activeStudent.parentName,
                      parentVerifiedAt:
                        new Date().toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        }) + ' WIB',
                    },
                    'Konfirmasi Paraf Orang Tua'
                  );
                  triggerSaveFeedback('Status Paraf Orang Tua diperbarui secara real-time.');
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  log.parentVerified
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {log.parentVerified ? '✓ Sudah Diparaf Orang Tua' : 'Beri Paraf Orang Tua'}
              </button>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-mono">
              Status:{' '}
              {log.parentVerified
                ? `Telah dikonfirmasi oleh ${log.parentVerifiedBy || activeStudent.parentName} (${log.parentVerifiedAt || 'Hari ini'})`
                : 'Menunggu konfirmasi orang tua di rumah'}
            </div>
          </div>

          {/* Teacher Verification */}
          <div className="space-y-3 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-4 md:pt-0 md:pl-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Verifikasi & Catatan Wali Kelas / Koordinator Adab
                </h3>
                <p className="text-xs text-slate-500">
                  Koordinator: <strong>{schoolSettings.coordinatorName}</strong> · Wali Kelas {activeStudent.kelas}:{' '}
                  <strong>{getHomeroomTeacherByClass(activeStudent.kelas)?.name || '-'}</strong>
                </p>
              </div>
              <button
                onClick={() => {
                  const next = !log.teacherVerified;
                  saveDailyLog(
                    {
                      ...log,
                      teacherVerified: next,
                      teacherVerifiedBy: schoolSettings.coordinatorName,
                    },
                    'Verifikasi Checklist oleh Guru'
                  );
                  triggerSaveFeedback('Verifikasi Guru berhasil disimpan.');
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  log.teacherVerified
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {log.teacherVerified ? '✓ Diverifikasi Guru' : 'Verifikasi sebagai Guru'}
              </button>
            </div>

            <input
              type="text"
              value={log.teacherNote || ''}
              placeholder="Catatan apresiasi / evaluasi dari Guru untuk Murid & Orang Tua..."
              onChange={(e) =>
                saveDailyLog(
                  {
                    ...log,
                    teacherNote: e.target.value.slice(0, 180),
                  },
                  'Update Catatan Guru'
                )
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Photo Lightbox Modal */}
      {previewPhotoUrl && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
            onClick={() => setPreviewPhotoUrl(null)}
          >
            <div
              className="max-w-2xl w-full rounded-xl bg-white dark:bg-slate-900 p-4 shadow-2xl my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Bukti Foto Tugas Adab · {activeStudent.name} ({selectedDate})
                  </h3>
                  <p className="text-xs text-slate-500">{log.tugasAdab.judulTugas}</p>
                </div>
                <button
                  onClick={() => setPreviewPhotoUrl(null)}
                  className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-3 rounded-lg overflow-hidden bg-slate-950 max-h-[70vh] flex items-center justify-center">
                <img
                  src={previewPhotoUrl}
                  alt="Bukti Tugas Adab"
                  referrerPolicy="no-referrer"
                  className="max-h-[68vh] w-auto object-contain"
                />
              </div>
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
                {log.tugasAdab.deskripsi}
              </p>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
