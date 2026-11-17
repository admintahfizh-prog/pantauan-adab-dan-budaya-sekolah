import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { normalizeClassName } from '../data/initialData';
import { CsvUserImportRow, UserRole } from '../types';

const SAMPLE_CSV_CONTENT = `nama,username,role,nis,nisn,kelas,term,nama_ortu,no_hp
Abigail Danendra,abigail,murid,4321-2223002,0104409981,7A Tahfizh,II (Dua),Bpk. Hendra Wijaya,0812-3456-7801
Fathan Al-Farizi,fathan,murid,4321-2223015,0104409994,7A Tahfizh,II (Dua),Bpk. Ahmad Fauzi,0812-3456-7802
Aisyah Humaira Putri,aisyah,murid,4321-2223028,0104410012,7A Tahfizh,II (Dua),Ibu Ratna Sari,0813-9876-5403
Zaidan Ramadhan,zaidan,murid,4321-2223041,0104410035,7B Bilingual,II (Dua),Bpk. Lukman Hakim,0815-2233-4404
Nabila Khairunnisa,nabila,murid,4321-2223053,0104410049,7C Bilingual Digital,II (Dua),Ibu Dewi Lestari,0817-8899-0005
Rayyan Azka Pratama,rayyan,murid,4321-2223064,0104410064,7D Bilingual Digital,II (Dua),Bpk. Surya Pratama,0812-3456-7807
Yasmin Azzahra,yasmin,murid,4321-2223075,0104410075,7E Digital,II (Dua),Ibu Nurul Hidayah,0812-3456-7808
Rasyid Abdurrahman,rasyid,murid,4321-2122019,0098812340,8A Tahfizh,II (Dua),Bpk. Ridwan Kamil,0811-2778-9906
Hafidz Maulana Ibrahim,hafidz,murid,4321-2021011,0087710112,9A Tahfizh,II (Dua),Bpk. H. Ibrahim Hasan,0811-2990-1113
Ust. Ahmad Fauzi S.Pd.I.,wali7a,guru,,,7A Tahfizh,II (Dua),,0812-2610-0701
Nurhadi S.Pd.,nurhadi,guru,,,7A Tahfizh,II (Dua),,0812-2610-0700
Wiswaskito Nugroho S.Pd.,wiswaskito,guru,,,7A Tahfizh,II (Dua),,0812-2610-0799
Muh. Saifuddin S.Si.,admin,admin,,,,II (Dua),,0811-2610-0001`;

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeRoleString(rawRole: string): UserRole {
  const r = (rawRole || 'murid').trim().toLowerCase();
  if (
    r.includes('admin') ||
    r.includes('kepsek') ||
    r.includes('kepala') ||
    r.includes('operator') ||
    r.includes('super')
  ) {
    return UserRole.ADMIN;
  }
  if (
    r.includes('guru') ||
    r.includes('teacher') ||
    r.includes('ust') ||
    r.includes('musyrif') ||
    r.includes('pembimbing') ||
    r.includes('penguji') ||
    r.includes('koordinator') ||
    r.includes('wali_kelas') ||
    r.includes('walikelas')
  ) {
    return UserRole.GURU;
  }
  return UserRole.MURID;
}

export function parseTahfizhJsonUsers(rawJson: string): CsvUserImportRow[] {
  try {
    const parsed = JSON.parse(rawJson);
    const rows: CsvUserImportRow[] = [];

    const mapRecordToRow = (item: Record<string, unknown>, defaultRole?: UserRole) => {
      const name = String(
        item.nama ||
          item.name ||
          item.namaLengkap ||
          item.nama_lengkap ||
          item.fullName ||
          item.studentName ||
          item.teacherName ||
          ''
      ).trim();
      if (!name) return;

      const rawRole = String(
        item.role || item.peran || item.level || item.tipe || defaultRole || 'murid'
      );
      const role = defaultRole || normalizeRoleString(rawRole);

      const nis = String(item.nis || item.noInduk || item.no_induk || '').trim() || undefined;
      const nisn = String(item.nisn || '').trim() || undefined;
      const kelas =
        String(
          item.kelas ||
            item.kelasDiampu ||
            item.rombel ||
            item.class ||
            item.className ||
            '7A'
        ).trim() || '7A';

      const username =
        String(
          item.username ||
            item.user ||
            item.nis ||
            item.nisn ||
            name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)
        ).trim();

      const parentName =
        String(
          item.nama_ortu ||
            item.parentName ||
            item.namaOrtu ||
            item.ortu ||
            item.wali ||
            ''
        ).trim() || undefined;

      const parentPhone =
        String(
          item.no_hp ||
            item.parentPhone ||
            item.phone ||
            item.noHp ||
            item.wa ||
            item.telepon ||
            ''
        ).trim() || undefined;

      rows.push({
        name,
        username,
        role,
        nis,
        nisn,
        kelas,
        term: String(item.term || item.semester || 'II (Dua)').trim(),
        parentName,
        parentPhone,
      });
    };

    if (Array.isArray(parsed)) {
      parsed.forEach((item) => {
        if (item && typeof item === 'object') {
          mapRecordToRow(item as Record<string, unknown>);
        }
      });
      return rows;
    }

    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const directUserArrays = [
        obj.users,
        obj.accounts,
        obj.dataUser,
        obj.daftarUser,
        obj.userList,
      ];
      directUserArrays.forEach((arr) => {
        if (Array.isArray(arr)) {
          arr.forEach((item) => {
            if (item && typeof item === 'object') {
              mapRecordToRow(item as Record<string, unknown>);
            }
          });
        }
      });

      const studentArrays = [
        obj.students,
        obj.siswa,
        obj.santri,
        obj.murid,
        obj.dataSiswa,
        obj.dataSantri,
      ];
      studentArrays.forEach((arr) => {
        if (Array.isArray(arr)) {
          arr.forEach((item) => {
            if (item && typeof item === 'object') {
              mapRecordToRow(item as Record<string, unknown>, UserRole.MURID);
            }
          });
        }
      });

      const teacherArrays = [
        obj.teachers,
        obj.guru,
        obj.ustadz,
        obj.musyrif,
        obj.pembimbing,
        obj.waliKelas,
        obj.homeroomTeachers,
      ];
      teacherArrays.forEach((arr) => {
        if (Array.isArray(arr)) {
          arr.forEach((item) => {
            if (item && typeof item === 'object') {
              mapRecordToRow(item as Record<string, unknown>, UserRole.GURU);
            }
          });
        }
      });

      const uniqueMap = new Map<string, CsvUserImportRow>();
      rows.forEach((r) => {
        const key = `${r.role}_${r.username.toLowerCase()}`;
        const existing = uniqueMap.get(key);
        if (!existing) {
          uniqueMap.set(key, r);
        } else {
          uniqueMap.set(key, {
            ...existing,
            ...r,
            nis: r.nis || existing.nis,
            nisn: r.nisn || existing.nisn,
            parentName: r.parentName || existing.parentName,
            parentPhone: r.parentPhone || existing.parentPhone,
          });
        }
      });
      return Array.from(uniqueMap.values());
    }

    return [];
  } catch {
    return [];
  }
}

export function parseCsvUsersText(rawText: string): CsvUserImportRow[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const jsonRows = parseTahfizhJsonUsers(trimmed);
    if (jsonRows.length > 0) return jsonRows;
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const delimiter =
    firstLine.split('\t').length > 2
      ? '\t'
      : firstLine.split(';').length > firstLine.split(',').length
        ? ';'
        : ',';

  const headerCols = splitCsvLine(firstLine, delimiter).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9_]/g, '')
  );

  const hasHeader = headerCols.some((h) =>
    [
      'nama',
      'name',
      'username',
      'user',
      'role',
      'peran',
      'nis',
      'nisn',
      'kelas',
      'term',
      'nama_ortu',
      'no_hp',
    ].includes(h)
  );

  const dataLines = hasHeader ? lines.slice(1) : lines;

  const findColIndex = (candidates: string[], fallbackIndex: number): number => {
    if (!hasHeader) return fallbackIndex;
    const idx = headerCols.findIndex((h) => candidates.includes(h));
    return idx;
  };

  // Standard 9 Columns: nama, username, role, nis, nisn, kelas, term, nama_ortu, no_hp
  const nameIdx = findColIndex(
    ['nama', 'name', 'namalengkap', 'nama_lengkap', 'namasiswa', 'namasantri'],
    0
  );
  const usernameIdx = findColIndex(['username', 'user', 'id_user', 'akun'], 1);
  const roleIdx = findColIndex(['role', 'peran', 'level', 'tipe', 'status'], 2);
  const nisIdx = findColIndex(['nis', 'noinduk', 'no_induk'], 3);
  const nisnIdx = findColIndex(['nisn'], 4);
  const kelasIdx = findColIndex(['kelas', 'class', 'rombel'], 5);
  const termIdx = findColIndex(['term', 'semester'], 6);
  const parentIdx = findColIndex(
    ['nama_ortu', 'namaortu', 'ortu', 'parentname', 'parent', 'wali'],
    7
  );
  const phoneIdx = findColIndex(
    ['no_hp', 'nohp', 'telepon', 'parentphone', 'hp', 'wa'],
    8
  );

  const parsedRows: CsvUserImportRow[] = [];

  dataLines.forEach((line) => {
    const cols = splitCsvLine(line, delimiter);
    const name = (nameIdx >= 0 ? cols[nameIdx] : cols[0])?.trim() || '';
    if (!name) return;

    const rawRole = ((roleIdx >= 0 ? cols[roleIdx] : cols[2]) || 'murid').trim();
    const role = normalizeRoleString(rawRole);

    const rawUsername =
      (usernameIdx >= 0 ? cols[usernameIdx] : '')?.trim() ||
      name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);

    parsedRows.push({
      name,
      username: rawUsername,
      role,
      nis: (nisIdx >= 0 ? cols[nisIdx] : '')?.trim() || undefined,
      nisn: (nisnIdx >= 0 ? cols[nisnIdx] : '')?.trim() || undefined,
      kelas: normalizeClassName((kelasIdx >= 0 ? cols[kelasIdx] : '')?.trim() || '7A Tahfizh'),
      term: (termIdx >= 0 ? cols[termIdx] : '')?.trim() || 'II (Dua)',
      parentName: (parentIdx >= 0 ? cols[parentIdx] : '')?.trim() || undefined,
      parentPhone: (phoneIdx >= 0 ? cols[phoneIdx] : '')?.trim() || undefined,
    });
  });

  return parsedRows;
}

interface CsvUserUploadPanelProps {
  onImportSuccess?: (summary: string) => void;
}

export const CsvUserUploadPanel: React.FC<CsvUserUploadPanelProps> = ({
  onImportSuccess,
}) => {
  const {
    accounts,
    students,
    importUsersFromCsv,
    syncUsersWithMasterData,
  } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [csvText, setCsvText] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<CsvUserImportRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleParseText = (text: string, sourceLabel?: string) => {
    setCsvText(text);
    if (sourceLabel) setFileName(sourceLabel);
    const rows = parseCsvUsersText(text);
    setPreviewRows(rows);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = typeof ev.target?.result === 'string' ? ev.target.result : '';
      handleParseText(content, file.name);
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template_user_adab_budaya_alazhar21.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentUsersCsv = () => {
    const header = 'nama,username,role,nis,nisn,kelas,term,nama_ortu,no_hp';
    const lines = accounts.map((acc) => {
      const linkedStd = students.find((s) => s.id === acc.studentId);
      const cleanName = linkedStd
        ? linkedStd.name
        : acc.name.replace(/\s*\(Murid\s*\/\s*Wali\)/i, '').trim();
      return [
        `"${cleanName.replace(/"/g, '""')}"`,
        acc.username,
        acc.role,
        linkedStd?.nis || '',
        linkedStd?.nisn || '',
        acc.kelasDiampu || linkedStd?.kelas || '',
        linkedStd?.term || 'II (Dua)',
        `"${(linkedStd?.parentName || '').replace(/"/g, '""')}"`,
        acc.phone || linkedStd?.parentPhone || '',
      ].join(',');
    });
    const csvContent = [header, ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daftar_user_adab_budaya_alazhar21_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage(
      `Berhasil mengekspor ${accounts.length} akun user ke format CSV ringkas (nama, username, role, nis, nisn, kelas, term, nama_ortu, no_hp).`
    );
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleExportCurrentUsersJson = () => {
    const cleanUsers = accounts.map((acc) => {
      const linkedStd = students.find((s) => s.id === acc.studentId);
      const cleanName = linkedStd
        ? linkedStd.name
        : acc.name.replace(/\s*\(Murid\s*\/\s*Wali\)/i, '').trim();
      return {
        nama: cleanName,
        username: acc.username,
        role: acc.role,
        nis: linkedStd?.nis || '',
        nisn: linkedStd?.nisn || '',
        kelas: acc.kelasDiampu || linkedStd?.kelas || '',
        term: linkedStd?.term || 'II (Dua)',
        nama_ortu: linkedStd?.parentName || '',
        no_hp: acc.phone || linkedStd?.parentPhone || '',
      };
    });
    const jsonStr = JSON.stringify(cleanUsers, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daftar_user_adab_budaya_alazhar21_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage(
      `Berhasil mengekspor ${cleanUsers.length} data user (hanya kolom yang dibutuhkan) ke file JSON.`
    );
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleAutoSyncMasterUsers = () => {
    const { totalAccounts, newlySynced } = syncUsersWithMasterData();
    const msg =
      newlySynced > 0
        ? `Berhasil menyamakan daftar user! ${newlySynced} akun disinkronkan (Total ${totalAccounts} akun aktif).`
        : `Seluruh daftar user (${totalAccounts} akun) sudah sinkron dengan Daftar Siswa & Wali Kelas.`;
    setStatusMessage(msg);
    if (onImportSuccess) onImportSuccess(msg);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleCommitImport = () => {
    if (previewRows.length === 0) return;
    const { addedAccounts, updatedAccounts, addedStudents } = importUsersFromCsv(
      previewRows,
      importMode
    );
    const msg =
      importMode === 'replace'
        ? `Daftar User berhasil disamakan persis! (${addedAccounts} akun aktif, ${addedStudents} profil murid).`
        : `Sinkronisasi berhasil: ${addedAccounts} akun baru ditambahkan, ${updatedAccounts} akun diperbarui, dan ${addedStudents} profil murid baru ditambahkan.`;
    setStatusMessage(msg);
    setPreviewRows([]);
    setCsvText('');
    setFileName(null);
    if (onImportSuccess) {
      onImportSuccess(msg);
    }
    setTimeout(() => setStatusMessage(null), 4500);
  };

  return (
    <div className="rounded-xl border-2 border-emerald-500/30 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 mb-1">
            <Sparkles className="w-3 h-3" />
            <span>Data User Ringkas · Khusus Adab, Ibadah & Budaya Sekolah</span>
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Impor & Samakan Daftar User (Hanya Kolom yang Dibutuhkan)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Format kolom standar: <code className="font-mono font-bold text-emerald-700 dark:text-emerald-400">nama, username, role, nis, nisn, kelas, term, nama_ortu, no_hp</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoSyncMasterUsers}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer shadow-2xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sinkronkan Akun Siswa & Wali Kelas</span>
          </button>

          <button
            type="button"
            onClick={handleExportCurrentUsersCsv}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            title="Ekspor daftar user (9 kolom standar)"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span>Ekspor CSV ({accounts.length})</span>
          </button>

          <button
            type="button"
            onClick={handleExportCurrentUsersJson}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            title="Ekspor daftar user ke file JSON"
          >
            <FileJson className="w-3.5 h-3.5 text-amber-600" />
            <span>Ekspor JSON</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Template CSV</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleParseText(SAMPLE_CSV_CONTENT, 'contoh_user_adab_budaya.csv')
            }
            className="flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Muat Contoh Data</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Mode Selection */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 border border-slate-200 dark:border-slate-800 text-xs">
        <div className="font-semibold text-slate-700 dark:text-slate-300">
          Mode Penyesuaian Daftar User:
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportMode('merge')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
              importMode === 'merge'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
            }`}
          >
            1. Gabungkan & Perbarui (Tambah Baru + Update Data)
          </button>
          <button
            type="button"
            onClick={() => setImportMode('replace')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
              importMode === 'replace'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
            }`}
          >
            2. Samakan Persis 100% (Ganti Seluruh Daftar User)
          </button>
        </div>
      </div>

      {/* Upload Dropzone & Raw CSV / JSON Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          onClick={() => fileInputRef.current?.click()}
          className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 bg-slate-50/60 dark:bg-slate-800/30 p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors min-h-[145px]"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json,.txt,.tsv,text/csv,application/json,text/plain"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Upload className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mb-2" />
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            {fileName
              ? `Berkas Terpilih: ${fileName}`
              : 'Klik untuk Pilih File CSV atau JSON Daftar User'}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
            Hanya membutuhkan data pokok: <strong>nama, username, role, nis, nisn, kelas, term, nama_ortu, no_hp</strong>.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Atau Copy–Paste Tabel Excel / CSV / JSON Daftar User di Sini:
          </label>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => handleParseText(e.target.value, 'Input Copy-Paste')}
            placeholder="nama,username,role,nis,nisn,kelas,term,nama_ortu,no_hp&#10;Abigail Danendra,abigail,murid,4321-2223002,0104409981,7A,II (Dua),Bpk. Hendra Wijaya,0812-3456-7801"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Preview Parsed CSV/JSON Rows */}
      {previewRows.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Pratinjau Data User Siap Disinkronkan ({previewRows.length} Baris)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewRows([]);
                  setCsvText('');
                  setFileName(null);
                }}
                className="flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan</span>
              </button>
              <button
                type="button"
                onClick={handleCommitImport}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>
                  {importMode === 'replace'
                    ? `Samakan Persis (${previewRows.length} User)`
                    : `Sinkronkan & Impor (${previewRows.length} User)`}
                </span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-72">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 z-10">
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  <th className="py-2 px-3">nama</th>
                  <th className="py-2 px-3">username</th>
                  <th className="py-2 px-3">role</th>
                  <th className="py-2 px-3">nis</th>
                  <th className="py-2 px-3">nisn</th>
                  <th className="py-2 px-3">kelas</th>
                  <th className="py-2 px-3">term</th>
                  <th className="py-2 px-3">nama_ortu</th>
                  <th className="py-2 px-3">no_hp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {previewRows.map((r, i) => (
                  <tr key={`${r.username}-${i}`}>
                    <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                      {r.name}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400">
                      {r.username}
                    </td>
                    <td className="py-2 px-3 font-mono uppercase font-semibold text-emerald-700 dark:text-emerald-400">
                      {r.role}
                    </td>
                    <td className="py-2 px-3 font-mono">{r.nis || '-'}</td>
                    <td className="py-2 px-3 font-mono">{r.nisn || '-'}</td>
                    <td className="py-2 px-3 font-mono font-bold">{r.kelas || '-'}</td>
                    <td className="py-2 px-3">{r.term || 'II (Dua)'}</td>
                    <td className="py-2 px-3">{r.parentName || '-'}</td>
                    <td className="py-2 px-3 font-mono">{r.parentPhone || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

interface CsvUserUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CsvUserUploadModal: React.FC<CsvUserUploadModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 bg-slate-50 dark:bg-slate-900/50">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Impor & Sinkronisasi Daftar User Adab & Budaya Sekolah
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kolom: nama, username, role, nis, nisn, kelas, term, nama_ortu, no_hp
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          <CsvUserUploadPanel />
        </div>
      </div>
    </div>
  );
};
