import { AdabGrade, AdabReportRow, StudentProfile, StudentReportOverride } from '../types';

export type AdabPointKey = AdabReportRow['key'];
export type PraktikIbadahKey = 'shalat' | 'dzikirDoa' | 'doaHarian';

export interface AdabPointMeta {
  no: number;
  key: AdabPointKey;
  label: string;
  shortLabel: string;
  activityDesc: string;
}

export const ADAB_7_POINTS: AdabPointMeta[] = [
  {
    no: 1,
    key: 'shalatWajib',
    label: 'Shalat Wajib 5 Waktu',
    shortLabel: '1. Shalat Wajib',
    activityDesc: 'shalat wajib',
  },
  {
    no: 2,
    key: 'shalatDhuha',
    label: 'Shalat Dhuha',
    shortLabel: '2. Shalat Dhuha',
    activityDesc: 'shalat sunah dhuha',
  },
  {
    no: 3,
    key: 'tilawah',
    label: "Tilawah Al-Qur'an",
    shortLabel: "3. Tilawah Al-Qur'an",
    activityDesc: 'tilawah al quran',
  },
  {
    no: 4,
    key: 'dzikirDoa',
    label: "Dzikir & Do'a Ba'da Shalat Wajib",
    shortLabel: "4. Dzikir & Do'a",
    activityDesc: "dzikir dan doa ba'da shalat",
  },
  {
    no: 5,
    key: 'puasaSunah',
    label: 'Puasa Sunah Senin dan Kamis',
    shortLabel: '5. Puasa Sunah',
    activityDesc: 'puasa sunah senin dan kamis',
  },
  {
    no: 6,
    key: 'belajarMandiri',
    label: 'Bangun Pagi, Tidur Cepat',
    shortLabel: '6. Bangun & Tidur',
    activityDesc: 'bangun pagi dan tidur cepat tepat waktu',
  },
  {
    no: 7,
    key: 'tugasAdab',
    label: 'Tugas Adab',
    shortLabel: '7. Tugas Adab',
    activityDesc: 'tugas adab',
  },
];

export const PRAKTIK_IBADAH_GROUPS: Array<{
  key: PraktikIbadahKey;
  label: string;
  reportLabel: string;
}> = [
  {
    key: 'shalat',
    label: 'Gerakan & Bacaan Shalat',
    reportLabel: 'Gerakan dan Bacaan Shalat',
  },
  {
    key: 'dzikirDoa',
    label: "Dzikir & Do'a Setelah Shalat",
    reportLabel: "Bacaan Dzikir dan Do'a Setelah Shalat",
  },
  {
    key: 'doaHarian',
    label: "Do'a-do'a Harian",
    reportLabel: "Do'a-do'a Harian",
  },
];

/**
 * Konversi Total pelaksanaan adab (per poin) menjadi Predikat Raport Adab:
 * - >= 20 : A
 * - 15 - 19 : B
 * - <= 14 : C
 */
export function getAdabGradeFromTotal(total: number): AdabGrade {
  if (!Number.isFinite(total)) return 'C';
  if (total >= 20) return 'A';
  if (total >= 15) return 'B';
  return 'C';
}

export function getAdabDescription(key: AdabPointKey, grade: AdabGrade): string {
  if (!grade) return '';
  const meta = ADAB_7_POINTS.find((p) => p.key === key);
  if (!meta) return '';
  const prefix =
    grade === 'A'
      ? 'Sangat tertib dan rajin melaksanakan'
      : grade === 'B'
      ? 'Tertib dan rajin melaksanakan'
      : 'Cukup tertib dan rajin melaksanakan';
  return `${prefix} ${meta.activityDesc}`;
}

/**
 * Ketentuan penilaian Praktik Ibadah:
 * 86 - 100 : A
 * 76 - 85  : B
 * 60 - 75  : C
 * 0  - 59  : D
 */
export function getPraktikIbadahGrade(score: number): 'A' | 'B' | 'C' | 'D' {
  if (!Number.isFinite(score)) return 'D';
  if (score >= 86) return 'A';
  if (score >= 76) return 'B';
  if (score >= 60) return 'C';
  return 'D';
}

export function parsePraktikAngkaInput(raw: string): {
  valid: boolean;
  angka: string;
  huruf: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { valid: true, angka: '', huruf: '' };
  }
  if (trimmed === '-') {
    return { valid: true, angka: '-', huruf: '-' };
  }
  const upper = trimmed.toUpperCase();
  if (['A', 'B', 'C', 'D'].includes(upper)) {
    const defaultScore =
      upper === 'A' ? '90' : upper === 'B' ? '80' : upper === 'C' ? '70' : '55';
    return { valid: true, angka: defaultScore, huruf: upper };
  }
  const normalized = trimmed.replace(',', '.').replace(/[^\d.-]/g, '');
  const parsed = Number(normalized);
  if (normalized === '' || Number.isNaN(parsed)) {
    return { valid: false, angka: trimmed, huruf: '' };
  }
  const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
  return {
    valid: true,
    angka: String(clamped),
    huruf: getPraktikIbadahGrade(clamped),
  };
}

export function parseAdabTotalInput(
  raw: string,
  key: AdabPointKey
): {
  valid: boolean;
  total?: number;
  nilai: AdabGrade;
  deskripsi: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === '-') {
    return { valid: true, total: 0, nilai: 'C', deskripsi: getAdabDescription(key, 'C') };
  }
  const upper = trimmed.toUpperCase();
  if (upper === 'A' || upper === 'B' || upper === 'C') {
    const total = upper === 'A' ? 20 : upper === 'B' ? 17 : 10;
    return {
      valid: true,
      total,
      nilai: upper as AdabGrade,
      deskripsi: getAdabDescription(key, upper as AdabGrade),
    };
  }
  const normalized = trimmed.replace(',', '.').replace(/[^\d.-]/g, '');
  const parsed = Number(normalized);
  if (normalized === '' || Number.isNaN(parsed)) {
    return { valid: false, nilai: '', deskripsi: '' };
  }
  const clamped = Math.max(0, Math.min(99, Math.round(parsed)));
  const grade = getAdabGradeFromTotal(clamped);
  return {
    valid: true,
    total: clamped,
    nilai: grade,
    deskripsi: getAdabDescription(key, grade),
  };
}

/**
 * Parses tab/semicolon/comma/newline separated (Excel / Google Sheets) text into a 2D array.
 */
export function parseSpreadsheetClipboard(text: string): string[][] {
  if (!text) return [];
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
    lines.pop();
  }
  while (lines.length > 0 && lines[0].trim() === '') {
    lines.shift();
  }
  if (lines.length === 0) return [];

  const hasTabs = lines.some((l) => l.includes('\t'));
  const hasSemicolons = lines.some((l) => l.includes(';'));

  return lines.map((line) => {
    if (hasTabs) {
      return line.split('\t').map((cell) => cell.trim());
    }
    if (hasSemicolons) {
      return line.split(';').map((cell) => cell.trim());
    }
    // Single-column paste with spaces vs comma-separated multi-columns
    if (line.includes(',') && !/^\d+,\d+$/.test(line.trim())) {
      return line.split(',').map((cell) => cell.trim());
    }
    return [line.trim()];
  });
}

/**
 * Reads clipboard grid from DataTransfer, preferring plain text TSV and falling back to HTML <table>.
 */
export function extractGridFromClipboardData(clipboardData: DataTransfer | null): string[][] {
  if (!clipboardData) return [];

  const plainText = clipboardData.getData('text/plain') || clipboardData.getData('text') || '';
  const plainGrid = parseSpreadsheetClipboard(plainText);

  // Also check text/html table if plain text looks flattened (single row/col when multiple cells copied)
  const html = clipboardData.getData('text/html') || '';
  if (
    html &&
    typeof DOMParser !== 'undefined' &&
    (plainGrid.length === 0 || (plainGrid.length === 1 && plainGrid[0].length <= 1 && html.includes('<tr')))
  ) {
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const trs = Array.from(doc.querySelectorAll('table tr'));
      if (trs.length > 0) {
        const htmlGrid = trs
          .map((tr) =>
            Array.from(tr.querySelectorAll('th, td')).map((cell) =>
              (cell.textContent || '').replace(/\s+/g, ' ').trim()
            )
          )
          .filter((r) => r.some((c) => c !== ''));
        if (htmlGrid.length > 1 || (htmlGrid[0] && htmlGrid[0].length > 1)) {
          return htmlGrid;
        }
      }
    } catch {
      // ignore HTML fallback failure
    }
  }

  return plainGrid;
}

function normalizeMatchText(v: string): string {
  return (v || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function isHeaderRow(row: string[]): boolean {
  const joined = row.join(' ').toLowerCase();
  const headerKeywords = [
    'nama siswa',
    'gerakan',
    'bacaan shalat',
    'dzikir',
    'doa harian',
    "do'a",
    'shalat wajib',
    'shalat dhuha',
    'tilawah',
    'puasa sunah',
    'bangun pagi',
    'tugas adab',
    'set nilai semua',
    'nisn',
    'induk',
    'urut',
  ];
  if (headerKeywords.some((kw) => joined.includes(kw))) return true;

  // Row with strictly header labels ("No", "Nama", "Angka", "Huruf", "Total", "Nilai") and zero numbers
  const hasAnyDigit = row.some((cell) => /\d/.test(cell));
  const labelWords = ['no', 'nama', 'nis', 'angka', 'huruf', 'total', 'nilai', 'raport'];
  const matchesLabel = row.some((cell) => labelWords.includes(cell.trim().toLowerCase()));
  return !hasAnyDigit && matchesLabel;
}

function isScoreLikeCell(cell: string): boolean {
  const t = (cell || '').trim().toUpperCase();
  if (!t) return false;
  if (t === '-' || ['A', 'B', 'C', 'D'].includes(t)) return true;
  return /^\d{1,3}([.,]\d+)?$/.test(t);
}

export interface SmartMatchedPasteRow {
  student: StudentProfile;
  scoreCells: string[];
  matchedBy: 'name' | 'nis' | 'order';
}

export interface SmartClassPasteResult {
  rows: SmartMatchedPasteRow[];
  skippedHeaderCount: number;
  unmatchedRowCount: number;
  detectedIdentityMode: boolean;
  strippedGradePairs: boolean;
}

/**
 * Intelligently parses pasted Excel/Sheets class data:
 * - Skips header rows automatically ("No", "Nama", "Angka", "Huruf", "Total", "Nilai", etc.)
 * - Detects if leading columns contain No/NIS/NISN/Nama; if found, matches each student by NIS/Nama!
 * - Otherwise maps rows in class order starting from `startRowIdx`.
 * - Strips alternating letter-grade columns (A/B/C/D) when paired with numeric totals/scores.
 */
export function buildSmartClassPastePlan(
  rawGrid: string[][],
  classStudents: StudentProfile[],
  startRowIdx = 0,
  options: { maxScoreCols: number }
): SmartClassPasteResult {
  if (!rawGrid || rawGrid.length === 0 || classStudents.length === 0) {
    return {
      rows: [],
      skippedHeaderCount: 0,
      unmatchedRowCount: 0,
      detectedIdentityMode: false,
      strippedGradePairs: false,
    };
  }

  let skippedHeaderCount = 0;
  const dataRows: string[][] = [];
  for (const row of rawGrid) {
    if (row.every((c) => !c.trim())) continue;
    if (dataRows.length === 0 && isHeaderRow(row)) {
      skippedHeaderCount++;
      continue;
    }
    // Even if a second subheader row exists (like Angka | Huruf)
    if (dataRows.length === 0 && isHeaderRow(row)) {
      skippedHeaderCount++;
      continue;
    }
    dataRows.push(row);
  }

  if (dataRows.length === 0) {
    return {
      rows: [],
      skippedHeaderCount,
      unmatchedRowCount: 0,
      detectedIdentityMode: false,
      strippedGradePairs: false,
    };
  }

  // Build quick lookup tables for class students
  const byNis = new Map<string, StudentProfile>();
  const byNormName = new Map<string, StudentProfile>();
  classStudents.forEach((s) => {
    if (s.nis) byNis.set(normalizeMatchText(s.nis), s);
    if (s.nisn) byNis.set(normalizeMatchText(s.nisn), s);
    byNormName.set(normalizeMatchText(s.name), s);
  });

  // Detect which columns in the first few data rows hold student NIS/Nama
  const sampleRows = dataRows.slice(0, Math.min(8, dataRows.length));
  const colCount = Math.max(...sampleRows.map((r) => r.length));

  let identityColIdx = -1;
  let identityType: 'nis' | 'name' | null = null;
  let lastIdentityColIdx = -1;

  for (let c = 0; c < Math.min(colCount, 5); c++) {
    let nisHits = 0;
    let nameHits = 0;
    let alphaNameLike = 0;
    for (const r of sampleRows) {
      const val = (r[c] || '').trim();
      if (!val) continue;
      const norm = normalizeMatchText(val);
      if (byNis.has(norm)) nisHits++;
      if (byNormName.has(norm)) {
        nameHits++;
      } else if (
        val.length >= 4 &&
        /[a-zA-Z]{3,}/.test(val) &&
        !['A', 'B', 'C', 'D'].includes(val.toUpperCase())
      ) {
        // Check partial name match
        const foundPartial = classStudents.some((s) => {
          const sn = normalizeMatchText(s.name);
          return sn.includes(norm) || norm.includes(sn);
        });
        if (foundPartial) nameHits++;
        alphaNameLike++;
      }
    }
    if (nameHits >= Math.max(1, Math.floor(sampleRows.length * 0.4))) {
      identityColIdx = c;
      identityType = 'name';
      lastIdentityColIdx = Math.max(lastIdentityColIdx, c);
    } else if (nisHits >= Math.max(1, Math.floor(sampleRows.length * 0.4))) {
      if (identityColIdx === -1) {
        identityColIdx = c;
        identityType = 'nis';
      }
      lastIdentityColIdx = Math.max(lastIdentityColIdx, c);
    } else if (alphaNameLike >= Math.max(2, Math.floor(sampleRows.length * 0.6))) {
      lastIdentityColIdx = Math.max(lastIdentityColIdx, c);
    }
  }

  // Also handle simple `No | Nilai...` where col 0 is 1, 2, 3... sequential row numbers!
  const looksLikeRowNumberCol0 =
    identityColIdx === -1 &&
    colCount > options.maxScoreCols &&
    sampleRows.length >= 2 &&
    sampleRows.every((r, idx) => Number((r[0] || '').trim()) === idx + 1);

  const scoreStartCol =
    lastIdentityColIdx >= 0
      ? lastIdentityColIdx + 1
      : looksLikeRowNumberCol0
      ? 1
      : 0;

  const detectedIdentityMode = identityColIdx >= 0;

  // Check if remaining score columns alternate [number, letter(A/B/C/D)]
  const sampleRemaining = sampleRows.map((r) => r.slice(scoreStartCol));
  const remainingWidth = Math.max(0, ...sampleRemaining.map((r) => r.length));
  const strippedGradePairs =
    remainingWidth >= 2 &&
    remainingWidth % 2 === 0 &&
    remainingWidth > options.maxScoreCols &&
    sampleRemaining.some((r) => {
      const c0 = (r[0] || '').trim();
      const c1 = (r[1] || '').trim().toUpperCase();
      return (
        (/^\d{1,3}([.,]\d+)?$/.test(c0) || c0 === '-') &&
        ['A', 'B', 'C', 'D', '-'].includes(c1)
      );
    });

  const rows: SmartMatchedPasteRow[] = [];
  let unmatchedRowCount = 0;

  dataRows.forEach((rawRow, idx) => {
    let targetStudent: StudentProfile | undefined;
    let matchedBy: 'name' | 'nis' | 'order' = 'order';

    if (detectedIdentityMode) {
      const idVal = (rawRow[identityColIdx] || '').trim();
      const norm = normalizeMatchText(idVal);
      if (identityType === 'nis') {
        targetStudent = byNis.get(norm);
        matchedBy = 'nis';
      } else {
        targetStudent =
          byNormName.get(norm) ||
          classStudents.find((s) => {
            const sn = normalizeMatchText(s.name);
            return norm.length >= 4 && (sn.includes(norm) || norm.includes(sn));
          });
        matchedBy = 'name';
      }
      if (!targetStudent) {
        // Fallback to sequential if identity cell was blank, otherwise count unmatched
        if (!idVal && classStudents[startRowIdx + idx]) {
          targetStudent = classStudents[startRowIdx + idx];
          matchedBy = 'order';
        } else {
          unmatchedRowCount++;
          return;
        }
      }
    } else {
      targetStudent = classStudents[startRowIdx + idx];
      matchedBy = 'order';
      if (!targetStudent) return;
    }

    let rawScores = rawRow.slice(scoreStartCol);
    if (strippedGradePairs) {
      rawScores = rawScores.filter((_, cIdx) => cIdx % 2 === 0);
    }

    // Keep only cells up to maxScoreCols that look like scores or empty placeholders
    const scoreCells = rawScores.slice(0, options.maxScoreCols).map((cell) => {
      const trimmed = cell.trim();
      return isScoreLikeCell(trimmed) ? trimmed : trimmed === '' ? '' : trimmed;
    });

    rows.push({
      student: targetStudent,
      scoreCells,
      matchedBy,
    });
  });

  return {
    rows,
    skippedHeaderCount,
    unmatchedRowCount,
    detectedIdentityMode,
    strippedGradePairs,
  };
}

export function buildMergedReportOverride(
  studentId: string,
  existingOverride: StudentReportOverride | undefined,
  autoRows: AdabReportRow[],
  patch: Partial<StudentReportOverride>
): StudentReportOverride {
  const baseRows: StudentReportOverride['rows'] = {};
  autoRows.forEach((r) => {
    baseRows[r.key] = {
      nilai: r.nilai,
      deskripsi: r.deskripsi,
      monthlyCount: r.monthlyCount,
    };
  });

  if (existingOverride?.rows) {
    Object.entries(existingOverride.rows).forEach(([k, v]) => {
      if (v) {
        baseRows[k] = { ...v };
      }
    });
  }

  return {
    studentId,
    useManualOverride:
      patch.useManualOverride !== undefined
        ? patch.useManualOverride
        : Boolean(existingOverride?.useManualOverride),
    rows: patch.rows ? { ...baseRows, ...patch.rows } : baseRows,
    useManualPraktikIbadah:
      patch.useManualPraktikIbadah !== undefined
        ? patch.useManualPraktikIbadah
        : existingOverride?.useManualPraktikIbadah,
    praktikIbadah:
      patch.praktikIbadah !== undefined
        ? patch.praktikIbadah
        : existingOverride?.praktikIbadah,
    updatedAt: new Date().toISOString(),
  };
}
