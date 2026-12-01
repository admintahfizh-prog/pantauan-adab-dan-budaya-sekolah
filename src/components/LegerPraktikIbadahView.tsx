import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName } from '../data/initialData';
import { StudentProfile, StudentReportOverride } from '../types';
import {
  PRAKTIK_IBADAH_GROUPS,
  PraktikIbadahKey,
  buildMergedReportOverride,
  buildSmartClassPastePlan,
  extractGridFromClipboardData,
  getPraktikIbadahGrade,
  parsePraktikAngkaInput,
  parseSpreadsheetClipboard,
} from '../utils/legerHelpers';
import { ModalPortal } from './ModalPortal';
import { EmptyStudentState } from './EmptyStudentState';

interface LegerPraktikIbadahViewProps {
  initialClass?: string;
  onOpenStudentReport?: (studentId: string) => void;
}

export const LegerPraktikIbadahView: React.FC<LegerPraktikIbadahViewProps> = ({
  initialClass,
  onOpenStudentReport,
}) => {
  const {
    students,
    reportOverrides,
    updateReportOverride,
    bulkUpdateReportOverrides,
    computeStudentReportRows,
    getStudentExam,
    setSelectedStudentId,
  } = useApp();

  const [selectedClass, setSelectedClass] = useState<string>(
    normalizeClassName(initialClass || students[0]?.kelas || '7A Tahfizh')
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Set Nilai Semua modal
  const [setAllGroupKey, setSetAllGroupKey] = useState<PraktikIbadahKey | null>(null);
  const [setAllScoreInput, setSetAllScoreInput] = useState<string>('88');

  // Paste from Excel modal
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteStartGroup, setPasteStartGroup] = useState<PraktikIbadahKey>('shalat');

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

  const getAutoPraktikMap = (studentId: string) => {
    const exam = getStudentExam(studentId);
    const sholatInds = exam.indicators.filter(
      (i) => i.category === 'Gerakan Sholat' || i.category === 'Bacaan Sholat'
    );
    const dzikirInds = exam.indicators.filter((i) => i.category === "Dzikir Ba'da Sholat");
    const doaInds = exam.indicators.filter((i) => i.category === 'Doa Setelah Sholat');

    const avgSholat = Math.round(
      sholatInds.reduce((acc, i) => acc + i.score, 0) / (sholatInds.length || 1)
    );
    const avgDzikir = Math.round(
      dzikirInds.reduce((acc, i) => acc + i.score, 0) / (dzikirInds.length || 1)
    );
    const avgDoa = Math.round(
      doaInds.reduce((acc, i) => acc + i.score, 0) / (doaInds.length || 1)
    );

    return {
      shalat: { angka: String(avgSholat), huruf: getPraktikIbadahGrade(avgSholat) },
      dzikirDoa: { angka: String(avgDzikir), huruf: getPraktikIbadahGrade(avgDzikir) },
      doaHarian: { angka: String(avgDoa), huruf: getPraktikIbadahGrade(avgDoa) },
    };
  };

  const getStudentPraktikMap = (student: StudentProfile) => {
    const ov = reportOverrides[student.id];
    if (ov?.useManualPraktikIbadah && ov.praktikIbadah) {
      return {
        shalat: {
          angka: ov.praktikIbadah.shalat?.angka ?? '',
          huruf: ov.praktikIbadah.shalat?.huruf ?? '',
        },
        dzikirDoa: {
          angka: ov.praktikIbadah.dzikirDoa?.angka ?? '',
          huruf: ov.praktikIbadah.dzikirDoa?.huruf ?? '',
        },
        doaHarian: {
          angka: ov.praktikIbadah.doaHarian?.angka ?? '',
          huruf: ov.praktikIbadah.doaHarian?.huruf ?? '',
        },
      };
    }
    return getAutoPraktikMap(student.id);
  };

  const handleAngkaChange = (
    student: StudentProfile,
    key: PraktikIbadahKey,
    rawValue: string
  ) => {
    const ov = reportOverrides[student.id];
    const autoRows = computeStudentReportRows(student.id);
    const basePraktik = getStudentPraktikMap(student);
    const parsed = parsePraktikAngkaInput(rawValue);

    const nextPraktik = {
      ...basePraktik,
      [key]: parsed.valid
        ? { angka: parsed.angka, huruf: parsed.huruf }
        : { angka: rawValue, huruf: basePraktik[key].huruf },
    };

    const merged = buildMergedReportOverride(student.id, ov, autoRows, {
      useManualPraktikIbadah: true,
      praktikIbadah: nextPraktik,
    });
    updateReportOverride(merged);
  };

  const handleHurufChange = (
    student: StudentProfile,
    key: PraktikIbadahKey,
    nextHuruf: string
  ) => {
    const ov = reportOverrides[student.id];
    const autoRows = computeStudentReportRows(student.id);
    const basePraktik = getStudentPraktikMap(student);

    const merged = buildMergedReportOverride(student.id, ov, autoRows, {
      useManualPraktikIbadah: true,
      praktikIbadah: {
        ...basePraktik,
        [key]: {
          angka: basePraktik[key].angka,
          huruf: nextHuruf.toUpperCase().slice(0, 2),
        },
      },
    });
    updateReportOverride(merged);
  };

  const applyPasteGrid = (
    grid: string[][],
    startRowIdx: number,
    startGroupIdx: number
  ) => {
    if (grid.length === 0 || classStudents.length === 0) return;

    const plan = buildSmartClassPastePlan(grid, classStudents, startRowIdx, {
      maxScoreCols: PRAKTIK_IBADAH_GROUPS.length - startGroupIdx,
    });

    const batch: StudentReportOverride[] = [];
    let updatedCells = 0;

    for (const item of plan.rows) {
      const ov = reportOverrides[item.student.id];
      const autoRows = computeStudentReportRows(item.student.id);
      const basePraktik = getStudentPraktikMap(item.student);
      const nextPraktik = { ...basePraktik };
      let rowTouched = false;

      for (let c = 0; c < item.scoreCells.length; c++) {
        const groupMeta = PRAKTIK_IBADAH_GROUPS[startGroupIdx + c];
        if (!groupMeta) break;

        const cellRaw = item.scoreCells[c];
        if (cellRaw === '') continue;

        const parsed = parsePraktikAngkaInput(cellRaw);
        if (!parsed.valid) continue;

        nextPraktik[groupMeta.key] = {
          angka: parsed.angka,
          huruf: parsed.huruf,
        };
        rowTouched = true;
        updatedCells++;
      }

      if (rowTouched) {
        batch.push(
          buildMergedReportOverride(item.student.id, ov, autoRows, {
            useManualPraktikIbadah: true,
            praktikIbadah: nextPraktik,
          })
        );
      }
    }

    if (batch.length > 0) {
      bulkUpdateReportOverrides(batch);
      const matchInfo = plan.detectedIdentityMode
        ? ' (cocok otomatis berdasar Nama/NIS)'
        : '';
      showToast(
        `Berhasil paste 1 kelas: ${updatedCells} nilai untuk ${batch.length} siswa kelas ${selectedClass}${matchInfo} & tersinkron ke Raport + Firebase Firestore.`
      );
    } else {
      showToast('Tidak ada angka/huruf valid yang ditemukan pada data tempelan.');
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
    setPasteStartGroup('shalat');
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
    groupIdx: number
  ) => {
    const grid = extractGridFromClipboardData(e.nativeEvent.clipboardData);
    if (grid.length > 1 || (grid[0] && grid[0].length > 1)) {
      e.preventDefault();
      applyPasteGrid(grid, rowIdx, groupIdx);
    }
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    groupIdx: number
  ) => {
    let nextRow = rowIdx;
    let nextCol = groupIdx;
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      nextRow = Math.min(classStudents.length - 1, rowIdx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextRow = Math.max(0, rowIdx - 1);
    } else if (e.key === 'ArrowRight') {
      const input = e.currentTarget;
      if (input.selectionStart === input.value.length) {
        e.preventDefault();
        nextCol = Math.min(PRAKTIK_IBADAH_GROUPS.length - 1, groupIdx + 1);
      } else {
        return;
      }
    } else if (e.key === 'ArrowLeft') {
      const input = e.currentTarget;
      if (input.selectionStart === 0) {
        e.preventDefault();
        nextCol = Math.max(0, groupIdx - 1);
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
    if (!setAllGroupKey) return;
    const parsed = parsePraktikAngkaInput(setAllScoreInput);
    if (!parsed.valid) {
      showToast('Masukkan angka 0–100 atau tanda "-" yang valid.');
      return;
    }

    const batch: StudentReportOverride[] = classStudents.map((s) => {
      const ov = reportOverrides[s.id];
      const autoRows = computeStudentReportRows(s.id);
      const basePraktik = getStudentPraktikMap(s);
      return buildMergedReportOverride(s.id, ov, autoRows, {
        useManualPraktikIbadah: true,
        praktikIbadah: {
          ...basePraktik,
          [setAllGroupKey]: {
            angka: parsed.angka,
            huruf: parsed.huruf,
          },
        },
      });
    });

    bulkUpdateReportOverrides(batch);
    const label =
      PRAKTIK_IBADAH_GROUPS.find((g) => g.key === setAllGroupKey)?.label || '';
    showToast(
      `Nilai ${parsed.angka} (${parsed.huruf}) diterapkan untuk ${batch.length} siswa pada "${label}" dan tersinkron ke Raport.`
    );
    setSetAllGroupKey(null);
  };

  const handleResetToExamAuto = () => {
    const batch: StudentReportOverride[] = classStudents.map((s) => {
      const ov = reportOverrides[s.id];
      const autoRows = computeStudentReportRows(s.id);
      return buildMergedReportOverride(s.id, ov, autoRows, {
        useManualPraktikIbadah: false,
      });
    });
    bulkUpdateReportOverrides(batch);
    showToast(
      `Leger Praktik Ibadah kelas ${selectedClass} (${batch.length} siswa) dikembalikan ke otomatis dari hasil Ujian Praktik Sholat & Dzikir.`
    );
  };

  const handleSyncAllToRaport = () => {
    const batch: StudentReportOverride[] = classStudents.map((s) => {
      const ov = reportOverrides[s.id];
      const autoRows = computeStudentReportRows(s.id);
      const map = getStudentPraktikMap(s);
      const normalizedMap = {
        shalat: parsePraktikAngkaInput(map.shalat.angka),
        dzikirDoa: parsePraktikAngkaInput(map.dzikirDoa.angka),
        doaHarian: parsePraktikAngkaInput(map.doaHarian.angka),
      };
      return buildMergedReportOverride(s.id, ov, autoRows, {
        useManualPraktikIbadah: true,
        praktikIbadah: {
          shalat: {
            angka: normalizedMap.shalat.angka || map.shalat.angka,
            huruf: normalizedMap.shalat.huruf || map.shalat.huruf,
          },
          dzikirDoa: {
            angka: normalizedMap.dzikirDoa.angka || map.dzikirDoa.angka,
            huruf: normalizedMap.dzikirDoa.huruf || map.dzikirDoa.huruf,
          },
          doaHarian: {
            angka: normalizedMap.doaHarian.angka || map.doaHarian.angka,
            huruf: normalizedMap.doaHarian.huruf || map.doaHarian.huruf,
          },
        },
      });
    });
    bulkUpdateReportOverrides(batch);
    showToast(
      `${batch.length} nilai Praktik Ibadah kelas ${selectedClass} disinkronkan ke Bagian II. Ibadah Raport Adab & Firebase Firestore.`
    );
  };

  const handleCopyTsvToExcel = () => {
    const header = [
      'No',
      'NIS',
      'Nama',
      ...PRAKTIK_IBADAH_GROUPS.flatMap((g) => [`${g.label} (Angka)`, `${g.label} (Huruf)`]),
    ].join('\t');
    const lines = classStudents.map((s, idx) => {
      const p = getStudentPraktikMap(s);
      return [
        String(idx + 1),
        s.nis,
        s.name,
        p.shalat.angka,
        p.shalat.huruf,
        p.dzikirDoa.angka,
        p.dzikirDoa.huruf,
        p.doaHarian.angka,
        p.doaHarian.huruf,
      ].join('\t');
    });
    navigator.clipboard?.writeText([header, ...lines].join('\n'));
    showToast(`Leger Praktik Ibadah kelas ${selectedClass} disalin ke clipboard (format Excel).`);
  };

  const handleExportCsv = () => {
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = [
      'No',
      'NIS',
      'Nama',
      'Kelas',
      ...PRAKTIK_IBADAH_GROUPS.flatMap((g) => [`${g.label} - Angka`, `${g.label} - Huruf`]),
    ];
    const rowsCsv = classStudents.map((s, idx) => {
      const p = getStudentPraktikMap(s);
      return [
        idx + 1,
        s.nis,
        s.name,
        s.kelas,
        p.shalat.angka,
        p.shalat.huruf,
        p.dzikirDoa.angka,
        p.dzikirDoa.huruf,
        p.doaHarian.angka,
        p.doaHarian.huruf,
      ];
    });
    const csv = [header, ...rowsCsv].map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Leger_Praktik_Ibadah_${selectedClass.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`File CSV Leger Praktik Ibadah kelas ${selectedClass} berhasil diunduh.`);
  };

  if (students.length === 0) {
    return (
      <EmptyStudentState title="Leger Praktik Ibadah Belum Tersedia — Data Siswa Kosong" />
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5 shadow-2xs">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Leger Nilai Praktik Ibadah
              </h2>
              <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                Sinkron ke Raport Bagian II. Ibadah
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Input manual angka pada sel kuning, klik <strong>Set Nilai Semua</strong>, atau{' '}
              <strong>Copy-Paste langsung dari Excel / Google Sheets</strong>. Predikat huruf terisi otomatis (86–100: A, 76–85: B, 60–75: C, 0–59: D).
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
                setPasteStartGroup('shalat');
                setIsPasteModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-3 py-2 text-xs font-bold text-sky-800 dark:text-sky-300 hover:bg-sky-100 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Modal Paste + Pratinjau</span>
            </button>

            <button
              type="button"
              onClick={handleSyncAllToRaport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3 py-2 text-xs font-extrabold text-white shadow-2xs cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Sinkronkan ke Raport</span>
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
              onClick={handleResetToExamAuto}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer"
              title="Ambil nilai otomatis dari Ujian Praktik Sholat & Dzikir per siswa"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset ke Ujian Otomatis</span>
            </button>
          </div>
        </div>

        {/* Class Filter Pills & Search */}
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

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama / NIS..."
              className="w-48 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>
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
            Bisa salin nilai Angka saja (1–3 kolom) atau lengkap dengan kolom <strong>No / Nama</strong>
          </span>
        </div>
      </div>

      {statusToast && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
          ✓ {statusToast}
        </div>
      )}

      {/* Spreadsheet Grid Matching Attached Image 3 */}
      <div className="rounded-2xl border border-slate-400 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh]">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-20">
              <tr className="bg-[#D9EAD3] dark:bg-emerald-950 text-slate-900 dark:text-white font-extrabold">
                <th
                  rowSpan={2}
                  className="border border-slate-400 dark:border-slate-700 px-2 py-2 text-center w-10 bg-[#D9EAD3] dark:bg-emerald-950"
                >
                  No
                </th>
                <th
                  rowSpan={2}
                  className="sticky left-0 z-30 border border-slate-400 dark:border-slate-700 px-3 py-2 text-center min-w-[230px] bg-[#D9EAD3] dark:bg-emerald-950"
                >
                  Nama ({classStudents.length})
                </th>
                {PRAKTIK_IBADAH_GROUPS.map((grp) => (
                  <th
                    key={grp.key}
                    colSpan={2}
                    className="border border-slate-400 dark:border-slate-700 px-3 py-2 text-center min-w-[210px] bg-[#D9EAD3] dark:bg-emerald-950"
                  >
                    {grp.label}
                  </th>
                ))}
                {onOpenStudentReport && (
                  <th
                    rowSpan={2}
                    className="border border-slate-400 dark:border-slate-700 px-2.5 py-2 text-center w-20 bg-[#D9EAD3] dark:bg-emerald-950"
                  >
                    Raport
                  </th>
                )}
              </tr>
              <tr className="bg-[#D9EAD3] dark:bg-emerald-950 text-slate-900 dark:text-white font-bold">
                {PRAKTIK_IBADAH_GROUPS.map((grp) => (
                  <React.Fragment key={grp.key}>
                    <th className="border border-slate-400 dark:border-slate-700 px-2 py-1.5 text-center w-[150px] bg-[#D9EAD3] dark:bg-emerald-950">
                      <div className="flex flex-col items-center gap-1">
                        <span>Angka</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSetAllGroupKey(grp.key);
                            setSetAllScoreInput('88');
                          }}
                          className="rounded-full bg-[#38D4F5] hover:bg-[#1EC5E8] px-3.5 py-1 text-[11px] font-extrabold text-white shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Set Nilai Semua
                        </button>
                      </div>
                    </th>
                    <th className="border border-slate-400 dark:border-slate-700 px-2 py-1.5 text-center w-[68px] align-middle bg-[#D9EAD3] dark:bg-emerald-950">
                      Huruf
                    </th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {classStudents.map((student, rowIdx) => {
                const p = getStudentPraktikMap(student);
                return (
                  <tr
                    key={student.id}
                    className="hover:brightness-[0.98] transition-all"
                  >
                    <td className="border border-slate-400 dark:border-slate-700 px-2 py-2 text-center font-mono text-slate-700 dark:text-slate-200 bg-[#E8F4FD] dark:bg-sky-950/40">
                      {rowIdx + 1}
                    </td>
                    <td className="sticky left-0 z-10 border border-slate-400 dark:border-slate-700 px-3 py-2 font-medium text-slate-900 dark:text-white bg-[#E8F4FD] dark:bg-sky-950/60">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate max-w-[210px]" title={student.name}>
                          {student.name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          {student.nis}
                        </span>
                      </div>
                    </td>

                    {PRAKTIK_IBADAH_GROUPS.map((grp, grpIdx) => {
                      const val = p[grp.key];
                      return (
                        <React.Fragment key={grp.key}>
                          <td className="border border-slate-400 dark:border-slate-700 p-0 bg-[#FFF9DB] dark:bg-amber-950/25">
                            <input
                              ref={(el) => {
                                inputRefs.current[`${rowIdx}_${grpIdx}`] = el;
                              }}
                              type="text"
                              value={val.angka}
                              onChange={(e) =>
                                handleAngkaChange(student, grp.key, e.target.value)
                              }
                              onPaste={(e) => handleCellPaste(e, rowIdx, grpIdx)}
                              onKeyDown={(e) => handleCellKeyDown(e, rowIdx, grpIdx)}
                              onFocus={(e) => e.currentTarget.select()}
                              placeholder="-"
                              className="w-full h-10 px-2 text-center text-sm font-medium text-slate-900 dark:text-white bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-2 focus:outline-sky-500"
                            />
                          </td>
                          <td className="border border-slate-400 dark:border-slate-700 p-0 bg-white dark:bg-slate-900">
                            <input
                              type="text"
                              value={val.huruf}
                              onChange={(e) =>
                                handleHurufChange(student, grp.key, e.target.value)
                              }
                              maxLength={2}
                              className={`w-full h-10 px-1 text-center text-sm font-bold bg-transparent focus:outline-2 focus:outline-emerald-600 ${
                                val.huruf === 'A'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : val.huruf === 'B'
                                  ? 'text-sky-700 dark:text-sky-400'
                                  : val.huruf === 'C'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : val.huruf === 'D'
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            />
                          </td>
                        </React.Fragment>
                      );
                    })}

                    {onOpenStudentReport && (
                      <td className="border border-slate-400 dark:border-slate-700 px-2 py-1 text-center bg-white dark:bg-slate-900">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(student.id);
                            onOpenStudentReport(student.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-700 hover:bg-emerald-800 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Raport</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ketentuan Penilaian Praktik Ibadah */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs">
        <div className="space-y-1.5">
          <div className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>Ketentuan Penilaian Praktik Ibadah (Otomatis Angka → Huruf):</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px]">
            <span className="rounded-md border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 font-bold text-emerald-800 dark:text-emerald-300">
              86 – 100 : A
            </span>
            <span className="rounded-md border border-sky-300 bg-sky-50 dark:bg-sky-950/50 px-2.5 py-0.5 font-bold text-sky-800 dark:text-sky-300">
              76 – 85 : B
            </span>
            <span className="rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-0.5 font-bold text-amber-800 dark:text-amber-300">
              60 – 75 : C
            </span>
            <span className="rounded-md border border-rose-300 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-0.5 font-bold text-rose-800 dark:text-rose-300">
              0 – 59 : D
            </span>
          </div>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          Tips Copy-Paste: Blok kolom angka (1 kolom atau 3 kolom sekaligus) di Excel, lalu tekan{' '}
          <kbd className="rounded border border-slate-300 px-1 py-0.5 font-mono">Ctrl+V</kbd> /{' '}
          <kbd className="rounded border border-slate-300 px-1 py-0.5 font-mono">Cmd+V</kbd> pada sel Angka kuning.
        </div>
      </div>

      {/* Modal: Set Nilai Semua */}
      {setAllGroupKey && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setSetAllGroupKey(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Set Nilai Semua — Kelas {selectedClass}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Aspek:{' '}
                    <strong>
                      {PRAKTIK_IBADAH_GROUPS.find((g) => g.key === setAllGroupKey)?.label}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSetAllGroupKey(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Masukkan Nilai Angka (0–100) atau tanda &quot;-&quot;
                </label>
                <input
                  type="text"
                  autoFocus
                  value={setAllScoreInput}
                  onChange={(e) => setSetAllScoreInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmSetAll();
                  }}
                  placeholder="Contoh: 88"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#FFF9DB] dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                />
                {(() => {
                  const preview = parsePraktikAngkaInput(setAllScoreInput);
                  if (!preview.valid) return null;
                  return (
                    <div className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 p-2.5 text-xs">
                      Nilai Angka: <strong>{preview.angka || '(Kosong)'}</strong> → Nilai Huruf Otomatis:{' '}
                      <strong className="font-mono text-sm">{preview.huruf || '-'}</strong>
                    </div>
                  );
                })()}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSetAllGroupKey(null)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSetAll}
                  className="rounded-xl bg-[#0ea5e9] hover:bg-[#0284c7] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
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
              className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Tempel Nilai Praktik Ibadah dari Excel ({selectedClass})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Salin 1 kolom (hanya Angka) atau 3 kolom (Shalat, Dzikir, Doa) dari Excel/Sheets (urut nama A–Z), lalu tempel di bawah.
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
                    Mulai dari Kolom Aspek:
                  </label>
                  <select
                    value={pasteStartGroup}
                    onChange={(e) => setPasteStartGroup(e.target.value as PraktikIbadahKey)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-semibold text-slate-900 dark:text-white"
                  >
                    {PRAKTIK_IBADAH_GROUPS.map((g) => (
                      <option key={g.key} value={g.key}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 px-3 py-2 text-[11px] text-sky-900 dark:text-sky-200">
                  Jumlah siswa aktif: <strong>{classStudents.length} siswa</strong>. Huruf dihitung otomatis: <strong>86-100 A, 76-85 B, 60-75 C, 0-59 D</strong>.
                </div>
              </div>

              <textarea
                rows={6}
                autoFocus
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'Contoh tempelan 1 kelas dari Excel (boleh tanpa/dengan Nama & NIS, 1–3 kolom angka):\n90\t88\t92\n85\t80\t86\n75\t70\t65\n59\t55\t58'}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />

              {(() => {
                const startGroupIdx = Math.max(
                  0,
                  PRAKTIK_IBADAH_GROUPS.findIndex((g) => g.key === pasteStartGroup)
                );
                const grid = parseSpreadsheetClipboard(pasteText);
                const plan = buildSmartClassPastePlan(grid, classStudents, 0, {
                  maxScoreCols: PRAKTIK_IBADAH_GROUPS.length - startGroupIdx,
                });
                if (plan.rows.length === 0) return null;
                return (
                  <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/30 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-sky-900 dark:text-sky-200">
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
                            <th className="px-2 py-1 text-left">Nilai (Angka → Huruf)</th>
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
                              <td className="px-2 py-1 font-mono text-sky-700 dark:text-sky-300">
                                {r.scoreCells
                                  .map((c) => {
                                    const p = parsePraktikAngkaInput(c);
                                    return p.valid && p.angka
                                      ? `${p.angka} (${p.huruf})`
                                      : c;
                                  })
                                  .join(' | ')}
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
                    const startGroupIdx = Math.max(
                      0,
                      PRAKTIK_IBADAH_GROUPS.findIndex((g) => g.key === pasteStartGroup)
                    );
                    applyPasteGrid(grid, 0, startGroupIdx);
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
    </div>
  );
};
