import React, { useState } from 'react';
import {
  BellOff,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FocusAlertItem } from '../types';
import proofAdabHomeImg from '../assets/images/adab_proof_helping_parents_1790646118348.jpg';

interface FocusModeAlertSystemProps {
  onNavigateToChecklistSection?: (section: 'prayer' | 'adab') => void;
}

export const FocusModeAlertSystem: React.FC<FocusModeAlertSystemProps> = ({
  onNavigateToChecklistSection,
}) => {
  const {
    students,
    selectedStudentId,
    selectedDate,
    getStudentDateLog,
    saveDailyLog,
    focusModeEnabled,
    setFocusModeEnabled,
    focusReferenceTime,
    setFocusReferenceTime,
    focusAlerts,
    dismissedFocusAlertIds,
    dismissFocusAlert,
    resetDismissedFocusAlerts,
    sendGentleFocusNotification,
  } = useApp();

  const [isMinimized, setIsMinimized] = useState(false);
  const [whisperFeedback, setWhisperFeedback] = useState<string | null>(null);

  if (!focusModeEnabled) return null;

  const activeStudent =
    students.find((s) => s.id === selectedStudentId) || students[0];
  if (!activeStudent) return null;

  const log = getStudentDateLog(activeStudent.id, selectedDate);
  const visibleAlerts = focusAlerts.filter(
    (a) => !dismissedFocusAlertIds.includes(a.id)
  );

  const showFeedback = (msg: string) => {
    setWhisperFeedback(msg);
    setTimeout(() => setWhisperFeedback(null), 2600);
  };

  const handleQuickResolvePrayer = (alertItem: FocusAlertItem) => {
    if (!alertItem.prayerKey) return;
    const key = alertItem.prayerKey;
    const defaultTimes: Record<string, string> = {
      subuh: '04:30',
      dzuhur: '12:10',
      ashar: '15:25',
      maghrib: '17:58',
      isya: '19:15',
    };
    const updated = {
      ...log,
      sholatWajib: {
        ...log.sholatWajib,
        [key]: {
          ...log.sholatWajib[key],
          done: true,
          onTime: true,
          time: defaultTimes[key] || '12:00',
        },
      },
    };
    saveDailyLog(updated, `Focus Mode: Catat ${alertItem.title}`);
    showFeedback(`Alhamdulillah, ${key.toUpperCase()} tercatat tepat waktu.`);
  };

  const handleQuickAttachAdabPhoto = () => {
    const nowTime =
      new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB';
    const updated = {
      ...log,
      tugasAdab: {
        ...log.tugasAdab,
        done: true,
        judulTugas:
          log.tugasAdab.judulTugas ||
          'Adab Merapikan Kamar Tidur & Membantu Orang Tua',
        deskripsi:
          log.tugasAdab.deskripsi ||
          'Telah melaksanakan tugas adab harian di rumah dengan tertib dan mandiri.',
        photoDataUrl: proofAdabHomeImg,
        photoFileName: 'bukti_tugas_adab_harian.jpg',
        uploadedAt: `${selectedDate} · ${nowTime}`,
      },
    };
    saveDailyLog(updated, 'Focus Mode: Unggah Bukti Foto Tugas Adab');
    showFeedback('Bukti foto Tugas Adab berhasil dilampirkan.');
  };

  if (visibleAlerts.length === 0) {
    return (
      <div className="fixed bottom-4 right-4 z-40 no-print">
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200/90 dark:border-emerald-800/80 bg-white/95 dark:bg-slate-900/95 px-3.5 py-2 shadow-md backdrop-blur-xs text-xs">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="font-medium text-slate-700 dark:text-slate-200">
            Focus Mode Tenang · Semua batas waktu sholat & foto adab ({selectedDate}) terpenuhi
          </span>
          {dismissedFocusAlertIds.length > 0 && (
            <button
              onClick={resetDismissedFocusAlerts}
              className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
            >
              Tampilkan ({dismissedFocusAlertIds.length})
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <aside
      aria-live="polite"
      className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-md no-print transition-all"
    >
      <div className="rounded-xl border border-slate-200/95 dark:border-slate-700/90 bg-white/95 dark:bg-slate-900/95 shadow-xl backdrop-blur-md overflow-hidden">
        {/* Top Ambient Focus Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 dark:bg-slate-800 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-xs font-semibold tracking-tight truncate">
              Focus Mode · Pengingat Lembut ({visibleAlerts.length} Item Hari Ini)
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={focusReferenceTime}
              onChange={(e) => {
                setFocusReferenceTime(e.target.value);
                resetDismissedFocusAlerts();
              }}
              title="Jam Evaluasi Batas Waktu Sholat & Tugas Adab"
              className="rounded bg-slate-800 dark:bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[11px] font-mono text-slate-200 cursor-pointer"
            >
              <option value="05:30">Evaluasi 05:30 WIB</option>
              <option value="15:00">Evaluasi 15:00 WIB</option>
              <option value="18:00">Evaluasi 18:00 WIB</option>
              <option value="20:45">Evaluasi 20:45 WIB</option>
              <option value="22:00">Evaluasi 22:00 WIB</option>
              <option value="AUTO">Jam Sistem</option>
            </select>

            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              title={isMinimized ? 'Perluas Pengingat Focus Mode' : 'Kecilkan Jendela'}
            >
              {isMinimized ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={() => setFocusModeEnabled(false)}
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              title="Nonaktifkan Focus Mode sementara"
            >
              <BellOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Feedback Toast inside Focus Card */}
        {whisperFeedback && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/60 border-b border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200">
            ✓ {whisperFeedback}
          </div>
        )}

        {/* Body (Collapsible for non-intrusive experience) */}
        {!isMinimized && (
          <div className="p-3.5 space-y-2.5 max-h-[340px] overflow-y-auto">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-100 dark:border-slate-800">
              <span>
                Siswa: <strong className="text-slate-800 dark:text-slate-200">{activeStudent.name}</strong> ({activeStudent.kelas})
              </span>
              <span className="font-mono">Tanggal: {selectedDate}</span>
            </div>

            {visibleAlerts.map((alert) => {
              const isAdab = alert.category === 'adab_task_unuploaded';
              return (
                <div
                  key={alert.id}
                  className={`rounded-lg border p-3 transition-colors ${
                    isAdab
                      ? 'border-amber-200/90 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      {isAdab ? (
                        <Camera className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                          {alert.title}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {alert.subtitle}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => dismissFocusAlert(alert.id)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 shrink-0 cursor-pointer"
                      title="Tunda / Sembunyikan pengingat ini"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Non-intrusive Quick Actions */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/50">
                    <span className="text-[10px] font-mono text-slate-500">
                      Batas: {alert.deadlineTime}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isAdab ? (
                        <>
                          <button
                            onClick={() => {
                              if (onNavigateToChecklistSection) {
                                onNavigateToChecklistSection('adab');
                              }
                            }}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                          >
                            Ke Form Unggah
                          </button>
                          <button
                            onClick={handleQuickAttachAdabPhoto}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-[11px] font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                          >
                            <Camera className="w-3 h-3" />
                            <span>Lampirkan Foto</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              sendGentleFocusNotification(alert);
                              showFeedback('Pesan pengingat lembut dikirim ke pusat notifikasi.');
                            }}
                            className="flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                            title="Kirim ke Kotak Masuk Notifikasi Siswa/Wali"
                          >
                            <Send className="w-3 h-3" />
                            <span>Bisikkan</span>
                          </button>
                          <button
                            onClick={() => handleQuickResolvePrayer(alert)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-[11px] font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Tandai Tuntas</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
