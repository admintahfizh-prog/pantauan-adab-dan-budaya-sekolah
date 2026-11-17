import React, { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  CheckCircle2,
  CloudOff,
  Eye,
  FileText,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Wifi,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName } from '../data/initialData';
import { normalizeIndonesianWaNumber } from './ReportCardView';

interface TeacherMonitoringViewProps {
  onOpenStudentChecklist: (studentId: string) => void;
  onOpenStudentReport: (studentId: string) => void;
}

export const TeacherMonitoringView: React.FC<TeacherMonitoringViewProps> = ({
  onOpenStudentChecklist,
  onOpenStudentReport,
}) => {
  const {
    currentUser,
    schoolSettings,
    getHomeroomTeacherByClass,
    students,
    selectedDate,
    setSelectedDate,
    getStudentDateLog,
    saveDailyLog,
    sendInstantReminder,
    isOnline,
    simulatedOffline,
    setSimulatedOffline,
    offlineQueue,
    syncOfflineDataNow,
  } = useApp();

  const normalizedTeacherClass = currentUser?.kelasDiampu
    ? normalizeClassName(currentUser.kelasDiampu)
    : undefined;
  const initialClass =
    normalizedTeacherClass && ALL_CLASSES.includes(normalizedTeacherClass)
      ? normalizedTeacherClass
      : students[0]?.kelas
        ? normalizeClassName(students[0].kelas)
        : '7A Tahfizh';
  const [classFilter, setClassFilter] = useState<string>(initialClass);
  const [jenjangFilter, setJenjangFilter] = useState<'ALL' | '7' | '8' | '9'>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'SUBMITTED' | 'UNSUBMITTED' | 'INCOMPLETE' | 'BERHALANGAN' | 'UNVERIFIED'
  >('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    url: string;
    studentName: string;
    title: string;
    desc: string;
  } | null>(null);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 2800);
  };

  const allClassStudents = students.filter(
    (s) => classFilter === 'ALL' || s.kelas === classFilter
  );

  const rows = students
    .map((student) => {
      const log = getStudentDateLog(student.id, selectedDate);
      const isBerhalangan = Boolean(log.isBerhalangan);
      const sholatCount = Object.values(log.sholatWajib).filter((p) => p.done).length;
      const isComplete =
        (isBerhalangan || (sholatCount === 5 && log.dhuha.done)) &&
        log.tilawah.done &&
        log.dzikirDoa.done &&
        log.belajarMandiri.done &&
        log.tugasAdab.done;
      return {
        student,
        log,
        isBerhalangan,
        sholatCount,
        isComplete,
      };
    })
    .filter((item) => {
      if (classFilter !== 'ALL' && item.student.kelas !== classFilter) return false;
      if (statusFilter === 'SUBMITTED' && !item.log.isSubmitted) return false;
      if (statusFilter === 'UNSUBMITTED' && item.log.isSubmitted) return false;
      if (statusFilter === 'INCOMPLETE' && item.isComplete) return false;
      if (statusFilter === 'BERHALANGAN' && !item.isBerhalangan) return false;
      if (statusFilter === 'UNVERIFIED' && item.log.teacherVerified) return false;
      if (
        searchQuery.trim() &&
        !item.student.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !item.student.nisn.includes(searchQuery)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.student.name.localeCompare(b.student.name, 'id', { sensitivity: 'base' }));

  const submittedCount = allClassStudents.filter(
    (s) => getStudentDateLog(s.id, selectedDate).isSubmitted
  ).length;
  const unsubmittedCount = allClassStudents.length - submittedCount;
  const berhalanganCount = allClassStudents.filter(
    (s) => getStudentDateLog(s.id, selectedDate).isBerhalangan
  ).length;
  const incompleteCount = rows.filter((r) => !r.isComplete).length;
  const pendingOfflineCount = offlineQueue.filter((q) => q.status === 'pending').length;

  const handleBulkReminder = () => {
    const incompleteStudents = rows.filter((r) => !r.isComplete);
    incompleteStudents.forEach((item) => {
      sendInstantReminder(item.student.id);
    });
    showToast(
      `Berhasil mengirim ${incompleteStudents.length} notifikasi pengingat instan ke Murid & Wali Murid.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Offline Mode Control */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Pantauan Real-Time Guru & Verifikasi Harian Kelas
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pantau ketercapaian Sholat 5 Waktu (beserta jam Subuh), Dhuha, Tilawah, Bukti Foto Tugas Adab, dan kirim pengingat instan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Offline Mode Toggle for Teacher Field Usage */}
          <button
            onClick={() => setSimulatedOffline(!simulatedOffline)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              !isOnline
                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
            }`}
          >
            {!isOnline ? (
              <>
                <CloudOff className="w-3.5 h-3.5 text-amber-600" />
                <span>Mode Offline Aktif ({pendingOfflineCount} Antrean)</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                <span>Simulasikan Mode Offline Guru</span>
              </>
            )}
          </button>

          {pendingOfflineCount > 0 && (
            <button
              onClick={() => {
                setSimulatedOffline(false);
                syncOfflineDataNow();
                showToast('Seluruh catatan progres offline berhasil disinkronkan.');
              }}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sinkronkan ({pendingOfflineCount})</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {feedbackToast && (
        <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <span>✓ {feedbackToast}</span>
          <span className="font-mono">{selectedDate}</span>
        </div>
      )}

      {/* Filter Bar Per Kelas & Bulk Reminder Action */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Class Dropdown for all 15 Classes (Per Kelas Saja) */}
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 cursor-pointer"
            >
              {ALL_CLASSES.map((kls) => {
                const wk = getHomeroomTeacherByClass(kls);
                const count = students.filter((s) => s.kelas === kls).length;
                return (
                  <option
                    key={kls}
                    value={kls}
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    Kelas {kls} ({count} Siswa) — Wali Kelas: {wk ? wk.name : '-'}
                  </option>
                );
              })}
            </select>

            {/* Status Filter */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                onClick={() => setStatusFilter('ALL')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'ALL'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Semua ({allClassStudents.length})
              </button>
              <button
                onClick={() => setStatusFilter('SUBMITTED')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'SUBMITTED'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                }`}
              >
                ✓ Sudah Kirim ({submittedCount})
              </button>
              <button
                onClick={() => setStatusFilter('UNSUBMITTED')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'UNSUBMITTED'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                }`}
              >
                ● Belum Kirim ({unsubmittedCount})
              </button>
              <button
                onClick={() => setStatusFilter('BERHALANGAN')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'BERHALANGAN'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                }`}
              >
                🌸 Haid ({berhalanganCount})
              </button>
              <button
                onClick={() => setStatusFilter('INCOMPLETE')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'INCOMPLETE'
                    ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Belum Lengkap ({incompleteCount})
              </button>
              <button
                onClick={() => setStatusFilter('UNVERIFIED')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'UNVERIFIED'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Menunggu Verifikasi
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Cari siswa Kelas ${classFilter}...`}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {incompleteCount > 0 && (
            <button
              onClick={handleBulkReminder}
              className="flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Kirim Pengingat ke {incompleteCount} Murid Kelas {classFilter}</span>
            </button>
          )}
        </div>

        {/* Baris Tombol Pilih Kelas (Tampilkan Per Kelas Saja) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
            Pilih Kelas:
          </span>
          {(
            [
              { key: 'ALL', label: '7A–9E' },
              { key: '7', label: 'Kelas 7' },
              { key: '8', label: 'Kelas 8' },
              { key: '9', label: 'Kelas 9' },
            ] as const
          ).map((j) => (
            <button
              key={j.key}
              type="button"
              onClick={() => {
                setJenjangFilter(j.key);
                if (j.key !== 'ALL' && !classFilter.startsWith(j.key)) {
                  setClassFilter(`${j.key}A`);
                }
              }}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                jenjangFilter === j.key
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {j.label}
            </button>
          ))}

          <span className="text-slate-300 dark:text-slate-700 mx-0.5">|</span>

          {ALL_CLASSES.filter((kls) =>
            jenjangFilter === 'ALL' ? true : kls.startsWith(jenjangFilter)
          ).map((kls) => {
            const count = students.filter((s) => s.kelas === kls).length;
            const isSelected = classFilter === kls;
            return (
              <button
                key={kls}
                type="button"
                onClick={() => setClassFilter(kls)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                  isSelected
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                }`}
              >
                <span>{kls}</span>
                <span
                  className={`text-[10px] px-1 rounded ${
                    isSelected
                      ? 'bg-emerald-900/60 text-emerald-100'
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

      {/* High-Density Real-Time Student Monitoring Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Nama Murid & Kelas</th>
                <th className="py-3 px-3">Sholat 5 Waktu</th>
                <th className="py-3 px-3">Jam Subuh</th>
                <th className="py-3 px-3">Dhuha & Puasa</th>
                <th className="py-3 px-3">Tilawah Terakhir</th>
                <th className="py-3 px-3">Bukti Tugas Adab</th>
                <th className="py-3 px-3">Verifikasi</th>
                <th className="py-3 px-4 text-right">Tindakan Guru</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {rows.map(({ student, log, isBerhalangan, sholatCount, isComplete }) => (
                <tr
                  key={student.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {student.name}
                      </span>
                      {log.isSubmitted ? (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                          title={`Sudah dikonfirmasi & dikirim: ${log.submittedAt || ''}`}
                        >
                          ✓ Kirim
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                          ● Draf
                        </span>
                      )}
                      {isBerhalangan && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"
                          title={log.berhalanganNote || 'Haid / Udzur Syar\'i'}
                        >
                          🌸 Haid
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500 font-mono mt-0.5">
                      Kelas {student.kelas} · NISN {student.nisn}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Wali Kelas: {getHomeroomTeacherByClass(student.kelas)?.name || '-'} · WA Ortu:{' '}
                      <span className="font-mono">{student.parentPhone || '-'}</span>
                    </div>
                  </td>

                  <td className="py-3.5 px-3 font-mono">
                    {isBerhalangan ? (
                      <span className="text-rose-600 dark:text-rose-400 font-semibold text-[11px] bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded inline-block">
                        🌸 Haid (Rukhshah)
                      </span>
                    ) : (
                      <span
                        className={`font-semibold ${
                          sholatCount === 5
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {sholatCount === 5 ? `✓ ${sholatCount}/5 Lengkap` : `▲ ${sholatCount}/5 Waktu`}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 font-mono">
                    {log.sholatWajib.subuh.done ? (
                      <span
                        className={
                          log.sholatWajib.subuh.onTime
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {log.sholatWajib.subuh.time} WIB
                      </span>
                    ) : isBerhalangan ? (
                      <span className="text-rose-500 text-[11px]">🌸 Rukhshah</span>
                    ) : (
                      <span className="text-slate-400">Belum</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3">
                    <div className="font-mono text-slate-800 dark:text-slate-200">
                      {log.dhuha.done ? (
                        `✓ Dhuha ${log.dhuha.rakaat} Rk`
                      ) : isBerhalangan ? (
                        <span className="text-rose-500 text-[11px]">🌸 Dhuha: Rukhshah</span>
                      ) : (
                        '▲ Dhuha: -'
                      )}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {isBerhalangan
                        ? '🌸 Tidak Puasa (Haid)'
                        : log.puasaSunnah.done
                        ? log.puasaSunnah.jenis
                        : 'Tidak Puasa'}
                    </div>
                  </td>

                  <td className="py-3.5 px-3">
                    {log.tilawah.done ? (
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {log.tilawah.surah}
                        </div>
                        <div className="font-mono text-slate-500">{log.tilawah.ayatTerakhir}</div>
                      </div>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">▲ Belum Tilawah</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3">
                    {log.tugasAdab.photoDataUrl ? (
                      <button
                        onClick={() =>
                          setLightboxPhoto({
                            url: log.tugasAdab.photoDataUrl!,
                            studentName: student.name,
                            title: log.tugasAdab.judulTugas,
                            desc: log.tugasAdab.deskripsi,
                          })
                        }
                        className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat Foto Bukti</span>
                      </button>
                    ) : log.tugasAdab.done ? (
                      <span className="text-slate-600 dark:text-slate-400">
                        ✓ Selesai (Tanpa Foto)
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">▲ Belum Diunggah</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3">
                    <div className="space-y-0.5">
                      <div
                        className={
                          log.parentVerified
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : 'text-slate-400'
                        }
                      >
                        {log.parentVerified ? '✓ Paraf Ortu' : '○ Ortu Belum'}
                      </div>
                      <div
                        className={
                          log.teacherVerified
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {log.teacherVerified ? '✓ Verifikasi Guru' : '▲ Belum Verifikasi'}
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => {
                          const verifier =
                            currentUser?.name ||
                            getHomeroomTeacherByClass(student.kelas)?.name ||
                            schoolSettings.coordinatorName;
                          saveDailyLog(
                            {
                              ...log,
                              teacherVerified: !log.teacherVerified,
                              teacherVerifiedBy: verifier,
                            },
                            `Verifikasi Guru (${verifier}) untuk ${student.name}`
                          );
                          showToast(`Status verifikasi ${student.name} diperbarui oleh ${verifier}.`);
                        }}
                        className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          log.teacherVerified
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            : 'bg-emerald-700 text-white hover:bg-emerald-800'
                        }`}
                      >
                        {log.teacherVerified ? 'Batal Verif' : 'Verifikasi'}
                      </button>

                      {!isComplete && (
                        <button
                          onClick={() => {
                            sendInstantReminder(student.id);
                            showToast(`Notifikasi pengingat dikirim ke ${student.name}.`);
                          }}
                          className="p-1.5 rounded-md border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                          title="Kirim Notifikasi Pengingat Instan"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <a
                        href={`https://wa.me/${normalizeIndonesianWaNumber(
                          student.parentPhone
                        )}?text=${encodeURIComponent(
                          [
                            `Assalamu'alaikum Wr. Wb.`,
                            `Yth. Bapak/Ibu *${student.parentName || 'Orang Tua/Wali'}*`,
                            `Berikut laporan pantauan Adab & Ibadah Ananda *${student.name}* (Kelas *${student.kelas}*) pada tanggal *${selectedDate}*:`,
                            ``,
                            `• Sholat 5 Waktu: *${sholatCount}/5 Waktu* ${
                              log.sholatWajib.subuh.done
                                ? `(Subuh ${log.sholatWajib.subuh.time} WIB)`
                                : '(Subuh belum tercatat)'
                            }`,
                            `• Sholat Dhuha: *${
                              log.dhuha.done ? `Sudah (${log.dhuha.rakaat} Rakaat)` : 'Belum'
                            }*`,
                            `• Tilawah Al-Qur'an: *${
                              log.tilawah.done
                                ? `${log.tilawah.surah} (${log.tilawah.ayatTerakhir})`
                                : 'Belum Tilawah'
                            }*`,
                            `• Tugas Adab: *${
                              log.tugasAdab.done ? log.tugasAdab.judulTugas : 'Belum diunggah'
                            }*`,
                            ``,
                            `Terima kasih atas kerja sama Bapak/Ibu di rumah.`,
                            `Wassalamu'alaikum Wr. Wb.`,
                            `Hormat kami,`,
                            `*Wali Kelas ${student.kelas} — ${
                              getHomeroomTeacherByClass(student.kelas)?.name ||
                              currentUser?.name ||
                              schoolSettings.coordinatorName
                            }*`,
                          ].join('\n')
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#16a34a] hover:bg-[#15803d] text-white font-bold transition-colors cursor-pointer whitespace-nowrap"
                        title={`Kirim Laporan WA ke Orang Tua (${student.parentName} - ${student.parentPhone}) oleh Wali Kelas`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WA Ortu</span>
                      </a>

                      <button
                        onClick={() => onOpenStudentChecklist(student.id)}
                        className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer whitespace-nowrap"
                      >
                        Detail Input
                      </button>

                      <button
                        onClick={() => onOpenStudentReport(student.id)}
                        className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Buka Raport Adab & Kirim WA Raport"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Lightbox Modal for Student Photo Proof */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="max-w-xl w-full rounded-xl bg-white dark:bg-slate-900 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Bukti Foto Tugas Adab · {lightboxPhoto.studentName}
                </h3>
                <p className="text-xs text-slate-500">{lightboxPhoto.title}</p>
              </div>
              <button
                onClick={() => setLightboxPhoto(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-3 rounded-lg overflow-hidden bg-slate-950 flex items-center justify-center max-h-[65vh]">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.title}
                referrerPolicy="no-referrer"
                className="max-h-[62vh] w-auto object-contain"
              />
            </div>
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
              {lightboxPhoto.desc}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
