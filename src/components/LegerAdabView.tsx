import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName } from '../data/initialData';
import { AdabGrade, StudentProfile, StudentReportOverride } from '../types';
import {
  ADAB_7_POINTS,
  AdabPointKey,
  buildMergedReportOverride,
  buildSmartClassPastePlan,
  extractGridFromClipboardData,
  getAdabDescription,
  getAdabGradeFromTotal,
  parseAdabTotalInput,
  parseSpreadsheetClipboard,
} from '../utils/legerHelpers';
import { ModalPortal } from './ModalPortal';
import { EmptyStudentState } from './EmptyStudentState';

interface LegerAdabViewProps {
  initialClass?: string;
  onOpenStudentReport?: (studentId: string) => void;
}

export const LegerAdabView: React.FC<LegerAdabViewProps> = ({
  initialClass,
  onOpenStudentReport,
}) => {
  const {
    students,
    reportOverrides,
    updateReportOverride,
    bulkUpdateReportOverrides,
    computeStudentReportRows,
    setSelectedStudentId,
  } = useApp();

  const [selectedClass, setSelectedClass] = useState<string>(
    normalizeClassName(initialClass || students[0]?.kelas || '7A Tahfizh')
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'ALL_7' | 'FOCUS_POINT'>('ALL_7');
  const [focusedPointKey, setFocusedPointKey] = useState<AdabPointKey>('shalatWajib');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Set Semua modal state
  const [setAllModalKey, setSetAllModalKey] = useState<AdabPointKey | null>(null);
  const [setAllValue, setSetAllValue] = useState<string>('20');

  // Paste from Excel modal state
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteStartKey, setPasteStartKey] = useState<AdabPointKey>('shalatWajib');

  // Student Detail + Deskripsi modal state
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 3200);
  };

  const classStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => normalizeClassName(s.kelas) === selectedClass)
      .filter((s) =>
        !q
          ? true
          : s.name.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            s.nisn.toLowerCase().includes(q)
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
  }, [students, selectedClass, searchQuery]);

  const classCounts = useMemo(() => {
    const map: Record<string, number> = {};
    ALL_CLASSES.forEach((k) => {
      map[k] = 0;
    });
    students.forEach((s) => {
      const k = normalizeClassName(s.kelas);
      map[k] = (map[k] || 0) + 1;
    });
    return map;
  }, [students]);

  const getStudentPointData = (student: StudentProfile, key: AdabPointKey) => {
    const rows = computeStudentReportRows(student.id);
    const row = rows.find((r) => r.key === key);
    const ov = reportOverrides[student.id];
    const isManual = Boolean(ov?.useManualOverride);
    return {
      total: row?.monthlyCount ?? 0,
      nilai: row?.nilai ?? 'C',
      deskripsi: row?.deskripsi ?? getAdabDescription(key, row?.nilai ?? 'C'),
      isManual,
    };
  };

  const handleTotalChange = (student: StudentProfile, key: AdabPointKey, rawValue: string) => {
    const ov = reportOverrides[student.id];
    const autoRows = computeStudentReportRows(student.id);

    // Allow empty intermediate typing cleanly if user backspaces
    if (rawValue.trim() === '') {
      const merged = buildMergedReportOverride(student.id, ov, autoRows, {
        useManualOverride: true,
        rows: {
          [key]: {
            monthlyCount: 0,
            nilai: 'C',
            deskripsi: getAdabDescription(key, 'C'),
          },
        },
      });
      updateReportOverride(merged);
      return;
    }

    const parsed = parseAdabTotalInput(rawValue, key);
    if (!parsed.valid) return;

    const merged = buildMergedReportOverride(student.id, ov, autoRows, {
      useManualOverride: true,
      rows: {
        [key]: {
          monthlyCount: parsed.total ?? 0,
          nilai: parsed.nilai,
          deskripsi: parsed.deskripsi,
        },
      },
    });
    updateReportOverride(merged);
  };

  const handleGradeChange = (student: StudentProfile, key: AdabPointKey, nextGrade: AdabGrade) => {
    const ov = reportOverrides[student.id];
    const autoRows = computeStudentReportRows(student.id);
    const currentRow = autoRows.find((r) => r.key === key);
    const currentTotal = currentRow?.monthlyCount ?? 0;
    const syncedTotal =
      nextGrade === 'A'
        ? Math.max(20, currentTotal)
        : nextGrade === 'B'
        ? currentTotal >= 15 && currentTotal <= 19
          ? currentTotal
          : 17
        : nextGrade === 'C'
        ? Math.min(14, currentTotal)
        : 0;

    const merged = buildMergedReportOverride(student.id, ov, autoRows, {
      useManualOverride: true,
      rows: {
        [key]: {
          monthlyCount: syncedTotal,
          nilai: nextGrade,
          deskripsi: getAdabDescription(key, nextGrade),
        },
      },
    });
    updateReportOverride(merged);
  };

  const handleDescriptionChange = (
    student: StudentProfile,
    key: AdabPointKey,
    nextDesc: string
  ) => {
    const ov = reportOverrides[student.id];
    const autoRows = computeStudentReportRows(student.id);
    const currentRow = autoRows.find((r) => r.key === key);

    const merged = buildMergedReportOverride(student.id, ov, autoRows, {
      useManualOverride: true,
      rows: {
        [key]: {
          monthlyCount: currentRow?.monthlyCount ?? 0,
          nilai: currentRow?.nilai ?? 'C',
          deskripsi: nextDesc,
        },
      },
    });
    updateReportOverride(merged);
  };

  const applyPasteGrid = (
    grid: string[][],
    startRowIdx: number,
    startColIdx: number
  ) => {
    if (grid.length === 0 || classStudents.length === 0) return;

    const plan = buildSmartClassPastePlan(grid, classStudents, startRowIdx, {
      maxScoreCols: ADAB_7_POINTS.length - startColIdx,
    });

    const batchOverrides: StudentReportOverride[] = [];
    let updatedCells = 0;

    for (const item of plan.rows) {
      const ov = reportOverrides[item.student.id];
      const autoRows = computeStudentReportRows(item.student.id);
      const patchedRows: StudentReportOverride['rows'] = {};

      for (let c = 0; c < item.scoreCells.length; c++) {
        const pointMeta = ADAB_7_POINTS[startColIdx + c];
        if (!pointMeta) break;

        const cellRaw = item.scoreCells[c];
        if (cellRaw === '') continue;

        const parsed = parseAdabTotalInput(cellRaw, pointMeta.key);
        if (!parsed.valid) continue;

        patchedRows[pointMeta.key] = {
          monthlyCount: parsed.total ?? 0,
          nilai: parsed.nilai,
          deskripsi: parsed.deskripsi,
        };
        updatedCells++;
      }

      if (Object.keys(patchedRows).length > 0) {
        batchOverrides.push(
          buildMergedReportOverride(item.student.id, ov, autoRows, {
            useManualOverride: true,
            rows: patchedRows,
          })
        );
      }
    }

    if (batchOverrides.length > 0) {
      bulkUpdateReportOverrides(batchOverrides);
      const matchInfo = plan.detectedIdentityMode
        ? ' (cocok otomatis berdasar Nama/NIS)'
        : '';
      showToast(
        `Berhasil paste 1 kelas: ${updatedCells} nilai untuk ${batchOverrides.length} siswa kelas ${selectedClass}${matchInfo} & tersinkron ke Raport + Firebase Firestore.`
      );
    } else {
      showToast('Tidak ada angka/predikat valid yang ditemukan pada data tempelan.');
    }
  };

  const handleOneClickClassPaste = async () => {
    try {
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        const grid = parseSpreadsheetClipboard(text);
        if (grid.length > 1 || (grid[0] && grid[0].length > 1)) {
          applyPasteGrid(grid, 0, 0);
          return;
        }
        setPasteText(text || '');
      }
    } catch {
      // Browser/iframe blocked direct clipboard read -> fallback to modal with Ctrl+V
    }
    setPasteStartKey('shalatWajib');
    setIsPasteModalOpen(true);
  };

  const handleQuickBarPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const grid = extractGridFromClipboardData(e.nativeEvent.clipboardData);
    if (grid.length > 0) {
      applyPasteGrid(grid, 0, 0);
    }
  };

  const handleCellPaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    const grid = extractGridFromClipboardData(e.nativeEvent.clipboardData);
    // Multi-cell paste (multiple rows or multiple columns)
    if (grid.length > 1 || (grid[0] && grid[0].length > 1)) {
      e.preventDefault();
      applyPasteGrid(grid, rowIdx, colIdx);
    }
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    let nextRow = rowIdx;
    let nextCol = colIdx;
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      nextRow = Math.min(classStudents.length - 1, rowIdx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextRow = Math.max(0, rowIdx - 1);
    } else if (e.key === 'ArrowRight' && viewMode === 'ALL_7') {
      const input = e.currentTarget;
      if (input.selectionStart === input.value.length) {
        e.preventDefault();
        nextCol = Math.min(ADAB_7_POINTS.length - 1, colIdx + 1);
      } else {
        return;
      }
    } else if (e.key === 'ArrowLeft' && viewMode === 'ALL_7') {
      const input = e.currentTarget;
      if (input.selectionStart === 0) {
        e.preventDefault();
        nextCol = Math.max(0, colIdx - 1);
      } else {
        return;
      }
    } else {
      return;
    }

    const target = inputRefs.current[`${nextRow}_${nextCol}`];
    if (target) {
      target.focus();
      target.select();
    }
  };

  const handleConfirmSetAll = () => {
    if (!setAllModalKey) return;
    const parsed = parseAdabTotalInput(setAllValue, setAllModalKey);
    if (!parsed.valid) {
      showToast('Masukkan angka total yang valid (misal: 20) atau huruf A/B/C.');
      return;
    }

    const batch: StudentReportOverride[] = classStudents.map((s) => {
      const ov = reportOverrides[s.id];
      const autoRows = computeStudentReportRows(s.id);
      return buildMergedReportOverride(s.id, ov, autoRows, {
        useManualOverride: true,
        rows: {
          [setAllModalKey]: {
            monthlyCount: parsed.total ?? 0,
            nilai: parsed.nilai,
            deskripsi: parsed.deskripsi,
          },
        },
      });
    });

    bulkUpdateReportOverrides(batch);
    const pointLabel = ADAB_7_POINTS.find((p) => p.key === setAllModalKey)?.label || '';
    showToast(
      `Total ${parsed.total} (Nilai ${parsed.nilai}) diterapkan untuk ${batch.length} siswa pada poin "${pointLabel}" dan tersinkron ke Raport.`
    );
    setSetAllModalKey(null);
  };

  const handleResetClassToAuto = () => {
    const batch: StudentReportOverride[] = classStudents.map((s) => {
      const ov = reportOverrides[s.id];
      const autoRows = computeStudentReportRows(s.id);
      return buildMergedReportOverride(s.id, ov, autoRows, {
        useManualOverride: false,
      });
    });
    bulkUpdateReportOverrides(batch);
    showToast(
      `Leger Adab kelas ${selectedClass} (${batch.length} siswa) dikembalikan ke hitung otomatis dari rekap checklist harian.`
    );
  };

  const handleSyncAllCurrentToRaport = () => {
    const batch: StudentReportOverride[] = classStudents.map((s) => {
      const ov = reportOverrides[s.id];
      const autoRows = computeStudentReportRows(s.id);
      const syncedRows: StudentReportOverride['rows'] = {};
      autoRows.forEach((r) => {
        const grade = getAdabGradeFromTotal(r.monthlyCount);
        syncedRows[r.key] = {
          monthlyCount: r.monthlyCount,
          nilai: ov?.useManualOverride ? r.nilai || grade : grade,
          deskripsi:
            ov?.useManualOverride && r.deskripsi
              ? r.deskripsi
              : getAdabDescription(r.key, ov?.useManualOverride ? r.nilai || grade : grade),
        };
      });
      return buildMergedReportOverride(s.id, ov, autoRows, {
        useManualOverride: true,
        rows: syncedRows,
      });
    });
    bulkUpdateReportOverrides(batch);
    showToast(
      `${batch.length} siswa kelas ${selectedClass} disinkronkan penuh (Total, Nilai A/B/C, & Deskripsi) ke hasil akhir Raport Adab & Firebase Firestore.`
    );
  };

  const handleCopyTsvToExcel = () => {
    const header = [
      'No',
      'NIS',
      'NISN',
      'Nama',
      ...ADAB_7_POINTS.flatMap((p) => [`${p.shortLabel} (Total)`, `${p.shortLabel} (Nilai)`]),
    ].join('\t');
    const lines = classStudents.map((s, idx) => {
      const cols = ADAB_7_POINTS.flatMap((p) => {
        const d = getStudentPointData(s, p.key);
        return [String(d.total), d.nilai];
      });
      return [String(idx + 1), s.nis, s.nisn, s.name, ...cols].join('\t');
    });
    navigator.clipboard?.writeText([header, ...lines].join('\n'));
    showToast(`Leger Adab kelas ${selectedClass} disalin! Siap ditempel (Paste) ke Excel / Google Sheets.`);
  };

  const handleExportCsv = () => {
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = [
      'No',
      'NIS',
      'NISN',
      'Nama',
      'Kelas',
      ...ADAB_7_POINTS.flatMap((p) => [
        `${p.label} - Total`,
        `${p.label} - Nilai`,
        `${p.label} - Deskripsi`,
      ]),
    ];
    const rowsCsv = classStudents.map((s, idx) => [
      idx + 1,
      s.nis,
      s.nisn,
      s.name,
      s.kelas,
      ...ADAB_7_POINTS.flatMap((p) => {
        const d = getStudentPointData(s, p.key);
        return [d.total, d.nilai, d.deskripsi];
      }),
    ]);
    const csv = [header, ...rowsCsv].map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Leger_Raport_Adab_7_Poin_${selectedClass.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`File CSV Leger Raport Adab kelas ${selectedClass} berhasil diunduh.`);
  };

  if (students.length === 0) {
    return <EmptyStudentState title="Leger Raport Adab Belum Tersedia — Data Siswa Kosong" />;
  }

  const focusedPointMeta =
    ADAB_7_POINTS.find((p) => p.key === focusedPointKey) || ADAB_7_POINTS[0];
  const detailStudent = detailStudentId
    ? students.find((s) => s.id === detailStudentId) || null
    : null;

  const badgeTone = (grade: AdabGrade) =>
    grade === 'A'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
      : grade === 'B'
      ? 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800'
      : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5 shadow-2xs">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Leger Raport Adab (7 Poin Adab — Total Nilai &amp; Deskripsi)
              </h2>
              <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                Sinkron Langsung ke Raport Adab
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Input <strong>Total</strong> per poin (contoh: <strong>20 → Nilai A</strong> + deskripsi otomatis). Mendukung ketik langsung, navigasi panah/Enter, atau{' '}
              <strong>Copy-Paste langsung dari Excel / Google Sheets</strong> ke dalam sel tabel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOneClickClassPaste}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-2xs cursor-pointer"
              title="Tempel langsung seluruh siswa 1 kelas dari Excel / Google Sheets"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Paste Langsung 1 Kelas</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPasteText('');
                setPasteStartKey('shalatWajib');
                setIsPasteModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-3 py-2 text-xs font-bold text-sky-800 dark:text-sky-300 hover:bg-sky-100 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Modal Paste + Pratinjau</span>
            </button>

            <button
              type="button"
              onClick={handleSyncAllCurrentToRaport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3 py-2 text-xs font-extrabold text-white shadow-2xs cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Sinkronkan ke Hasil Akhir</span>
            </button>

            <button
              type="button"
              onClick={handleCopyTsvToExcel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-emerald-600" />
              <span>Salin Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Unduh CSV</span>
            </button>

            <button
              type="button"
              onClick={handleResetClassToAuto}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer"
              title="Kembalikan kelas ini ke hitung otomatis dari rekap checklist harian"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset ke Otomatis</span>
            </button>
          </div>
        </div>

        {/* Class Filter Pills + Mode Switcher + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_CLASSES.map((kls) => (
              <button
                key={kls}
                type="button"
                onClick={() => setSelectedClass(kls)}
                className={`px-2.5 py-1 rounded-md text-xs font-bold font-mono transition-colors cursor-pointer ${
                  selectedClass === kls
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-700'
                }`}
              >
                {kls} ({classCounts[kls] || 0})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('ALL_7')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  viewMode === 'ALL_7'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                7 Poin Sekaligus
              </button>
              <button
                type="button"
                onClick={() => setViewMode('FOCUS_POINT')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  viewMode === 'FOCUS_POINT'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Fokus 1 Poin + Deskripsi
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama / NIS..."
                className="w-44 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Point selector bar when in FOCUS_POINT mode */}
        {viewMode === 'FOCUS_POINT' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-bold text-slate-500 mr-1">
              Pilih Poin Adab:
            </span>
            {ADAB_7_POINTS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setFocusedPointKey(p.key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  focusedPointKey === p.key
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-sky-50'
                }`}
              >
                {p.no}. {p.label}
              </button>
            ))}
          </div>
        )}
        {/* Quick 1-Class Direct Paste Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex-1 flex items-center gap-2 rounded-xl border-2 border-dashed border-sky-300 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 px-3 py-1.5">
            <ClipboardPaste className="w-4 h-4 text-sky-600 shrink-0" />
            <input
              type="text"
              readOnly
              value=""
              onPaste={handleQuickBarPaste}
              placeholder={`Klik di sini lalu tekan Ctrl+V / Cmd+V untuk PASTE LANGSUNG 1 KELAS ${selectedClass} (${classStudents.length} siswa) dari Excel...`}
              className="w-full bg-transparent text-xs font-semibold text-sky-900 dark:text-sky-200 placeholder:text-sky-700/80 dark:placeholder:text-sky-300/80 focus:outline-none cursor-text"
            />
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
            Bisa salin nilai saja (1–7 kolom) atau lengkap dengan kolom <strong>No / NIS / Nama</strong>
          </span>
        </div>
      </div>

      {statusToast && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
          ✓ {statusToast}
        </div>
      )}

      {/* Spreadsheet Grid */}
      <div className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh]">
          {viewMode === 'ALL_7' ? (
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-20">
                <tr className="bg-[#D9EAD3] dark:bg-emerald-950 text-slate-900 dark:text-white font-extrabold">
                  <th
                    colSpan={3}
                    className="border border-slate-400 dark:border-slate-700 px-2 py-1.5 text-center bg-[#DCE6F1] dark:bg-sky-950/70"
                  >
                    NOMOR
                  </th>
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-30 border border-slate-400 dark:border-slate-700 px-3 py-2 text-center bg-[#F4CCCC] dark:bg-rose-950/60 min-w-[200px]"
                  >
                    NAMA SISWA ({classStudents.length})
                  </th>
                  {ADAB_7_POINTS.map((p) => (
                    <th
                      key={p.key}
                      colSpan={2}
                      className="border border-slate-400 dark:border-slate-700 px-2 py-1.5 text-center min-w-[132px]"
                    >
                      <div className="leading-tight font-extrabold text-[11px]">
                        {p.no}. {p.label}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSetAllModalKey(p.key);
                          setSetAllValue('20');
                        }}
                        className="mt-1 inline-flex items-center justify-center rounded-full bg-[#38D4F5] hover:bg-[#1EC5E8] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-2xs cursor-pointer"
                      >
                        Set Nilai Semua
                      </button>
                    </th>
                  ))}
                  <th
                    rowSpan={2}
                    className="border border-slate-400 dark:border-slate-700 px-2.5 py-2 text-center bg-[#E8F4FD] dark:bg-slate-800 min-w-[120px]"
                  >
                    Detail &amp; Raport
                  </th>
                </tr>
                <tr className="bg-[#EBF3E8] dark:bg-emerald-900/50 text-slate-800 dark:text-slate-100 font-bold text-[11px]">
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-1 text-center w-10 bg-[#DCE6F1] dark:bg-sky-950/70">
                    URUT
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-1 text-center w-24 bg-[#DCE6F1] dark:bg-sky-950/70">
                    INDUK
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-1 text-center w-24 bg-[#DCE6F1] dark:bg-sky-950/70">
                    NISN
                  </th>
                  {ADAB_7_POINTS.map((p) => (
                    <React.Fragment key={p.key}>
                      <th className="border border-slate-400 dark:border-slate-700 px-1.5 py-1 text-center w-16 bg-[#D9D2E9] dark:bg-violet-950/50">
                        TOTAL
                      </th>
                      <th className="border border-slate-400 dark:border-slate-700 px-1.5 py-1 text-center w-14 bg-[#C9DAF8] dark:bg-indigo-950/50">
                        NILAI
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {classStudents.map((student, rowIdx) => (
                  <tr
                    key={student.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center font-mono text-slate-600 dark:text-slate-300 bg-[#F4F8FC] dark:bg-slate-900">
                      {rowIdx + 1}
                    </td>
                    <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-[#F4F8FC] dark:bg-slate-900">
                      {student.nis}
                    </td>
                    <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-[#F4F8FC] dark:bg-slate-900">
                      {student.nisn}
                    </td>
                    <td className="sticky left-0 z-10 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 font-semibold text-slate-900 dark:text-white bg-[#E8F4FD] dark:bg-sky-950/60">
                      <div className="truncate max-w-[210px]" title={student.name}>
                        {student.name}
                      </div>
                    </td>

                    {ADAB_7_POINTS.map((p, colIdx) => {
                      const d = getStudentPointData(student, p.key);
                      return (
                        <React.Fragment key={p.key}>
                          <td
                            className="border border-slate-300 dark:border-slate-700 p-0 bg-[#FFF9DB] dark:bg-amber-950/25"
                            title={`${student.name} · ${p.label}\nDeskripsi: ${d.deskripsi}`}
                          >
                            <input
                              ref={(el) => {
                                inputRefs.current[`${rowIdx}_${colIdx}`] = el;
                              }}
                              type="text"
                              inputMode="numeric"
                              value={String(d.total)}
                              onChange={(e) => handleTotalChange(student, p.key, e.target.value)}
                              onPaste={(e) => handleCellPaste(e, rowIdx, colIdx)}
                              onKeyDown={(e) => handleCellKeyDown(e, rowIdx, colIdx)}
                              onFocus={(e) => e.currentTarget.select()}
                              className="w-full h-8 px-1 text-center font-mono font-bold text-slate-900 dark:text-white bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-2 focus:outline-emerald-600"
                            />
                          </td>
                          <td
                            className="border border-slate-300 dark:border-slate-700 px-1 py-1 text-center bg-white dark:bg-slate-900"
                            title={d.deskripsi}
                          >
                            <span
                              className={`inline-flex items-center justify-center w-6 h-6 rounded border text-[11px] font-extrabold font-mono ${badgeTone(
                                d.nilai
                              )}`}
                            >
                              {d.nilai || '-'}
                            </span>
                          </td>
                        </React.Fragment>
                      );
                    })}

                    <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center bg-white dark:bg-slate-900">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailStudentId(student.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="Lihat & Edit 7 Poin beserta Deskripsi"
                        >
                          <Eye className="w-3 h-3 text-sky-600" />
                          <span>Deskripsi</span>
                        </button>
                        {onOpenStudentReport && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudentId(student.id);
                              onOpenStudentReport(student.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 hover:bg-emerald-800 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                            title="Buka Raport Adab A4 Siswa"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Raport</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            /* FOCUS 1 POIN + DESKRIPSI VIEW */
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-20">
                <tr className="bg-[#D9EAD3] dark:bg-emerald-950 text-slate-900 dark:text-white font-extrabold">
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-2 text-center w-12 bg-[#DCE6F1] dark:bg-sky-950/70">
                    URUT
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-2 text-center w-24 bg-[#DCE6F1] dark:bg-sky-950/70">
                    INDUK
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-2 text-center w-24 bg-[#DCE6F1] dark:bg-sky-950/70">
                    NISN
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-3 py-2 text-left bg-[#F4CCCC] dark:bg-rose-950/60 min-w-[200px]">
                    NAMA SISWA
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-2 text-center w-32 bg-[#D9D2E9] dark:bg-violet-950/50">
                    <div>TOTAL ({focusedPointMeta.no})</div>
                    <button
                      type="button"
                      onClick={() => {
                        setSetAllModalKey(focusedPointMeta.key);
                        setSetAllValue('20');
                      }}
                      className="mt-1 inline-flex items-center justify-center rounded-full bg-[#38D4F5] hover:bg-[#1EC5E8] px-2.5 py-0.5 text-[10px] font-extrabold text-white cursor-pointer"
                    >
                      Set Nilai Semua
                    </button>
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-2 text-center w-24 bg-[#C9DAF8] dark:bg-indigo-950/50">
                    NILAI
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-3 py-2 text-left min-w-[300px]">
                    DESKRIPSI RAPORT ({focusedPointMeta.label})
                  </th>
                  <th className="border border-slate-400 dark:border-slate-700 px-2 py-2 text-center w-24">
                    RAPORT
                  </th>
                </tr>
              </thead>
              <tbody>
                {classStudents.map((student, rowIdx) => {
                  const d = getStudentPointData(student, focusedPointMeta.key);
                  const colIdx = ADAB_7_POINTS.findIndex((p) => p.key === focusedPointMeta.key);
                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center font-mono bg-[#F4F8FC] dark:bg-slate-900">
                        {rowIdx + 1}
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center font-mono text-[11px] bg-[#F4F8FC] dark:bg-slate-900">
                        {student.nis}
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center font-mono text-[11px] bg-[#F4F8FC] dark:bg-slate-900">
                        {student.nisn}
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold text-slate-900 dark:text-white bg-[#E8F4FD] dark:bg-sky-950/60">
                        {student.name}
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 p-0 bg-[#FFF9DB] dark:bg-amber-950/25">
                        <input
                          ref={(el) => {
                            inputRefs.current[`${rowIdx}_${colIdx}`] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          value={String(d.total)}
                          onChange={(e) =>
                            handleTotalChange(student, focusedPointMeta.key, e.target.value)
                          }
                          onPaste={(e) => handleCellPaste(e, rowIdx, colIdx)}
                          onKeyDown={(e) => handleCellKeyDown(e, rowIdx, colIdx)}
                          onFocus={(e) => e.currentTarget.select()}
                          className="w-full h-9 px-2 text-center font-mono font-bold text-slate-900 dark:text-white bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-2 focus:outline-emerald-600"
                        />
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center bg-white dark:bg-slate-900">
                        <select
                          value={d.nilai}
                          onChange={(e) =>
                            handleGradeChange(
                              student,
                              focusedPointMeta.key,
                              e.target.value as AdabGrade
                            )
                          }
                          className={`rounded border px-2 py-1 text-xs font-extrabold font-mono cursor-pointer ${badgeTone(
                            d.nilai
                          )}`}
                        >
                          <option value="A">A</option>
                          <option value="B">B</option>
                          <option value="C">C</option>
                        </select>
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 bg-white dark:bg-slate-900">
                        <input
                          type="text"
                          value={d.deskripsi}
                          onChange={(e) =>
                            handleDescriptionChange(
                              student,
                              focusedPointMeta.key,
                              e.target.value
                            )
                          }
                          className="w-full rounded border border-transparent hover:border-slate-300 focus:border-emerald-600 bg-transparent px-2 py-1 text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
                        />
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-center bg-white dark:bg-slate-900">
                        {onOpenStudentReport && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudentId(student.id);
                              onOpenStudentReport(student.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 hover:bg-emerald-800 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Raport</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Keterangan Ketentuan Penilaian Raport Adab */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs">
        <div className="space-y-1">
          <div className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>Keterangan Ketentuan Nilai &amp; Deskripsi Raport Adab (7 Poin):</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-emerald-800 dark:text-emerald-300 font-bold">
              A : Total ≥ 20 → &quot;Sangat tertib dan rajin melaksanakan ...&quot;
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 dark:bg-sky-950/50 px-2 py-0.5 text-sky-800 dark:text-sky-300 font-bold">
              B : Total 15 – 19 → &quot;Tertib dan rajin melaksanakan ...&quot;
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-amber-800 dark:text-amber-300 font-bold">
              C : Total ≤ 14 → &quot;Cukup tertib dan rajin melaksanakan ...&quot;
            </span>
          </div>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          Tips: Blok kolom <strong>TOTAL</strong> di Excel/Google Sheets lalu tekan{' '}
          <kbd className="rounded border border-slate-300 px-1 py-0.5 font-mono">Ctrl+V</kbd> /{' '}
          <kbd className="rounded border border-slate-300 px-1 py-0.5 font-mono">Cmd+V</kbd> langsung pada sel kuning pertama.
        </div>
      </div>

      {/* Modal: Set Nilai Semua per Poin Adab */}
      {setAllModalKey && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setSetAllModalKey(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Set Total Semua Siswa — Kelas {selectedClass}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Poin:{' '}
                    <strong>
                      {ADAB_7_POINTS.find((p) => p.key === setAllModalKey)?.label}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSetAllModalKey(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Masukkan Total Nilai (misal: 20 untuk A, 18 untuk B, 10 untuk C)
                </label>
                <input
                  type="text"
                  autoFocus
                  value={setAllValue}
                  onChange={(e) => setSetAllValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmSetAll();
                  }}
                  placeholder="20"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-amber-50/70 dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                />
                {(() => {
                  const preview = parseAdabTotalInput(setAllValue, setAllModalKey);
                  if (!preview.valid) return null;
                  return (
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 p-2.5 text-xs">
                      <div>
                        Predikat Otomatis: <strong>Nilai {preview.nilai}</strong> (Total:{' '}
                        {preview.total})
                      </div>
                      <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                        Deskripsi: &quot;{preview.deskripsi}&quot;
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSetAllModalKey(null)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSetAll}
                  className="rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                >
                  Terapkan ke {classStudents.length} Siswa
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Paste Massal dari Excel */}
      {isPasteModalOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={() => setIsPasteModalOpen(false)}
          >
            <div
              className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Tempel Data Leger Adab dari Excel / Google Sheets ({selectedClass})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Salin 1 kolom (vertikal) atau hingga 7 kolom sekaligus dari Excel (urutan siswa A–Z), lalu tempel di bawah ini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPasteModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mulai dari Kolom Poin Adab:
                  </label>
                  <select
                    value={pasteStartKey}
                    onChange={(e) => setPasteStartKey(e.target.value as AdabPointKey)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-semibold text-slate-900 dark:text-white"
                  >
                    {ADAB_7_POINTS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.no}. {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 px-3 py-2 text-[11px] text-sky-900 dark:text-sky-200">
                  Jumlah siswa pada filter aktif: <strong>{classStudents.length} siswa</strong>. Nilai angka otomatis dikonversi menjadi <strong>A / B / C</strong> &amp; deskripsi Raport.
                </div>
              </div>

              <textarea
                rows={6}
                autoFocus
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'Contoh tempelan 1 kelas dari Excel (boleh tanpa/dengan Nama & NIS, tab antar kolom):\n22\t20\t21\t20\t19\t22\t20\n19\t18\t20\t17\t12\t20\t19\n10\t14\t15\t12\t8\t14\t12'}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
              />

              {(() => {
                const startColIdx = Math.max(
                  0,
                  ADAB_7_POINTS.findIndex((p) => p.key === pasteStartKey)
                );
                const grid = parseSpreadsheetClipboard(pasteText);
                const plan = buildSmartClassPastePlan(grid, classStudents, 0, {
                  maxScoreCols: ADAB_7_POINTS.length - startColIdx,
                });
                if (plan.rows.length === 0) return null;
                return (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      <span>
                        ✓ Terdeteksi <strong>{plan.rows.length} siswa</strong> di kelas{' '}
                        {selectedClass}
                        {plan.detectedIdentityMode
                          ? ' (cocok otomatis by Nama/NIS)'
                          : ' (urut daftar kelas A–Z)'}
                      </span>
                      {plan.skippedHeaderCount > 0 && (
                        <span className="text-[11px] font-normal text-slate-600 dark:text-slate-400">
                          {plan.skippedHeaderCount} baris header dilewati otomatis
                        </span>
                      )}
                    </div>
                    <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <table className="w-full text-[11px]">
                        <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0">
                          <tr>
                            <th className="px-2 py-1 text-left">Siswa</th>
                            <th className="px-2 py-1 text-left">Kolom Nilai Terbaca</th>
                          </tr>
                        </thead>
                        <tbody>
                          {plan.rows.slice(0, 12).map((r, idx) => (
                            <tr
                              key={r.student.id + idx}
                              className="border-t border-slate-100 dark:border-slate-800"
                            >
                              <td className="px-2 py-1 font-semibold text-slate-800 dark:text-slate-200">
                                {idx + 1}. {r.student.name}
                              </td>
                              <td className="px-2 py-1 font-mono text-emerald-700 dark:text-emerald-300">
                                {r.scoreCells.join(' | ')}
                              </td>
                            </tr>
                          ))}
                          {plan.rows.length > 12 && (
                            <tr>
                              <td
                                colSpan={2}
                                className="px-2 py-1 text-center text-slate-500 italic"
                              >
                                ... dan {plan.rows.length - 12} siswa lainnya
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPasteModalOpen(false)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const grid = parseSpreadsheetClipboard(pasteText);
                    const startColIdx = Math.max(
                      0,
                      ADAB_7_POINTS.findIndex((p) => p.key === pasteStartKey)
                    );
                    applyPasteGrid(grid, 0, startColIdx);
                    setIsPasteModalOpen(false);
                  }}
                  className="rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                >
                  Terapkan ke 1 Kelas ({classStudents.length} Siswa)
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Detail & Deskripsi 7 Poin Adab per Siswa */}
      {detailStudent && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={() => setDetailStudentId(null)}
          >
            <div
              className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Pratinjau &amp; Edit 7 Poin Adab + Deskripsi — {detailStudent.name}
                  </h3>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">
                    Kelas {detailStudent.kelas} · NIS: {detailStudent.nis} · NISN:{' '}
                    {detailStudent.nisn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailStudentId(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2.5">
                {ADAB_7_POINTS.map((p) => {
                  const d = getStudentPointData(detailStudent, p.key);
                  return (
                    <div
                      key={p.key}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 text-xs"
                    >
                      <div className="sm:col-span-4 font-bold text-slate-900 dark:text-white">
                        {p.no}. {p.label}
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] text-slate-500 mb-0.5">
                          Total
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={String(d.total)}
                          onChange={(e) =>
                            handleTotalChange(detailStudent, p.key, e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-[#FFF9DB] dark:bg-slate-900 px-2 py-1 text-center font-mono font-bold text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-1 text-center">
                        <label className="block text-[10px] text-slate-500 mb-0.5">
                          Nilai
                        </label>
                        <span
                          className={`inline-flex items-center justify-center w-8 h-7 rounded border text-xs font-extrabold font-mono ${badgeTone(
                            d.nilai
                          )}`}
                        >
                          {d.nilai}
                        </span>
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block text-[10px] text-slate-500 mb-0.5">
                          Deskripsi Raport (Otomatis / Edit Manual)
                        </label>
                        <input
                          type="text"
                          value={d.deskripsi}
                          onChange={(e) =>
                            handleDescriptionChange(detailStudent, p.key, e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                {onOpenStudentReport && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(detailStudent.id);
                      setDetailStudentId(null);
                      onOpenStudentReport(detailStudent.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Lihat Raport A4 Siswa</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailStudentId(null)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
