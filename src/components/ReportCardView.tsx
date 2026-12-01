import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileDown,
  FileSpreadsheet,
  Filter,
  ImagePlus,
  MessageCircle,
  Phone,
  Printer,
  Send,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { normalizeSemesterLabel, useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName } from '../data/initialData';
import {
  AdabGrade,
  AdabReportRow,
  PraktikIbadahReportItem,
  UserRole,
} from '../types';
import { LegerAdabView } from './LegerAdabView';
import { LegerPraktikIbadahView } from './LegerPraktikIbadahView';
import {
  getAdabDescription,
  getPraktikIbadahGrade,
  parsePraktikAngkaInput,
} from '../utils/legerHelpers';
import {
  exportReportElementToPdf,
  printReportElementOnly,
} from '../utils/printAndPdf';
import { F4PrintPreviewModal } from './F4PrintPreviewModal';
import { compressImageForUpload, AssetType } from '../utils/imageCompressor';
import { EmptyStudentState } from './EmptyStudentState';

type UploadableReportAssetField =
  | 'logoAlAzharUrl'
  | 'logoYayasanUrl'
  | 'bismillahImageUrl'
  | 'reportBorderImageUrl'
  | 'principalSignatureUrl'
  | 'coordinatorSignatureUrl';

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatIsoToIndonesianPlaceDate(isoDate: string, currentPlaceDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return currentPlaceDate;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const monthName = INDONESIAN_MONTHS[monthIdx] || 'Desember';
  const placePrefix = currentPlaceDate.includes(',')
    ? currentPlaceDate.split(',')[0].trim()
    : 'Sukoharjo';
  return `${placePrefix}, ${day} ${monthName} ${year}`;
}

function scoreToLetterGrade(score: number): string {
  return getPraktikIbadahGrade(score);
}

export function normalizeIndonesianWaNumber(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

function readFileAsDataUrl(
  file: File,
  maxWidth = 1200,
  onDone: (dataUrl: string) => void
) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    const rawResult = ev.target?.result as string;
    if (!rawResult) return;
    if (file.type === 'image/svg+xml') {
      onDone(rawResult);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, maxWidth / Math.max(img.width, 1));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onDone(canvas.toDataURL('image/png', 0.92));
      } else {
        onDone(rawResult);
      }
    };
    img.onerror = () => onDone(rawResult);
    img.src = rawResult;
  };
  reader.readAsDataURL(file);
}

export const ReportCardView: React.FC = () => {
  const {
    currentUser,
    students,
    selectedStudentId,
    setSelectedStudentId,
    selectedDate,
    getStudentDateLog,
    updateStudent,
    getHomeroomTeacherByClass,
    getStudentExam,
    schoolSettings,
    updateSchoolSettings,
    reportOverrides,
    updateReportOverride,
    computeStudentReportRows,
  } = useApp();

  const isStudentRole = currentUser?.role === UserRole.MURID;

  const [selectedSemester, setSelectedSemester] = useState<'1 (Satu)' | '2 (Dua)'>(() =>
    normalizeSemesterLabel(schoolSettings.semester)
  );

  useEffect(() => {
    setSelectedSemester(normalizeSemesterLabel(schoolSettings.semester));
  }, [schoolSettings.semester]);

  const handleSelectSemester = (sem: '1 (Satu)' | '2 (Dua)') => {
    setSelectedSemester(sem);
    updateSchoolSettings({
      ...schoolSettings,
      semester: sem,
    });
    triggerMessage(`Semester Raport Adab diatur ke Semester ${sem}.`);
  };

  const activeStudent =
    students.find((s) => s.id === selectedStudentId) || students[0];
  const [jenjangFilter, setJenjangFilter] = useState<'ALL' | '7' | '8' | '9'>('ALL');
  const [classFilter, setClassFilter] = useState<string>(
    normalizeClassName(activeStudent?.kelas || '7A Tahfizh')
  );
  const [showEditorPanel, setShowEditorPanel] = useState(false);
  const [showBrandingPanel, setShowBrandingPanel] = useState(false);
  const [showWaPanel, setShowWaPanel] = useState(true);
  const [waReportType, setWaReportType] = useState<'RAPORT_SEMESTER' | 'HARIAN'>('RAPORT_SEMESTER');
  const [customWaNote, setCustomWaNote] = useState<string>(
    'Alhamdulillah Ananda menunjukkan perkembangan adab dan ibadah yang baik. Mohon dukungan Bapak/Ibu di rumah untuk terus memotivasi keistiqamahan ibadah harian Ananda.'
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [isF4PrintPreviewOpen, setIsF4PrintPreviewOpen] = useState(false);
  const [reportSubView, setReportSubView] = useState<
    'RAPORT' | 'LEGER_ADAB' | 'LEGER_PRAKTIK'
  >('RAPORT');

  if (!activeStudent) {
    return (
      <EmptyStudentState title="Raport Adab Belum Tersedia — Data Siswa Masih Kosong" />
    );
  }

  const activeHomeroom = getHomeroomTeacherByClass(activeStudent.kelas);
  const rows = computeStudentReportRows(activeStudent.id);
  const currentOverride = reportOverrides[activeStudent.id];
  const isManualMode = Boolean(currentOverride?.useManualOverride);

  // Compute Section III. Ibadah (Praktik Ibadah) from StudentExamRecord or Manual Override
  const examRecord = getStudentExam(activeStudent.id);
  const sholatIndicators = examRecord.indicators.filter(
    (i) => i.category === 'Gerakan Sholat' || i.category === 'Bacaan Sholat'
  );
  const dzikirIndicators = examRecord.indicators.filter(
    (i) => i.category === "Dzikir Ba'da Sholat"
  );
  const doaIndicators = examRecord.indicators.filter(
    (i) => i.category === 'Doa Setelah Sholat'
  );

  const autoSholatAvg = Math.round(
    sholatIndicators.reduce((acc, i) => acc + i.score, 0) /
      (sholatIndicators.length || 1)
  );
  const autoDzikirAvg = Math.round(
    dzikirIndicators.reduce((acc, i) => acc + i.score, 0) /
      (dzikirIndicators.length || 1)
  );
  const autoDoaAvg = Math.round(
    doaIndicators.reduce((acc, i) => acc + i.score, 0) /
      (doaIndicators.length || 1)
  );

  const isManualPraktik = Boolean(currentOverride?.useManualPraktikIbadah);
  const praktikOverrideMap = currentOverride?.praktikIbadah;

  const praktikIbadahRows: PraktikIbadahReportItem[] = [
    {
      key: 'shalat',
      label: 'Gerakan dan Bacaan Shalat',
      angka: isManualPraktik
        ? (praktikOverrideMap?.shalat?.angka ?? '-')
        : String(autoSholatAvg),
      huruf: isManualPraktik
        ? (praktikOverrideMap?.shalat?.huruf ?? '-')
        : scoreToLetterGrade(autoSholatAvg),
    },
    {
      key: 'dzikirDoa',
      label: "Bacaan Dzikir dan Do'a Setelah Shalat",
      angka: isManualPraktik
        ? (praktikOverrideMap?.dzikirDoa?.angka ?? '-')
        : String(autoDzikirAvg),
      huruf: isManualPraktik
        ? (praktikOverrideMap?.dzikirDoa?.huruf ?? '-')
        : scoreToLetterGrade(autoDzikirAvg),
    },
    {
      key: 'doaHarian',
      label: "Do'a-do'a Harian",
      angka: isManualPraktik
        ? (praktikOverrideMap?.doaHarian?.angka ?? '-')
        : String(autoDoaAvg),
      huruf: isManualPraktik
        ? (praktikOverrideMap?.doaHarian?.huruf ?? '-')
        : scoreToLetterGrade(autoDoaAvg),
    },
  ];

  const handleUpdatePraktikIbadah = (
    key: 'shalat' | 'dzikirDoa' | 'doaHarian',
    field: 'angka' | 'huruf',
    value: string
  ) => {
    const existingRowsMap: Record<
      string,
      { nilai: AdabGrade; deskripsi: string; monthlyCount?: number }
    > = {};
    rows.forEach((r) => {
      existingRowsMap[r.key] = {
        nilai: r.nilai,
        deskripsi: r.deskripsi,
        monthlyCount: r.monthlyCount,
      };
    });

    const basePraktik: Record<
      'shalat' | 'dzikirDoa' | 'doaHarian',
      { angka: string; huruf: string }
    > = {
      shalat: {
        angka: praktikIbadahRows[0].angka,
        huruf: praktikIbadahRows[0].huruf,
      },
      dzikirDoa: {
        angka: praktikIbadahRows[1].angka,
        huruf: praktikIbadahRows[1].huruf,
      },
      doaHarian: {
        angka: praktikIbadahRows[2].angka,
        huruf: praktikIbadahRows[2].huruf,
      },
    };

    if (field === 'angka') {
      const parsed = parsePraktikAngkaInput(value);
      basePraktik[key] = parsed.valid
        ? { angka: parsed.angka, huruf: parsed.huruf }
        : { ...basePraktik[key], angka: value };
    } else {
      basePraktik[key] = {
        ...basePraktik[key],
        huruf: value.toUpperCase(),
      };
    }

    updateReportOverride({
      studentId: activeStudent.id,
      useManualOverride: isManualMode,
      rows: currentOverride?.rows || existingRowsMap,
      useManualPraktikIbadah: true,
      praktikIbadah: basePraktik,
    });
  };

  const handleSetPraktikMode = (mode: 'auto' | 'dash') => {
    const existingRowsMap: Record<
      string,
      { nilai: AdabGrade; deskripsi: string; monthlyCount?: number }
    > = {};
    rows.forEach((r) => {
      existingRowsMap[r.key] = {
        nilai: r.nilai,
        deskripsi: r.deskripsi,
        monthlyCount: r.monthlyCount,
      };
    });

    if (mode === 'auto') {
      updateReportOverride({
        studentId: activeStudent.id,
        useManualOverride: isManualMode,
        rows: currentOverride?.rows || existingRowsMap,
        useManualPraktikIbadah: false,
      });
      triggerMessage(
        'Nilai Praktik Ibadah diambil otomatis dari hasil Ujian Praktik Sholat & Dzikir.'
      );
    } else {
      updateReportOverride({
        studentId: activeStudent.id,
        useManualOverride: isManualMode,
        rows: currentOverride?.rows || existingRowsMap,
        useManualPraktikIbadah: true,
        praktikIbadah: {
          shalat: { angka: '-', huruf: '-' },
          dzikirDoa: { angka: '-', huruf: '-' },
          doaHarian: { angka: '-', huruf: '-' },
        },
      });
      triggerMessage('Nilai Praktik Ibadah diatur ke tanda strip (-).');
    }
  };

  // Filter classes & students for Guru / Admin
  const visibleClasses = ALL_CLASSES.filter((k) =>
    jenjangFilter === 'ALL' ? true : k.startsWith(jenjangFilter)
  );

  const filteredStudents = isStudentRole
    ? [activeStudent]
    : students.filter((s) => {
        const matchJenjang =
          jenjangFilter === 'ALL' ? true : s.kelas.startsWith(jenjangFilter);
        const matchClass = classFilter === 'ALL' ? true : s.kelas === classFilter;
        return matchJenjang && matchClass;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));

  const handleSelectClassFilter = (kelas: string) => {
    setClassFilter(kelas);
    if (kelas !== 'ALL') {
      const firstInClass = students.find((s) => s.kelas === kelas);
      if (firstInClass) {
        setSelectedStudentId(firstInClass.id);
      }
    }
  };

  const handleSelectJenjangFilter = (jenjang: 'ALL' | '7' | '8' | '9') => {
    setJenjangFilter(jenjang);
    const targetClass = jenjang === 'ALL' ? activeStudent.kelas || '7A' : `${jenjang}A`;
    setClassFilter(targetClass);
    const firstInClass = students.find((s) => s.kelas === targetClass);
    if (firstInClass) {
      setSelectedStudentId(firstInClass.id);
    }
  };

  const triggerMessage = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2800);
  };

  const handleToggleCalculationMode = (useManual: boolean) => {
    const existingRowsMap: Record<
      string,
      { nilai: AdabGrade; deskripsi: string; monthlyCount?: number }
    > = {};
    rows.forEach((r) => {
      existingRowsMap[r.key] = {
        nilai: r.nilai,
        deskripsi: r.deskripsi,
        monthlyCount: r.monthlyCount,
      };
    });

    updateReportOverride({
      studentId: activeStudent.id,
      useManualOverride: useManual,
      rows: currentOverride?.rows || existingRowsMap,
      useManualPraktikIbadah: currentOverride?.useManualPraktikIbadah,
      praktikIbadah: currentOverride?.praktikIbadah,
    });

    triggerMessage(
      useManual
        ? 'Mode Kustomisasi Manual diaktifkan. Anda dapat menyesuaikan Nilai & Deskripsi.'
        : 'Mode Hitung Otomatis diaktifkan berdasarkan rekapitulasi checklist 30 hari.'
    );
  };

  const handleUpdateRow = (
    rowKey: AdabReportRow['key'],
    nilai: AdabGrade,
    deskripsi: string
  ) => {
    const baseMap: Record<
      string,
      { nilai: AdabGrade; deskripsi: string; monthlyCount?: number }
    > = {};
    rows.forEach((r) => {
      baseMap[r.key] = {
        nilai: r.nilai,
        deskripsi: r.deskripsi,
        monthlyCount: r.monthlyCount,
      };
    });

    baseMap[rowKey] = {
      ...baseMap[rowKey],
      nilai,
      deskripsi,
    };

    updateReportOverride({
      studentId: activeStudent.id,
      useManualOverride: true,
      rows: baseMap,
      useManualPraktikIbadah: currentOverride?.useManualPraktikIbadah,
      praktikIbadah: currentOverride?.praktikIbadah,
    });
  };

  const handleUploadAsset = async (
    field: UploadableReportAssetField,
    label: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let assetType: AssetType = 'general';
    if (field === 'reportBorderImageUrl') assetType = 'border';
    else if (field === 'bismillahImageUrl') assetType = 'bismillah';
    else if (field === 'logoAlAzharUrl' || field === 'logoYayasanUrl') assetType = 'logo';
    else if (field === 'principalSignatureUrl' || field === 'coordinatorSignatureUrl') assetType = 'signature';

    triggerMessage(`Mengompres dan menyinkronkan file gambar ${label}...`);
    try {
      const dataUrl = await compressImageForUpload(file, assetType);
      updateSchoolSettings({
        ...schoolSettings,
        [field]: dataUrl,
        ...(field === 'reportBorderImageUrl' ? { reportBorderStyle: 'custom-image' as const } : {}),
      });
      triggerMessage(`✓ File gambar ${label} berhasil dioptimasi dan disimpan ke Cloud Firebase!`);
    } catch (err: any) {
      console.error(`Gagal mengunggah ${label}:`, err);
      triggerMessage(`Gagal mengunggah ${label}: ${err?.message || 'Format tidak didukung'}`);
    }
  };

  const handleClearAsset = (
    field: UploadableReportAssetField,
    label: string
  ) => {
    updateSchoolSettings({
      ...schoolSettings,
      [field]: undefined,
    });
    triggerMessage(`File gambar ${label} telah dihapus.`);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const waliKelasSenderName =
    activeHomeroom?.name ||
    (currentUser?.role === UserRole.GURU ? currentUser.name : '') ||
    schoolSettings.coordinatorName;

  const todayStudentLog = getStudentDateLog(activeStudent.id, selectedDate);

  const buildWhatsAppReportText = (): string => {
    if (waReportType === 'HARIAN') {
      const sholatEntries = [
        {
          label: 'Subuh',
          done: todayStudentLog.sholatWajib.subuh.done,
          extra: todayStudentLog.sholatWajib.subuh.done
            ? ` (${todayStudentLog.sholatWajib.subuh.time} WIB · ${todayStudentLog.sholatWajib.subuh.mode})`
            : '',
        },
        {
          label: 'Dzuhur',
          done: todayStudentLog.sholatWajib.dzuhur.done,
          extra: todayStudentLog.sholatWajib.dzuhur.done
            ? ` (${todayStudentLog.sholatWajib.dzuhur.mode})`
            : '',
        },
        {
          label: 'Ashar',
          done: todayStudentLog.sholatWajib.ashar.done,
          extra: todayStudentLog.sholatWajib.ashar.done
            ? ` (${todayStudentLog.sholatWajib.ashar.mode})`
            : '',
        },
        {
          label: 'Maghrib',
          done: todayStudentLog.sholatWajib.maghrib.done,
          extra: todayStudentLog.sholatWajib.maghrib.done
            ? ` (${todayStudentLog.sholatWajib.maghrib.mode})`
            : '',
        },
        {
          label: 'Isya',
          done: todayStudentLog.sholatWajib.isya.done,
          extra: todayStudentLog.sholatWajib.isya.done
            ? ` (${todayStudentLog.sholatWajib.isya.mode})`
            : '',
        },
      ];

      const sholatSummary = sholatEntries
        .map((s) => `  - Sholat ${s.label}: ${s.done ? '✅ Sudah' : '❌ Belum'}${s.extra}`)
        .join('\n');

      return [
        `Assalamu'alaikum Wr. Wb.`,
        `Yth. Bapak/Ibu *${activeStudent.parentName || 'Orang Tua / Wali Murid'}*`,
        `Orang Tua/Wali dari Ananda *${activeStudent.name}* (Kelas *${activeStudent.kelas}*)`,
        ``,
        `Berikut kami sampaikan *LAPORAN HARIAN ADAB DAN IBADAH* dari *${schoolSettings.schoolName}* pada tanggal *${selectedDate}*:`,
        ``,
        `*1. Sholat Fardhu 5 Waktu:*`,
        sholatSummary,
        `*2. Sholat Dhuha:* ${
          todayStudentLog.dhuha.done
            ? `✅ Terlaksana (${todayStudentLog.dhuha.rakaat} Rakaat · ${todayStudentLog.dhuha.time})`
            : '❌ Belum melaksanakan'
        }`,
        `*3. Tilawah Al-Qur'an:* ${
          todayStudentLog.tilawah.done
            ? `✅ ${todayStudentLog.tilawah.surah} (${todayStudentLog.tilawah.ayatTerakhir} · ${todayStudentLog.tilawah.jmlHalaman} hlm)`
            : '❌ Belum tilawah'
        }`,
        `*4. Dzikir & Doa Ba'da Sholat:* ${
          todayStudentLog.dzikirDoa.done ? '✅ Terlaksana' : '❌ Belum lengkap'
        }`,
        `*5. Puasa Sunnah:* ${
          todayStudentLog.puasaSunnah.done ? `✅ ${todayStudentLog.puasaSunnah.jenis}` : 'Tidak Puasa Sunnah'
        }`,
        `*6. Belajar Mandiri & Adab Tidur:* ${
          todayStudentLog.belajarMandiri.done
            ? `✅ ${todayStudentLog.belajarMandiri.materi} (${todayStudentLog.belajarMandiri.durasiMenit} mnt)`
            : '❌ Belum tercatat'
        }`,
        `*7. Tugas Adab:* ${
          todayStudentLog.tugasAdab.done
            ? `✅ ${todayStudentLog.tugasAdab.judulTugas}`
            : '❌ Belum diunggah'
        }`,
        ``,
        customWaNote.trim() ? `*Catatan Wali Kelas:*\n"${customWaNote.trim()}"\n` : '',
        `Terima kasih atas sinergi Bapak/Ibu dalam mendampingi ibadah dan adab Ananda di rumah.`,
        `Wassalamu'alaikum Wr. Wb.`,
        ``,
        `Hormat kami,`,
        `*Wali Kelas ${activeStudent.kelas}*`,
        `*${waliKelasSenderName}*`,
      ]
        .filter(Boolean)
        .join('\n');
    }

    const adabSectionText = rows
      .map(
        (r) =>
          `${r.no}. *${r.adab}* : Predikat *${r.nilai || '-'}* (${r.monthlyCount}/30 hr)\n   _${r.deskripsi}_`
      )
      .join('\n');

    const ibadahSectionText = praktikIbadahRows
      .map((p, idx) => `${idx + 1}. *${p.label}* : Nilai *${p.angka}* (Predikat *${p.huruf}*)`)
      .join('\n');

    return [
      `Assalamu'alaikum Wr. Wb.`,
      `Yth. Bapak/Ibu *${activeStudent.parentName || 'Orang Tua / Wali Murid'}*`,
      `Orang Tua/Wali dari Ananda *${activeStudent.name}* (Kelas *${activeStudent.kelas}*)`,
      ``,
      `Berikut kami sampaikan *LAPORAN ADAB DAN IBADAH HARIAN* dari *${schoolSettings.schoolName}*`,
      `Semester *${selectedSemester}* · Tahun Ajaran *${schoolSettings.tahunPelajaran}*`,
      ``,
      `*IDENTITAS MURID*`,
      `• Nama : ${activeStudent.name}`,
      `• No. Induk / NISN : ${activeStudent.nis} / ${activeStudent.nisn}`,
      `• Kelas : ${activeStudent.kelas}`,
      `• Wali Kelas : ${waliKelasSenderName}`,
      ``,
      `*I. ADAB*`,
      adabSectionText,
      ``,
      `*II. IBADAH (Praktik Ibadah)*`,
      ibadahSectionText,
      ``,
      customWaNote.trim() ? `*CATATAN WALI KELAS:*\n"${customWaNote.trim()}"\n` : '',
      `Terima kasih atas perhatian, doa, dan kerja sama Bapak/Ibu dalam membimbing pembiasaan adab serta ibadah Ananda.`,
      `Wassalamu'alaikum Wr. Wb.`,
      ``,
      `Hormat kami,`,
      `*Wali Kelas ${activeStudent.kelas}*`,
      `*${waliKelasSenderName}*`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const normalizedParentPhone = normalizeIndonesianWaNumber(activeStudent.parentPhone);
  const waMessageText = buildWhatsAppReportText();
  const waDirectUrl = normalizedParentPhone
    ? `https://wa.me/${normalizedParentPhone}?text=${encodeURIComponent(waMessageText)}`
    : `https://wa.me/?text=${encodeURIComponent(waMessageText)}`;

  const handleCopyWaText = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(waMessageText);
      triggerMessage(
        `Teks laporan WhatsApp untuk orang tua ${activeStudent.name} berhasil disalin ke clipboard!`
      );
    }
  };

  const handleDownloadPrintableHtml = () => {
    const reportElement = document.getElementById('alazhar-report-sheet');
    if (!reportElement) return;

    const htmlContent = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Adab dan Ibadah Harian - ${activeStudent.name}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: 215mm 330mm; margin: 0mm; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #fff; color: #000; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display: none !important; }
    .report-safe-zone { padding: 28mm 28mm !important; box-sizing: border-box !important; }
  </style>
</head>
<body onload="window.print()">
  ${reportElement.outerHTML}
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Raport_Adab_${activeStudent.name.replace(/\s+/g, '_')}_${activeStudent.kelas}.html`;
    a.click();
    URL.revokeObjectURL(url);
    triggerMessage('Dokumen Raport siap cetak berhasil diunduh.');
  };

  const pdfFileName = `Raport_Adab_${activeStudent.name.replace(/\s+/g, '_')}_${activeStudent.kelas}.pdf`;

  const handleCetakPdf = async () => {
    setIsGeneratingPdf(true);
    triggerMessage(
      `Sedang membuat file PDF halaman Raport Adab untuk ${activeStudent.name} (${activeStudent.kelas})...`
    );
    const ok = await exportReportElementToPdf('alazhar-report-sheet', pdfFileName);
    setIsGeneratingPdf(false);
    if (ok) {
      triggerMessage(
        `File PDF Raport Adab (${pdfFileName}) berhasil diunduh sesuai halaman raport saja!`
      );
    } else {
      await printReportElementOnly(
        'alazhar-report-sheet',
        `Raport Adab - ${activeStudent.name} (${activeStudent.kelas})`
      );
    }
  };

  const handleCetakPrint = () => {
    setIsF4PrintPreviewOpen(true);
  };

  return (
    <div className="space-y-6 relative">
      {/* Sub-View Switcher Tabs (Raport A4 | Leger Raport Adab 7 Poin | Leger Praktik Ibadah) */}
      {!isStudentRole && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 no-print shadow-2xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReportSubView('RAPORT')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                reportSubView === 'RAPORT'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Raport Adab Siswa (A4)</span>
            </button>

            <button
              type="button"
              onClick={() => setReportSubView('LEGER_ADAB')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                reportSubView === 'LEGER_ADAB'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Leger Raport Adab (7 Poin)</span>
            </button>

            <button
              type="button"
              onClick={() => setReportSubView('LEGER_PRAKTIK')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                reportSubView === 'LEGER_PRAKTIK'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Leger Praktik Ibadah</span>
            </button>
          </div>

          <span className="text-[11px] text-slate-500 dark:text-slate-400 px-2">
            Semua nilai pada Leger tersinkron otomatis ke hasil akhir Raport &amp; Firebase Firestore
          </span>
        </div>
      )}

      {!isStudentRole && reportSubView === 'LEGER_ADAB' ? (
        <LegerAdabView
          initialClass={classFilter !== 'ALL' ? classFilter : activeStudent.kelas}
          onOpenStudentReport={(sid) => {
            setSelectedStudentId(sid);
            setReportSubView('RAPORT');
          }}
        />
      ) : !isStudentRole && reportSubView === 'LEGER_PRAKTIK' ? (
        <LegerPraktikIbadahView
          initialClass={classFilter !== 'ALL' ? classFilter : activeStudent.kelas}
          onOpenStudentReport={(sid) => {
            setSelectedStudentId(sid);
            setReportSubView('RAPORT');
          }}
        />
      ) : (
        <>
      {/* Action Toolbar with Top-Right 'Cetak PDF' & 'Kirim WA ke Orang Tua' (Hidden when printing via .no-print) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Laporan Adab dan Ibadah Harian (Raport Resmi A4)
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Format proporsional A4 (jarak aman ≥ 1 cm dari border) · Koordinator:{' '}
            <strong>{schoolSettings.coordinatorName}</strong> · Wali Kelas {activeStudent.kelas}:{' '}
            <strong>{activeHomeroom?.name || '-'}</strong> · WA Orang Tua:{' '}
            <strong className="font-mono text-emerald-700 dark:text-emerald-400">
              {activeStudent.parentPhone || '-'}
            </strong>
          </p>
        </div>

        {/* Top-Right Action Buttons (including Pilihan Semester 1 & 2, 'Cetak PDF' and 'Kirim WA Orang Tua') */}
        <div className="flex flex-wrap items-center justify-end gap-2 no-print">
          {/* Pilihan Semester 1 & Semester 2 (Seperti pada Raport Budaya Sekolah) */}
          <div className="inline-flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1">
            {(['1 (Satu)', '2 (Dua)'] as const).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => handleSelectSemester(sem)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  selectedSemester === sem
                    ? 'bg-emerald-800 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                }`}
              >
                Semester {sem}
              </button>
            ))}
          </div>

          {!isStudentRole ? (
            <>
              {/* Toggle Kirim WA Wali Kelas Panel */}
              <button
                type="button"
                onClick={() => setShowWaPanel(!showWaPanel)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap no-print ${
                  showWaPanel
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {showWaPanel ? 'Tutup Panel WA Ortu' : 'Panel WA Wali Kelas'}
                </span>
              </button>

              {/* Direct Quick Send WA to Parent Phone Button */}
              <a
                href={waDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  triggerMessage(
                    `Membuka WhatsApp Wali Kelas (${waliKelasSenderName}) ke nomor Orang Tua ${activeStudent.parentName} (${activeStudent.parentPhone})...`
                  )
                }
                className="flex items-center gap-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer whitespace-nowrap no-print"
                title={`Kirim Laporan via WhatsApp ke Orang Tua (${activeStudent.parentName} - ${activeStudent.parentPhone})`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim WA ke Orang Tua</span>
              </a>

              {/* Toggle Logo, Bismillah, Border & Signature Upload Panel */}
              <button
                type="button"
                onClick={() => setShowBrandingPanel(!showBrandingPanel)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap no-print ${
                  showBrandingPanel
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                }`}
              >
                <ImagePlus className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  {showBrandingPanel
                    ? 'Sembunyikan Upload Gambar & TTD'
                    : 'Upload Logo, Bismillah, Border & TTD'}
                </span>
              </button>

              {/* Toggle Grade & Description Editor Panel */}
              <button
                type="button"
                onClick={() => setShowEditorPanel(!showEditorPanel)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap no-print ${
                  showEditorPanel
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>
                  {showEditorPanel
                    ? 'Tutup Editor Nilai & Praktik'
                    : 'Edit Nilai Adab & Praktik Ibadah'}
                </span>
              </button>
            </>
          ) : (
            <span className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 no-print">
              Raport Pribadi: {activeStudent.name} (Kelas {activeStudent.kelas})
            </span>
          )}

          {/* Download Printable File */}
          <button
            type="button"
            onClick={handleDownloadPrintableHtml}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap no-print"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh HTML</span>
          </button>

          {/* Tombol Cetak Print (Halaman Raport Saja Ukuran F4) */}
          <button
            type="button"
            onClick={handleCetakPrint}
            className="no-print flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
            title="Langsung Cetak Print Halaman Raport Saja Ukuran F4 (215 x 330 mm) ke Dialog Print Komputer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Print (F4)</span>
          </button>

          {/* Tombol 'Cetak PDF' di Pojok Kanan Atas ReportCardView */}
          <button
            type="button"
            disabled={isGeneratingPdf}
            onClick={handleCetakPdf}
            className="no-print flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            title="Cetak & Unduh File PDF Halaman Raport A4"
          >
            <FileDown className="w-4 h-4" />
            <span>{isGeneratingPdf ? 'Membuat PDF...' : 'Cetak PDF'}</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          FILTER KELAS, PILIH SISWA & EDIT TANGGAL RAPORT (Khusus Guru / Wali Kelas / Admin)
          ===================================================================== */}
      {!isStudentRole && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5 no-print shadow-2xs">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            {/* Left: Jenjang Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 mr-1">
                <Filter className="w-3.5 h-3.5 text-emerald-600" />
                Filter Kelas Raport:
              </span>
              {(['ALL', '7', '8', '9'] as const).map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => handleSelectJenjangFilter(j)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    jenjangFilter === j
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {j === 'ALL' ? 'Semua Jenjang' : `Kelas ${j} (${j}A–${j}E)`}
                </button>
              ))}
            </div>

            {/* Right: Pilihan Semester, Student Selector & Direct Edit Tanggal Raport */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Pilihan Semester 1 & Semester 2 */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Pilih Semester:
                </span>
                <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-800 p-0.5">
                  {(['1 (Satu)', '2 (Dua)'] as const).map((sem) => (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => handleSelectSemester(sem)}
                      className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-colors cursor-pointer ${
                        selectedSemester === sem
                          ? 'bg-emerald-700 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700'
                      }`}
                    >
                      Semester {sem}
                    </button>
                  ))}
                </div>
              </div>

              {/* Student Selector */}
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300">
                  <Users className="w-3.5 h-3.5 text-emerald-600" />
                  Siswa ({filteredStudents.length}):
                </span>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white"
                >
                  {filteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.kelas}] {s.name} — NIS: {s.nis}
                    </option>
                  ))}
                </select>
              </div>

              {/* Direct Edit Tanggal Raport */}
              <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 dark:border-slate-700 pl-3">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                  Edit Tanggal Raport:
                </span>
                <input
                  type="text"
                  value={schoolSettings.reportPlaceDate}
                  onChange={(e) =>
                    updateSchoolSettings({
                      ...schoolSettings,
                      reportPlaceDate: e.target.value,
                    })
                  }
                  placeholder="Sukoharjo, 19 Desember 2025"
                  className="w-52 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                />
                <input
                  type="date"
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const formatted = formatIsoToIndonesianPlaceDate(
                      e.target.value,
                      schoolSettings.reportPlaceDate
                    );
                    updateSchoolSettings({
                      ...schoolSettings,
                      reportPlaceDate: formatted,
                    });
                    triggerMessage(`Tanggal Raport diperbarui menjadi: ${formatted}`);
                  }}
                  title="Pilih dari Kalender untuk Otomatis Format Tanggal Indonesia"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono text-slate-700 dark:text-slate-200 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* 15-Class Selector Strip (7A-7E, 8A-8E, 9A-9E) */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => handleSelectClassFilter('ALL')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                classFilter === 'ALL'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              Semua ({students.length})
            </button>
            {visibleClasses.map((kls) => {
              const countInClass = students.filter((s) => s.kelas === kls).length;
              const isSelected = classFilter === kls;
              return (
                <button
                  key={kls}
                  type="button"
                  onClick={() => handleSelectClassFilter(kls)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold font-mono transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {kls} ({countInClass})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200 no-print">
          ✓ {statusMessage}
        </div>
      )}

      {/* =====================================================================
          PANEL PENGIRIMAN LAPORAN VIA WHATSAPP KE NOMOR ORANG TUA OLEH WALI KELAS
          ===================================================================== */}
      {!isStudentRole && showWaPanel && (
        <div className="rounded-2xl border-2 border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/20 p-5 space-y-4 no-print shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-emerald-200/70 dark:border-slate-800 pb-3.5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#16a34a] text-white flex items-center justify-center shrink-0 shadow-xs">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Kirim Laporan ke WhatsApp Orang Tua (Oleh Wali Kelas)
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                    <UserCheck className="w-3 h-3" />
                    Wali Kelas {activeStudent.kelas}: {waliKelasSenderName}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Kirim rekap <strong>Laporan Adab dan Ibadah Harian (I. Adab & II. Ibadah)</strong> atau pantauan harian langsung ke nomor WhatsApp Orang Tua/Wali Murid.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyWaText}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-emerald-600" />
                <span>Salin Teks WA</span>
              </button>

              <a
                href={waDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  triggerMessage(
                    `Membuka WhatsApp ke nomor Orang Tua ${activeStudent.parentName} (${activeStudent.parentPhone})...`
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  Kirim via WhatsApp ke {activeStudent.parentName || 'Orang Tua'} (
                  {activeStudent.parentPhone || 'Set Nomor'})
                </span>
              </a>
            </div>
          </div>

          {/* Grid Pengaturan Nomor WA Orang Tua, Jenis Laporan & Pratinjau Pesan */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: Parent Contact & Wali Kelas Message Options */}
            <div className="lg:col-span-6 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Orang Tua / Wali Murid
                  </label>
                  <input
                    type="text"
                    value={activeStudent.parentName}
                    onChange={(e) =>
                      updateStudent({
                        ...activeStudent,
                        parentName: e.target.value,
                      })
                    }
                    placeholder="Contoh: Bpk. H. Ahmad Fauzi"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor WhatsApp Orang Tua (Otomatis Format +62)
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={activeStudent.parentPhone}
                      onChange={(e) =>
                        updateStudent({
                          ...activeStudent,
                          parentPhone: e.target.value,
                        })
                      }
                      placeholder="Contoh: 081234567801"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Pilih Jenis Laporan yang Dikirim ke WhatsApp Orang Tua
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWaReportType('RAPORT_SEMESTER')}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      waReportType === 'RAPORT_SEMESTER'
                        ? 'border-emerald-600 bg-emerald-700 text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>1. Raport Adab & Ibadah (I & II)</span>
                    {waReportType === 'RAPORT_SEMESTER' && (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setWaReportType('HARIAN')}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      waReportType === 'HARIAN'
                        ? 'border-emerald-600 bg-emerald-700 text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>2. Laporan Harian ({selectedDate})</span>
                    {waReportType === 'HARIAN' && (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan / Pesan Pengantar Wali Kelas ({waliKelasSenderName})
                </label>
                <textarea
                  rows={2}
                  value={customWaNote}
                  onChange={(e) => setCustomWaNote(e.target.value)}
                  placeholder="Tulis pesan atau apresiasi dari Wali Kelas untuk Orang Tua..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Right Column: Live Preview of WhatsApp Report Text */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  Pratinjau Pesan WhatsApp ke Nomor{' '}
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">
                    +{normalizedParentPhone || '-'}
                  </span>
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  Pengirim: Wali Kelas {activeStudent.kelas}
                </span>
              </div>
              <pre className="flex-1 max-h-48 overflow-y-auto rounded-xl border border-emerald-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3 text-[11px] font-sans whitespace-pre-wrap text-slate-700 dark:text-slate-300 leading-relaxed select-all">
                {waMessageText}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          PANEL UPLOAD FILE GAMBAR: LOGO AL AZHAR, BISMILLAH, LOGO YAYASAN,
          BORDER RAPORT, TTD KEPALA SEKOLAH, & TTD KOORDINATOR
          ===================================================================== */}
      {!isStudentRole && showBrandingPanel && (
        <div className="rounded-2xl border-2 border-amber-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 no-print shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ImagePlus className="w-4 h-4 text-amber-600" />
                Upload File Gambar Raport (Logo, Bismillah, Border, TTD Kepala Sekolah & TTD Koordinator)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unggah file gambar (PNG / JPG / SVG / WebP). Tata letak otomatis proporsional dengan jarak aman minimal 1 cm dari tepi border.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {/* 1. Upload File Gambar Logo Al Azhar (Kiri) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  1. Logo Al Azhar (Kiri Atas)
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  File gambar logo Al Azhar di kiri atas kop raport.
                </p>
              </div>

              <div className="h-20 rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-2">
                {schoolSettings.logoAlAzharUrl ? (
                  <img
                    src={schoolSettings.logoAlAzharUrl}
                    alt="Logo Al Azhar"
                    className="max-h-16 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Belum ada file gambar
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer text-center">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Logo Al Azhar</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadAsset('logoAlAzharUrl', 'Logo Al Azhar', e)
                    }
                    className="hidden"
                  />
                </label>
                {schoolSettings.logoAlAzharUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      handleClearAsset('logoAlAzharUrl', 'Logo Al Azhar')
                    }
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Hapus Gambar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 2. Upload File Gambar Tulisan Bismillah (Tengah) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  2. Tulisan Bismillah (Tengah Atas)
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  File gambar kaligrafi Bismillah di tengah atas kop raport.
                </p>
              </div>

              <div className="h-20 rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-2">
                {schoolSettings.bismillahImageUrl ? (
                  <img
                    src={schoolSettings.bismillahImageUrl}
                    alt="Tulisan Bismillah"
                    className="max-h-14 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Belum ada file gambar
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer text-center">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Bismillah</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadAsset(
                        'bismillahImageUrl',
                        'Tulisan Bismillah',
                        e
                      )
                    }
                    className="hidden"
                  />
                </label>
                {schoolSettings.bismillahImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      handleClearAsset('bismillahImageUrl', 'Tulisan Bismillah')
                    }
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Hapus Gambar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 3. Upload File Gambar Logo Yayasan (Kanan) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  3. Logo Yayasan (Kanan Atas)
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  File gambar logo Yayasan di kanan atas kop raport.
                </p>
              </div>

              <div className="h-20 rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-2">
                {schoolSettings.logoYayasanUrl ? (
                  <img
                    src={schoolSettings.logoYayasanUrl}
                    alt="Logo Yayasan"
                    className="max-h-16 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Belum ada file gambar
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer text-center">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Logo Yayasan</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadAsset('logoYayasanUrl', 'Logo Yayasan', e)
                    }
                    className="hidden"
                  />
                </label>
                {schoolSettings.logoYayasanUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      handleClearAsset('logoYayasanUrl', 'Logo Yayasan')
                    }
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Hapus Gambar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 4. Upload File Gambar Border Raport */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  4. Border / Bingkai Raport A4
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  File gambar bingkai (border) keliling halaman raport.
                </p>
              </div>

              <div className="h-20 rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-2">
                {schoolSettings.reportBorderImageUrl ? (
                  <img
                    src={schoolSettings.reportBorderImageUrl}
                    alt="Border Raport"
                    className="max-h-16 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Belum ada file gambar
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer text-center">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Border Raport</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadAsset(
                        'reportBorderImageUrl',
                        'Border Raport',
                        e
                      )
                    }
                    className="hidden"
                  />
                </label>
                {schoolSettings.reportBorderImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      handleClearAsset('reportBorderImageUrl', 'Border Raport')
                    }
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Hapus Gambar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 5. Upload File Gambar TTD Kepala Sekolah */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  5. TTD Kepala Sekolah (Kiri Bawah)
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tanda tangan {schoolSettings.principalName}.
                </p>
              </div>

              <div className="h-20 rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-2">
                {schoolSettings.principalSignatureUrl ? (
                  <img
                    src={schoolSettings.principalSignatureUrl}
                    alt="TTD Kepala Sekolah"
                    className="max-h-16 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Belum ada file TTD
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer text-center">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload TTD Kepala</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadAsset(
                        'principalSignatureUrl',
                        'TTD Kepala Sekolah',
                        e
                      )
                    }
                    className="hidden"
                  />
                </label>
                {schoolSettings.principalSignatureUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      handleClearAsset(
                        'principalSignatureUrl',
                        'TTD Kepala Sekolah'
                      )
                    }
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Hapus TTD"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 6. Upload File Gambar TTD Koordinator Program Adab */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  6. TTD Koordinator Adab (Kanan Bawah)
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tanda tangan {schoolSettings.coordinatorName}.
                </p>
              </div>

              <div className="h-20 rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-2">
                {schoolSettings.coordinatorSignatureUrl ? (
                  <img
                    src={schoolSettings.coordinatorSignatureUrl}
                    alt="TTD Koordinator"
                    className="max-h-16 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Belum ada file TTD
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer text-center">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload TTD Koordinator</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadAsset(
                        'coordinatorSignatureUrl',
                        'TTD Koordinator Program Adab',
                        e
                      )
                    }
                    className="hidden"
                  />
                </label>
                {schoolSettings.coordinatorSignatureUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      handleClearAsset(
                        'coordinatorSignatureUrl',
                        'TTD Koordinator Program Adab'
                      )
                    }
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Hapus TTD"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Optional Interactive Editor Panel (Hidden when printing & hidden for Murid) */}
      {!isStudentRole && showEditorPanel && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-6 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 px-4 py-2.5 text-xs">
            <span className="font-semibold text-sky-900 dark:text-sky-200">
              Ingin input atau <strong>paste langsung 1 kelas sekaligus</strong> dari Excel tanpa edit per siswa?
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setReportSubView('LEGER_ADAB')}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Paste 1 Kelas: Leger Adab (7 Poin)</span>
              </button>
              <button
                type="button"
                onClick={() => setReportSubView('LEGER_PRAKTIK')}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-700 px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Paste 1 Kelas: Leger Praktik Ibadah</span>
              </button>
            </div>
          </div>

          {/* Part A: 7 Adab Rows Editor */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  1. Kustomisasi Tabel &quot;I. Adab&quot; ({activeStudent.name} — Kelas {activeStudent.kelas})
                </h3>
                <p className="text-xs text-slate-500">
                  Rumus Predikat Standar Al Azhar 21: <strong>A</strong> (X ≥ 20 hari), <strong>B</strong> (15 ≤ X ≤ 24 hari), <strong>C</strong> (X ≤ 14 hari).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleToggleCalculationMode(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    !isManualMode
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Hitung Otomatis dari Checklist
                </button>
                <button
                  onClick={() => handleToggleCalculationMode(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    isManualMode
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Edit Nilai / Deskripsi Manual
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {rows.map((r) => (
                <div
                  key={r.key}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center text-xs border-b border-slate-100 dark:border-slate-800/60 pb-2.5"
                >
                  <div className="md:col-span-3 font-semibold text-slate-900 dark:text-white">
                    {r.no}. {r.adab}
                    <span className="ml-2 font-mono text-slate-400">
                      (X={r.monthlyCount} hr)
                    </span>
                  </div>
                  <div className="md:col-span-2">
                    <select
                      value={r.nilai}
                      onChange={(e) => {
                        const nextNilai = e.target.value as AdabGrade;
                        handleUpdateRow(
                          r.key,
                          nextNilai,
                          getAdabDescription(r.key, nextNilai) || r.deskripsi
                        );
                      }}
                      className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono font-bold text-slate-900 dark:text-white"
                    >
                      <option value="A">Nilai A</option>
                      <option value="B">Nilai B</option>
                      <option value="C">Nilai C</option>
                      <option value="">(Kosong)</option>
                    </select>
                  </div>
                  <div className="md:col-span-7">
                    <input
                      type="text"
                      value={r.deskripsi}
                      placeholder="Deskripsi capaian adab..."
                      onChange={(e) => handleUpdateRow(r.key, r.nilai, e.target.value)}
                      className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Part B: Section II. Ibadah (Praktik Ibadah: Angka & Huruf) Editor */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  2. Kustomisasi Tabel &quot;II. Ibadah (Praktik Ibadah)&quot; — Angka & Huruf
                </h3>
                <p className="text-xs text-slate-500">
                  Sesuaikan nilai Angka dan Huruf untuk Gerakan & Bacaan Shalat, Bacaan Dzikir & Do&apos;a Setelah Shalat, serta Do&apos;a-do&apos;a Harian.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSetPraktikMode('auto')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    !isManualPraktik
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Otomatis dari Ujian Praktik
                </button>
                <button
                  type="button"
                  onClick={() => handleSetPraktikMode('dash')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                >
                  Set Strip (-) Sesuai Gambar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {praktikIbadahRows.map((item) => (
                <div
                  key={item.key}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2"
                >
                  <div className="font-bold text-slate-900 dark:text-white">
                    {item.label}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Nilai Angka
                      </label>
                      <input
                        type="text"
                        value={item.angka}
                        onChange={(e) =>
                          handleUpdatePraktikIbadah(
                            item.key,
                            'angka',
                            e.target.value
                          )
                        }
                        placeholder="Contoh: 92 atau -"
                        className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono font-bold text-center text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Nilai Huruf
                      </label>
                      <input
                        type="text"
                        value={item.huruf}
                        onChange={(e) =>
                          handleUpdatePraktikIbadah(
                            item.key,
                            'huruf',
                            e.target.value
                          )
                        }
                        placeholder="Contoh: A atau -"
                        className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono font-bold text-center text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

          {/* =====================================================================
          F4 REPORT CARD SHEET (215mm x 330mm)
          - Fixed F4 millimeter dimensions ensure preview & print match 1:1
          - Border is inset 4mm from paper edges; .report-safe-zone (28mm)
            keeps logos, tables, and NIK cleanly centered with generous margin
          ===================================================================== */}
      <div className="w-full overflow-x-auto pb-2 relative">
        <div
          id="alazhar-report-sheet"
          className="print-only-sheet report-safe-zone mx-auto relative w-[215mm] min-w-[215mm] h-[330mm] min-h-[330mm] max-h-[330mm] shrink-0 bg-white text-black shadow-xl ring-1 ring-neutral-200 select-text overflow-hidden box-border"
        >
          {/* Floating Top-Right 'Cetak PDF' & 'Kirim WA' Quick Action Bar inside Preview Sheet (Hidden on Print via .no-print) */}
          <div className="no-print absolute top-3 right-3 z-30 flex items-center gap-2">
            {!isStudentRole && (
              <a
                href={waDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="no-print inline-flex items-center gap-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] px-3 py-1.5 text-[11px] font-bold text-white shadow-md transition-colors cursor-pointer"
                title={`Kirim Laporan via WA ke Orang Tua (${activeStudent.parentPhone}) oleh Wali Kelas ${activeStudent.kelas}`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Kirim WA Ortu</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleCetakPrint}
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white hover:bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-800 shadow-md transition-colors cursor-pointer"
              title="Langsung Cetak Print Halaman Raport Saja Ukuran F4 (215 x 330 mm)"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Print (F4)</span>
            </button>
            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={handleCetakPdf}
              className="no-print inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-md transition-colors cursor-pointer"
              title="Cetak & Unduh PDF Halaman Raport"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isGeneratingPdf ? 'Membuat PDF...' : 'Cetak PDF'}</span>
            </button>
          </div>
          {/* Uploaded Border Image Overlay (4mm margin from F4 paper edge; content inset 28mm inside paper) */}
          {schoolSettings.reportBorderImageUrl && (
            <img
              src={schoolSettings.reportBorderImageUrl}
              alt="Border Raport"
              style={{
                top: '4mm',
                left: '4mm',
                width: 'calc(100% - 8mm)',
                height: 'calc(100% - 8mm)',
              }}
              className="pointer-events-none absolute object-fill z-0"
            />
          )}

          {/* Main Proportional Report Card Content (Generous clearance from decorative border on all 4 sides) */}
          <div className="relative z-10 flex flex-col justify-between h-full">
            <div>
              {/* TOP HEADER: Left Uploaded Logo Al Azhar — Center Uploaded Bismillah — Right Uploaded Logo Yayasan */}
              <div className="grid grid-cols-12 items-center gap-3 mb-2.5 min-h-[80px]">
                {/* Left Slot: Uploaded Logo Al Azhar (Proportional 80x80px) */}
                <div className="col-span-3 flex justify-start items-center">
                  {schoolSettings.logoAlAzharUrl ? (
                    <img
                      src={schoolSettings.logoAlAzharUrl}
                      alt="Logo Al Azhar"
                      className="w-[80px] h-[80px] object-contain"
                    />
                  ) : !isStudentRole ? (
                    <label className="no-print flex flex-col items-center justify-center w-[80px] h-[80px] rounded-lg border border-dashed border-slate-300 text-[10px] text-slate-400 hover:border-emerald-600 hover:text-emerald-700 cursor-pointer text-center p-1">
                      <Upload className="w-3.5 h-3.5 mb-0.5" />
                      <span>Logo Al Azhar</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleUploadAsset('logoAlAzharUrl', 'Logo Al Azhar', e)
                        }
                        className="hidden"
                      />
                    </label>
                  ) : null}
                </div>

                {/* Center Slot: Uploaded Bismillah Image (Proportional Center) */}
                <div className="col-span-6 flex items-center justify-center text-center px-2">
                  {schoolSettings.bismillahImageUrl ? (
                    <img
                      src={schoolSettings.bismillahImageUrl}
                      alt="Bismillah"
                      className="max-h-[56px] max-w-full object-contain mx-auto"
                    />
                  ) : !isStudentRole ? (
                    <label className="no-print inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-[11px] text-slate-400 hover:border-emerald-600 hover:text-emerald-700 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Bismillah</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleUploadAsset(
                            'bismillahImageUrl',
                            'Tulisan Bismillah',
                            e
                          )
                        }
                        className="hidden"
                      />
                    </label>
                  ) : null}
                </div>

                {/* Right Slot: Uploaded Logo Yayasan (Proportional 80x80px) */}
                <div className="col-span-3 flex justify-end items-center">
                  {schoolSettings.logoYayasanUrl ? (
                    <img
                      src={schoolSettings.logoYayasanUrl}
                      alt="Logo Yayasan"
                      className="w-[80px] h-[80px] object-contain"
                    />
                  ) : !isStudentRole ? (
                    <label className="no-print flex flex-col items-center justify-center w-[80px] h-[80px] rounded-lg border border-dashed border-slate-300 text-[10px] text-slate-400 hover:border-emerald-600 hover:text-emerald-700 cursor-pointer text-center p-1">
                      <Upload className="w-3.5 h-3.5 mb-0.5" />
                      <span>Logo Yayasan</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleUploadAsset('logoYayasanUrl', 'Logo Yayasan', e)
                        }
                        className="hidden"
                      />
                    </label>
                  ) : null}
                </div>
              </div>

              {/* REPORT TITLE BLOCK */}
              <div className="text-center space-y-0.5 mb-3">
                <h2 className="text-[15.5px] font-extrabold tracking-wide text-black uppercase leading-snug">
                  LAPORAN ADAB DAN IBADAH HARIAN
                </h2>
                <h3 className="text-[14px] font-extrabold tracking-wide text-black uppercase leading-snug">
                  {schoolSettings.schoolName}
                </h3>
                <div className="pt-1 flex justify-center">
                  <div className="border border-neutral-700 px-9 py-0.5 text-[12px] font-bold text-black uppercase">
                    SEMESTER : {selectedSemester.toUpperCase()}
                  </div>
                </div>
                <div className="text-[11.5px] font-bold text-black pt-0.5">
                  Tahun Ajaran {schoolSettings.tahunPelajaran}
                </div>
              </div>

              {/* STUDENT IDENTITY METADATA */}
              <div className="mb-2.5 text-[11.5px] space-y-0.5">
                <div className="grid grid-cols-12 items-baseline">
                  <div className="col-span-3 text-black">Nama</div>
                  <div className="col-span-1 text-center font-bold">:</div>
                  <div className="col-span-8 font-bold text-black">
                    {activeStudent.name}
                  </div>
                </div>
                <div className="grid grid-cols-12 items-baseline">
                  <div className="col-span-3 text-black">No. Induk / NISN</div>
                  <div className="col-span-1 text-center font-bold">:</div>
                  <div className="col-span-8 font-bold font-mono text-black">
                    {activeStudent.nis} / {activeStudent.nisn}
                  </div>
                </div>
                <div className="grid grid-cols-12 items-baseline">
                  <div className="col-span-3 text-black">Kelas</div>
                  <div className="col-span-1 text-center font-bold">:</div>
                  <div className="col-span-8 font-bold text-black">
                    {activeStudent.kelas}
                  </div>
                </div>
                <div className="grid grid-cols-12 items-baseline">
                  <div className="col-span-3 text-black">Term</div>
                  <div className="col-span-1 text-center font-bold">:</div>
                  <div className="col-span-8 font-bold text-black">
                    {activeStudent.term || schoolSettings.defaultTerm}
                  </div>
                </div>
                {activeHomeroom && (
                  <div className="grid grid-cols-12 items-baseline">
                    <div className="col-span-3 text-black">Wali Kelas</div>
                    <div className="col-span-1 text-center font-bold">:</div>
                    <div className="col-span-8 font-bold text-black">
                      {activeHomeroom.name}
                    </div>
                  </div>
                )}
              </div>

              {/* ===============================================================
                  SECTION I. ADAB — 7-ROW ADAB ASSESSMENT TABLE
                  =============================================================== */}
              <div>
                <div className="text-[12px] font-bold text-black mb-1">
                  I. Adab
                </div>
                <table className="w-full border-collapse border-[1.5px] border-black text-[11.5px]">
                  <thead>
                    <tr className="bg-[#D9D9D9] text-black font-bold">
                      <th className="border-[1.5px] border-black py-1.5 px-2 text-center w-[7%]">
                        No.
                      </th>
                      <th className="border-[1.5px] border-black py-1.5 px-2.5 text-center w-[31%]">
                        Adab
                      </th>
                      <th className="border-[1.5px] border-black py-1.5 px-2 text-center w-[14%]">
                        Nilai
                      </th>
                      <th className="border-[1.5px] border-black py-1.5 px-2.5 text-center w-[48%]">
                        Deskripsi
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.no} className="h-7">
                        <td className="border-[1.5px] border-black px-2 py-1 text-center font-medium text-black">
                          {row.no}
                        </td>
                        <td className="border-[1.5px] border-black px-2.5 py-1 text-left text-black">
                          {row.adab}
                        </td>
                        <td className="border-[1.5px] border-black px-2 py-1 text-center font-semibold text-black">
                          {row.nilai}
                        </td>
                        <td className="border-[1.5px] border-black px-2.5 py-1 text-left text-black">
                          {row.deskripsi}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* KETERANGAN BLOCK */}
              <div className="mt-2 text-[10.5px] text-black space-y-0.5">
                <div className="italic">Keterangan:</div>
                <div className="grid grid-cols-12 max-w-[200px]">
                  <span className="col-span-2">A</span>
                  <span className="col-span-10 font-mono">: ≥ 20</span>
                </div>
                <div className="grid grid-cols-12 max-w-[200px]">
                  <span className="col-span-2">B</span>
                  <span className="col-span-10 font-mono">: 15 ≤ X ≤ 24</span>
                </div>
                <div className="grid grid-cols-12 max-w-[200px]">
                  <span className="col-span-2">C</span>
                  <span className="col-span-10 font-mono">: ≤ 14</span>
                </div>
              </div>

              {/* ===============================================================
                  SECTION II. IBADAH — PRAKTIK IBADAH
                  =============================================================== */}
              <div className="mt-3">
                <div className="text-[12px] font-bold text-black mb-1">
                  II. Ibadah
                </div>
                <table className="w-full border-collapse border-[1.5px] border-black text-[11.5px]">
                  <thead>
                    <tr className="text-black font-bold">
                      <th
                        rowSpan={2}
                        className="border-[1.5px] border-black py-1.5 px-3 text-center align-middle w-[68%]"
                      >
                        Praktik Ibadah
                      </th>
                      <th
                        colSpan={2}
                        className="border-[1.5px] border-black py-1 px-2 text-center w-[32%]"
                      >
                        Nilai
                      </th>
                    </tr>
                    <tr className="text-black font-bold">
                      <th className="border-[1.5px] border-black py-1 px-2 text-center w-[16%]">
                        Angka
                      </th>
                      <th className="border-[1.5px] border-black py-1 px-2 text-center w-[16%]">
                        Huruf
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {praktikIbadahRows.map((item) => (
                      <tr key={item.key} className="h-7">
                        <td className="border-[1.5px] border-black px-2.5 py-1 text-left text-black">
                          {item.label}
                        </td>
                        <td className="border-[1.5px] border-black px-2 py-1 text-center font-medium text-black">
                          {item.angka}
                        </td>
                        <td className="border-[1.5px] border-black px-2 py-1 text-center font-medium text-black">
                          {item.huruf}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* SIGNATURES SECTION (With Uploaded Principal & Coordinator Signatures) */}
            <div className="mt-4 grid grid-cols-2 gap-6 text-center text-[11.5px] text-black">
              {/* Left: Principal */}
              <div className="flex flex-col items-center">
                <div>Mengetahui,</div>
                <div>Kepala SMP Islam Al Azhar 21 Sukoharjo</div>
                <div className="h-14 flex items-center justify-center my-1">
                  {schoolSettings.principalSignatureUrl ? (
                    <img
                      src={schoolSettings.principalSignatureUrl}
                      alt="TTD Kepala Sekolah"
                      className="max-h-12 max-w-[140px] object-contain mx-auto"
                    />
                  ) : !isStudentRole ? (
                    <label className="no-print inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-[10px] text-slate-400 hover:border-emerald-600 hover:text-emerald-700 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <span>Upload TTD Kepala</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleUploadAsset(
                            'principalSignatureUrl',
                            'TTD Kepala Sekolah',
                            e
                          )
                        }
                        className="hidden"
                      />
                    </label>
                  ) : null}
                </div>
                <div className="font-bold underline decoration-black underline-offset-2">
                  {schoolSettings.principalName}
                </div>
                <div className="mt-0.5">{schoolSettings.principalNik}</div>
              </div>

              {/* Right: Adab Program Coordinator */}
              <div className="flex flex-col items-center">
                <div className="relative inline-flex items-center justify-center">
                  <span>{schoolSettings.reportPlaceDate}</span>
                  {!isStudentRole && (
                    <label
                      className="no-print absolute left-full top-1/2 -translate-y-1/2 ml-2 inline-flex items-center gap-1 whitespace-nowrap rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      title="Klik untuk ubah tanggal raport"
                    >
                      <Calendar className="w-2.5 h-2.5" />
                      <span>Ubah Tgl</span>
                      <input
                        type="date"
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const formatted = formatIsoToIndonesianPlaceDate(
                            e.target.value,
                            schoolSettings.reportPlaceDate
                          );
                          updateSchoolSettings({
                            ...schoolSettings,
                            reportPlaceDate: formatted,
                          });
                          triggerMessage(`Tanggal Raport diperbarui menjadi: ${formatted}`);
                        }}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
                <div>Koordinator Program Adab</div>
                <div className="h-14 flex items-center justify-center my-1">
                  {schoolSettings.coordinatorSignatureUrl ? (
                    <img
                      src={schoolSettings.coordinatorSignatureUrl}
                      alt="TTD Koordinator Program Adab"
                      className="max-h-12 max-w-[140px] object-contain mx-auto"
                    />
                  ) : !isStudentRole ? (
                    <label className="no-print inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-[10px] text-slate-400 hover:border-emerald-600 hover:text-emerald-700 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <span>Upload TTD Koordinator</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleUploadAsset(
                            'coordinatorSignatureUrl',
                            'TTD Koordinator Program Adab',
                            e
                          )
                        }
                        className="hidden"
                      />
                    </label>
                  ) : null}
                </div>
                <div className="font-bold underline decoration-black underline-offset-2">
                  {schoolSettings.coordinatorName}
                </div>
                <div className="mt-0.5">{schoolSettings.coordinatorNik}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Visual F4 Print Preview Modal */}
      <F4PrintPreviewModal
        isOpen={isF4PrintPreviewOpen}
        onClose={() => setIsF4PrintPreviewOpen(false)}
        elementId="alazhar-report-sheet"
        reportType="adab"
        documentTitle={`Raport Adab - ${activeStudent.name} (${activeStudent.kelas})`}
        pdfFileName={pdfFileName}
        studentName={activeStudent.name}
        studentKelas={activeStudent.kelas}
        studentId={activeStudent.id}
        semester={selectedSemester}
        studentsList={filteredStudents}
        onSelectStudent={!isStudentRole ? setSelectedStudentId : undefined}
        onPrintTriggered={(res) => {
          if (res === 'print_tab_opened') {
            triggerMessage(
              `Membuka halaman cetak Raport Adab Ukuran F4 (${activeStudent.name}) ke dialog print komputer...`
            );
          } else if (res === 'pdf_fallback') {
            triggerMessage(
              `File PDF Raport Adab Ukuran F4 (${pdfFileName}) otomatis diunduh untuk dicetak.`
            );
          }
        }}
      />
        </>
      )}
    </div>
  );
};
