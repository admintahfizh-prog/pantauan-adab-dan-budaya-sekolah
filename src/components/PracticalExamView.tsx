import React, { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Edit3, FileSpreadsheet, Printer, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName } from '../data/initialData';
import { ExamIndicator, UserRole } from '../types';
import { EmptyStudentState } from './EmptyStudentState';
import { LegerPraktikIbadahView } from './LegerPraktikIbadahView';
import { getPraktikIbadahGrade } from '../utils/legerHelpers';

export const PracticalExamView: React.FC = () => {
  const {
    currentUser,
    students,
    selectedStudentId,
    setSelectedStudentId,
    getStudentExam,
    saveStudentExam,
  } = useApp();

  const activeStudent =
    students.find((s) => s.id === selectedStudentId) || students[0];
  const [examClassFilter, setExamClassFilter] = useState<string>(
    normalizeClassName(activeStudent?.kelas || '7A Tahfizh')
  );
  const [tabFilter, setTabFilter] = useState<'ALL' | 'SHOLAT' | 'DZIKIR_DOA'>('ALL');
  const [isEditing, setIsEditing] = useState<boolean>(
    currentUser?.role === UserRole.GURU || currentUser?.role === UserRole.ADMIN
  );
  const [examSubView, setExamSubView] = useState<'EXAM_DETAIL' | 'LEGER_PRAKTIK'>('EXAM_DETAIL');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  if (!activeStudent) {
    return (
      <EmptyStudentState title="Ujian Praktik Belum Tersedia — Data Siswa Masih Kosong" />
    );
  }
  const examRecord = getStudentExam(activeStudent.id);

  const filteredIndicators = examRecord.indicators.filter((ind) => {
    if (tabFilter === 'SHOLAT') {
      return ind.category === 'Gerakan Sholat' || ind.category === 'Bacaan Sholat';
    }
    if (tabFilter === 'DZIKIR_DOA') {
      return ind.category === "Dzikir Ba'da Sholat" || ind.category === 'Doa Setelah Sholat';
    }
    return true;
  });

  const sholatItems = examRecord.indicators.filter(
    (i) => i.category === 'Gerakan Sholat' || i.category === 'Bacaan Sholat'
  );
  const dzikirItems = examRecord.indicators.filter(
    (i) => i.category === "Dzikir Ba'da Sholat" || i.category === 'Doa Setelah Sholat'
  );

  const avgSholat = Math.round(
    sholatItems.reduce((acc, i) => acc + i.score, 0) / (sholatItems.length || 1)
  );
  const avgDzikir = Math.round(
    dzikirItems.reduce((acc, i) => acc + i.score, 0) / (dzikirItems.length || 1)
  );
  const totalAvg = Math.round((avgSholat + avgDzikir) / 2);
  const overallPredicate = getPraktikIbadahGrade(totalAvg);

  const handleScoreChange = (indicatorId: string, newScoreRaw: number) => {
    const score = Math.max(0, Math.min(100, newScoreRaw));
    const predicate: ExamIndicator['predicate'] = getPraktikIbadahGrade(score);

    const nextIndicators = examRecord.indicators.map((item) =>
      item.id === indicatorId ? { ...item, score, predicate } : item
    );

    saveStudentExam({
      ...examRecord,
      indicators: nextIndicators,
    });
  };

  const handleNoteChange = (indicatorId: string, note: string) => {
    const nextIndicators = examRecord.indicators.map((item) =>
      item.id === indicatorId ? { ...item, note: note.slice(0, 160) } : item
    );
    saveStudentExam({
      ...examRecord,
      indicators: nextIndicators,
    });
  };

  const handleGeneralFeedbackChange = (text: string) => {
    saveStudentExam({
      ...examRecord,
      generalFeedback: text.slice(0, 300),
    });
  };

  return (
    <div className="space-y-6">
      {currentUser?.role !== UserRole.MURID && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 no-print shadow-2xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExamSubView('EXAM_DETAIL')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                examSubView === 'EXAM_DETAIL'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Penilaian Indikator Per Siswa</span>
            </button>
            <button
              type="button"
              onClick={() => setExamSubView('LEGER_PRAKTIK')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                examSubView === 'LEGER_PRAKTIK'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Leger Praktik Ibadah (Input Massal / Copy-Paste)</span>
            </button>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 px-2">
            Skala: 86–100 (A) · 76–85 (B) · 60–75 (C) · 0–59 (D)
          </span>
        </div>
      )}

      {currentUser?.role !== UserRole.MURID && examSubView === 'LEGER_PRAKTIK' ? (
        <LegerPraktikIbadahView initialClass={examClassFilter} />
      ) : (
        <>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ujian Praktik Bacaan & Gerakan Sholat serta Dzikir & Doa
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {activeStudent.name}
            </span>
            <span>·</span>
            <span className="font-mono">NISN: {activeStudent.nisn}</span>
            <span>·</span>
            <span>Kelas {activeStudent.kelas}</span>
            <span>·</span>
            <span>Penguji: {examRecord.evaluatorName}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentUser?.role !== UserRole.MURID ? (
            <>
              <select
                value={examClassFilter}
                onChange={(e) => {
                  const nextKelas = e.target.value;
                  setExamClassFilter(nextKelas);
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

              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white"
              >
                {students
                  .filter((s) => s.kelas === examClassFilter)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.kelas})
                    </option>
                  ))}
              </select>

              <button
                onClick={() => setIsEditing(!isEditing)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isEditing
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Mode Input Nilai Penguji: Aktif' : 'Buka Mode Penilaian Guru'}</span>
              </button>
            </>
          ) : (
            <span className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Data Khusus Murid: {activeStudent.name} ({activeStudent.kelas})
            </span>
          )}

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF Hasil Ujian</span>
          </button>
        </div>
      </div>

      {savedToast && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200 no-print">
          ✓ {savedToast}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Nilai Bacaan & Gerakan Sholat (8 Rukun/Sunnah)
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {avgSholat}/100
            </span>
            <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              Predikat {getPraktikIbadahGrade(avgSholat)}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Thuma&apos;ninah, Takbir, Iftitah, Al-Fatihah, Ruku&apos;, Sujud & Tasyahud
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Nilai Bacaan Dzikir & Doa Ba&apos;da Sholat (6 Materi)
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {avgDzikir}/100
            </span>
            <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              Predikat {getPraktikIbadahGrade(avgDzikir)}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Istighfar, Tasbih/Tahmid/Takbir 33x, Ayat Kursi & Doa Orang Tua
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Nilai Akhir Ujian Praktik Ibadah
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
              {totalAvg} · Predikat {overallPredicate}
            </span>
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              ✓ Lulus Sangat Baik
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono">
            Dievaluasi: {examRecord.evaluatedAt}
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            onClick={() => setTabFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tabFilter === 'ALL'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Semua Materi Ujian (14)
          </button>
          <button
            onClick={() => setTabFilter('SHOLAT')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tabFilter === 'SHOLAT'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Bacaan & Gerakan Sholat (8)
          </button>
          <button
            onClick={() => setTabFilter('DZIKIR_DOA')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tabFilter === 'DZIKIR_DOA'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Dzikir & Doa Setelah Sholat (6)
          </button>
        </div>

        {isEditing && (
          <button
            onClick={() => {
              setSavedToast(
                `Nilai Ujian Praktik Sholat & Dzikir untuk ${activeStudent.name} berhasil disimpan.`
              );
              setTimeout(() => setSavedToast(null), 2600);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Rekap Penilaian Ujian</span>
          </button>
        )}
      </div>

      {/* Rubric Table / Cards */}
      <div className="space-y-4">
        {filteredIndicators.map((ind, idx) => (
          <div
            key={ind.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          >
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span>{ind.category}</span>
                </div>

                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {ind.name}
                </h3>

                {/* Arabic Script */}
                <div
                  dir="rtl"
                  className="font-arabic text-xl sm:text-2xl leading-loose text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/50 rounded-lg px-4 py-3 border border-slate-200/70 dark:border-slate-800"
                >
                  {ind.arabic}
                </div>

                {/* Latin & Meaning */}
                <div className="space-y-1 pt-1">
                  <p className="text-xs italic text-emerald-800 dark:text-emerald-300 font-medium">
                    &ldquo;{ind.latin}&rdquo;
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Arti / Kriteria: {ind.translation}
                  </p>
                </div>
              </div>

              {/* Score & Teacher Evaluation Column */}
              <div className="w-full lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Skor & Predikat:</span>
                  <div className="flex items-baseline gap-2 font-mono">
                    <span className="text-xl font-bold text-slate-900 dark:text-white">
                      {ind.score}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      (Nilai {ind.predicate})
                    </span>
                  </div>
                </div>

                {isEditing && (
                  <div className="space-y-1.5 no-print">
                    <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                      <span>Ubah Skor (0-100):</span>
                      <span>{ind.score} Poin</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={ind.score}
                      onChange={(e) => handleScoreChange(ind.id, Number(e.target.value))}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Catatan Evaluasi Penguji:
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={ind.note}
                      onChange={(e) => handleNoteChange(ind.id, e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-xs text-slate-700 dark:text-slate-300">{ind.note}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Overall Examiner Feedback */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
          Kesimpulan & Rekomendasi Penguji Ujian Praktik Ibadah
        </h3>
        {isEditing ? (
          <textarea
            rows={2}
            value={examRecord.generalFeedback}
            onChange={(e) => handleGeneralFeedbackChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        ) : (
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {examRecord.generalFeedback}
          </p>
        )}
      </div>
        </>
      )}
    </div>
  );
};
