import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  Download,
  Eye,
  FileBadge,
  FileCheck2,
  FileDown,
  FileText,
  Filter,
  ImagePlus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp, normalizeSemesterLabel } from '../context/AppContext';
import { ALL_CLASSES, getTodayIsoDate, normalizeClassName } from '../data/initialData';
import { OFFICIAL_AWARD_TYPES } from '../data/budayaSekolahData';
import {
  AwardLevel,
  BudayaViolationRecord,
  UserRole,
  ViolationAspect,
  ViolationSeverity,
} from '../types';
import {
  exportReportElementToPdf,
  printReportElementOnly,
} from '../utils/printAndPdf';
import { BukuBudayaFlipbook } from './BukuBudayaFlipbook';
import { F4PrintPreviewModal } from './F4PrintPreviewModal';
import { ModalPortal } from './ModalPortal';

function accumulateViolationsByCode(
  records: BudayaViolationRecord[],
  targetSemester: '1 (Satu)' | '2 (Dua)',
  fallbackSem?: string
): BudayaViolationRecord[] {
  const map = new Map<string, BudayaViolationRecord>();

  records.forEach((v) => {
    const sem = normalizeSemesterLabel(v.semester, fallbackSem);
    if (sem !== targetSemester) return;

    const codeKey = v.kode.trim().toUpperCase();
    const dates =
      v.riwayatTanggal && v.riwayatTanggal.length > 0
        ? v.riwayatTanggal
        : [v.date];
    const count = Math.max(1, v.jumlahKali || 1);

    const existing = map.get(codeKey);
    if (!existing) {
      let resolvedKat = v.kategoriLabel || v.tingkatan;
      if (v.tingkatan === 'Ringan') {
        if (count >= 12) resolvedKat = 'Sedang 3';
        else if (count >= 8) resolvedKat = 'Sedang 2';
        else if (count >= 4) resolvedKat = 'Sedang 1';
      }
      map.set(codeKey, {
        ...v,
        kode: codeKey,
        semester: targetSemester,
        jumlahKali: count,
        kategoriLabel: resolvedKat,
        riwayatTanggal: [...dates],
      });
    } else {
      const newTotal = existing.jumlahKali + count;
      const mergedDates = Array.from(
        new Set([...(existing.riwayatTanggal || [existing.date]), ...dates])
      );
      let resolvedKat = existing.kategoriLabel;
      if (existing.tingkatan === 'Ringan') {
        if (newTotal >= 12) resolvedKat = 'Sedang 3';
        else if (newTotal >= 8) resolvedKat = 'Sedang 2';
        else if (newTotal >= 4) resolvedKat = 'Sedang 1';
      }
      map.set(codeKey, {
        ...existing,
        date: v.date > existing.date ? v.date : existing.date,
        jumlahKali: newTotal,
        kategoriLabel: resolvedKat,
        riwayatTanggal: mergedDates,
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => a.kode.localeCompare(b.kode));
}

export type BudayaSubTab = 'PENGHARGAAN' | 'PELANGGARAN' | 'RAPORT_BUDAYA' | 'BUKU_FLIP';

export interface BudayaSekolahViewProps {
  activeSubTab?: BudayaSubTab;
  onSelectSubTab?: (tab: BudayaSubTab) => void;
  openViolationModalTrigger?: number;
}

const AWARD_LEVELS: AwardLevel[] = [
  'Sekolah',
  'Kecamatan',
  'Kabupaten/Kota',
  'Provinsi',
  'YPI Al Azhar Se-Indonesia',
  'Nasional',
  'Internasional',
];

const JUARA_OPTIONS = [
  'Juara 1',
  'Juara 2',
  'Juara 3',
  'Harapan 1',
  'Harapan 2',
  'Harapan 3',
  'Medali Emas',
  'Medali Perak',
  'Medali Perunggu',
  'Tertib Budaya Sekolah',
  'Peringkat 1 Kelas',
  'Peringkat 2 Kelas',
  'Peringkat 3 Kelas',
  'Finalis / Partisipasi Aktif',
];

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

function formatIsoToPlaceDate(isoDate: string, currentPlaceDate: string): string {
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

function readCertificateFile(
  file: File,
  onDone: (dataUrl: string, fileName: string) => void
) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    const raw = ev.target?.result as string;
    if (!raw) return;
    if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1200 / Math.max(img.width, 1));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onDone(canvas.toDataURL('image/jpeg', 0.88), file.name);
        } else {
          onDone(raw, file.name);
        }
      };
      img.onerror = () => onDone(raw, file.name);
      img.src = raw;
    } else {
      onDone(raw, file.name);
    }
  };
  reader.readAsDataURL(file);
}

export const BudayaSekolahView: React.FC<BudayaSekolahViewProps> = ({
  activeSubTab,
  onSelectSubTab,
  openViolationModalTrigger,
}) => {
  const {
    currentUser,
    students,
    selectedStudentId,
    setSelectedStudentId,
    schoolSettings,
    updateSchoolSettings,
    budayaAwards,
    addBudayaAward,
    updateBudayaAward,
    deleteBudayaAward,
    violationCodes,
    upsertViolationCode,
    deleteViolationCode,
    budayaViolations,
    addBudayaViolation,
    updateBudayaViolation,
    deleteBudayaViolation,
    getHomeroomTeacherByClass,
  } = useApp();

  const isStudentRole = currentUser?.role === UserRole.MURID;

  const [activeTab, setActiveTab] = useState<BudayaSubTab>(activeSubTab || 'PENGHARGAAN');

  useEffect(() => {
    if (activeSubTab) {
      setActiveTab(activeSubTab);
    }
  }, [activeSubTab]);

  const handleTabClick = (tab: BudayaSubTab) => {
    setActiveTab(tab);
    if (onSelectSubTab) {
      onSelectSubTab(tab);
    }
  };
  const [jenjangFilter, setJenjangFilter] = useState<'ALL' | '7' | '8' | '9'>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [selectedSemester, setSelectedSemester] = useState<'1 (Satu)' | '2 (Dua)'>(() =>
    normalizeSemesterLabel(schoolSettings.semester)
  );
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const handleSelectSemester = (sem: '1 (Satu)' | '2 (Dua)') => {
    setSelectedSemester(sem);
    updateSchoolSettings({
      ...schoolSettings,
      semester: sem,
    });
  };

  // =========================================================================
  // STATE TAB 1: PENGHARGAAN & SERTIFIKAT
  // =========================================================================
  const [awardJenisLomba, setAwardJenisLomba] = useState<string>(
    'Tertib budaya sekolah selama semester 1'
  );
  const [awardJuara, setAwardJuara] = useState<string>('Juara 1');
  const [awardTingkat, setAwardTingkat] = useState<AwardLevel>('Kabupaten/Kota');
  const [awardPenyelenggara, setAwardPenyelenggara] = useState<
    'Internal Al Azhar' | 'Eksternal Al Azhar' | 'Budaya Sekolah'
  >('Eksternal Al Azhar');
  const [awardDate, setAwardDate] = useState<string>(getTodayIsoDate());
  const [awardDeskripsiRaport, setAwardDeskripsiRaport] = useState<string>(
    'Tertib budaya sekolah selama semester 1'
  );
  const [awardCertUrl, setAwardCertUrl] = useState<string | undefined>(undefined);
  const [awardCertName, setAwardCertName] = useState<string | undefined>(undefined);
  const [previewCertificate, setPreviewCertificate] = useState<{
    title: string;
    url: string;
    fileName?: string;
  } | null>(null);

  // =========================================================================
  // STATE TAB 2: PELANGGARAN BERDASARKAN KODE & MASTER KODE
  // =========================================================================
  const [selectedKode, setSelectedKode] = useState<string>('B1');
  const [violationSearch, setViolationSearch] = useState<string>('');
  const [aspectFilter, setAspectFilter] = useState<'ALL' | ViolationAspect>('ALL');
  const [customKodeInput, setCustomKodeInput] = useState<string>('B1');
  const [violationDeskripsi, setViolationDeskripsi] = useState<string>(
    'Terlambat datang ke sekolah (bel sekolah pukul 07.00 WIB).'
  );
  const [violationSeverity, setViolationSeverity] = useState<ViolationSeverity>('Ringan');
  const [violationKategoriLabel, setViolationKategoriLabel] = useState<string>('Ringan');
  const [violationJumlahKali, setViolationJumlahKali] = useState<number>(1);
  const [violationDate, setViolationDate] = useState<string>(getTodayIsoDate());
  const [violationCatatan, setViolationCatatan] = useState<string>(
    'Menulis artikel tentang pentingnya disiplin sebanyak 1 halaman folio.'
  );

  // Master Code Editor Modal/Panel
  const [showCodeMasterEditor, setShowCodeMasterEditor] = useState<boolean>(false);
  const [newMasterKode, setNewMasterKode] = useState<string>('');
  const [newMasterAspek, setNewMasterAspek] = useState<ViolationAspect>('Kedisiplinan');
  const [newMasterJenis, setNewMasterJenis] = useState<string>('');
  const [newMasterTingkatan, setNewMasterTingkatan] = useState<ViolationSeverity>('Ringan');
  const [newMasterKategoriDetail, setNewMasterKategoriDetail] = useState<string>('Ringan');
  const [newMasterKonsekuensi, setNewMasterKonsekuensi] = useState<string>('');

  // =========================================================================
  // STATE TAB 3: RAPORT BUDAYA SEKOLAH SETTINGS
  // =========================================================================
  const [showRaportSettingsPanel, setShowRaportSettingsPanel] = useState<boolean>(false);

  // State Grafik Pelanggaran (Recharts) di Menu Budaya Sekolah -> Pelanggaran
  const [violationChartScope, setViolationChartScope] = useState<'CLASS_SCHOOL' | 'STUDENT'>(
    'CLASS_SCHOOL'
  );
  const [violationChartMode, setViolationChartMode] = useState<
    'SEMESTER_COMPARE' | 'PERIOD_TREND'
  >('SEMESTER_COMPARE');
  const [chartStartDate, setChartStartDate] = useState<string>('');
  const [chartEndDate, setChartEndDate] = useState<string>('');
  const [isGeneratingBudayaPdf, setIsGeneratingBudayaPdf] = useState<boolean>(false);
  const [isViolationInputModalOpen, setIsViolationInputModalOpen] = useState<boolean>(false);
  const [keepViolationModalOpen, setKeepViolationModalOpen] = useState<boolean>(false);

  const [modalSelectedStudentId, setModalSelectedStudentId] = useState<string>('');

  // Trigger from navbar or external buttons to open violation modal
  useEffect(() => {
    if (openViolationModalTrigger && openViolationModalTrigger > 0) {
      const targetId = selectedStudentId || activeStudent?.id || students[0]?.id || 'std-1';
      setModalSelectedStudentId(targetId);
      setIsViolationInputModalOpen(true);
    }
  }, [openViolationModalTrigger]);

  const [modalStudentKelasFilter, setModalStudentKelasFilter] = useState<string>('ALL');
  const [modalStudentSearch, setModalStudentSearch] = useState<string>('');

  // For Murid role in general view, lock activeStudent to the logged-in student's own account
  const activeStudent =
    (isStudentRole && currentUser?.studentId
      ? students.find((s) => s.id === currentUser.studentId)
      : undefined) ||
    students.find((s) => s.id === selectedStudentId) ||
    students[0];

  // Specific student being managed in the violation modal (can be ANY student chosen by the teacher)
  const modalActiveStudent =
    students.find((s) => s.id === modalSelectedStudentId) ||
    students.find((s) => s.id === selectedStudentId) ||
    activeStudent ||
    students[0];

  const visibleClasses = ALL_CLASSES.filter((k) =>
    jenjangFilter === 'ALL' ? true : k.startsWith(jenjangFilter)
  );

  const filteredStudents = isStudentRole
    ? [activeStudent]
    : students
        .filter((s) => {
          const matchJenjang =
            jenjangFilter === 'ALL' ? true : s.kelas.startsWith(jenjangFilter);
          const matchClass = classFilter === 'ALL' ? true : s.kelas === classFilter;
          return matchJenjang && matchClass;
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));

  const violationCountByStudent = useMemo(() => {
    const map = new Map<string, number>();
    budayaViolations.forEach((v) => {
      const sem = normalizeSemesterLabel(v.semester, schoolSettings.semester);
      if (sem === selectedSemester) {
        map.set(v.studentId, (map.get(v.studentId) || 0) + (v.jumlahKali || 1));
      }
    });
    return map;
  }, [budayaViolations, selectedSemester, schoolSettings.semester]);

  // Modal filtered students: Always filters across all students so teacher can find any child by class/name
  const modalFilteredStudents = useMemo(() => {
    return students.filter((s) => {
      const sKelas = s.kelas || '';
      const matchKelas =
        modalStudentKelasFilter === 'ALL'
          ? true
          : modalStudentKelasFilter.startsWith('JENJANG_')
          ? sKelas.startsWith(modalStudentKelasFilter.replace('JENJANG_', ''))
          : sKelas === modalStudentKelasFilter ||
            normalizeClassName(sKelas) === modalStudentKelasFilter;

      const q = modalStudentSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.nis && s.nis.toLowerCase().includes(q)) ||
        (s.nisn && s.nisn.toLowerCase().includes(q)) ||
        sKelas.toLowerCase().includes(q);

      return matchKelas && matchSearch;
    });
  }, [students, modalStudentKelasFilter, modalStudentSearch]);

  // Violations & accumulations for the student selected in the modal
  const modalActiveStudentViolations = useMemo(() => {
    const raw = budayaViolations.filter((v) => v.studentId === modalActiveStudent.id);
    return accumulateViolationsByCode(raw, selectedSemester, schoolSettings.semester);
  }, [budayaViolations, modalActiveStudent.id, selectedSemester, schoolSettings.semester]);

  const modalCurrentCodeAccumulatedItem = useMemo(() => {
    return modalActiveStudentViolations.find(
      (v) => v.kode.toUpperCase() === customKodeInput.trim().toUpperCase()
    );
  }, [modalActiveStudentViolations, customKodeInput]);

  const modalTotalRingan = useMemo(() => {
    return modalActiveStudentViolations
      .filter((v) => v.tingkatan === 'Ringan')
      .reduce((acc, v) => acc + v.jumlahKali, 0);
  }, [modalActiveStudentViolations]);

  const modalTotalSedang = useMemo(() => {
    return modalActiveStudentViolations
      .filter((v) => v.tingkatan === 'Sedang')
      .reduce((acc, v) => acc + v.jumlahKali, 0);
  }, [modalActiveStudentViolations]);

  const modalTotalBerat = useMemo(() => {
    return modalActiveStudentViolations
      .filter((v) => v.tingkatan === 'Berat')
      .reduce((acc, v) => acc + v.jumlahKali, 0);
  }, [modalActiveStudentViolations]);

  const studentAwards = budayaAwards.filter((a) => a.studentId === activeStudent.id);
  const rawStudentViolations = budayaViolations.filter(
    (v) => v.studentId === activeStudent.id
  );

  // Akumulasi pelanggaran per semester sesuai kode pelanggaran untuk murid aktif
  const studentViolations = accumulateViolationsByCode(
    rawStudentViolations,
    selectedSemester,
    schoolSettings.semester
  );
  const studentSem1Violations = accumulateViolationsByCode(
    rawStudentViolations,
    '1 (Satu)',
    schoolSettings.semester
  );
  const studentSem2Violations = accumulateViolationsByCode(
    rawStudentViolations,
    '2 (Dua)',
    schoolSettings.semester
  );

  const totalSem1Kali = studentSem1Violations.reduce((acc, v) => acc + v.jumlahKali, 0);
  const totalSem2Kali = studentSem2Violations.reduce((acc, v) => acc + v.jumlahKali, 0);

  // Cek apakah kode yang sedang dipilih di form sudah pernah dicatat pada semester ini
  const currentCodeAccumulatedItem = studentViolations.find(
    (v) => v.kode.toUpperCase() === customKodeInput.trim().toUpperCase()
  );

  // State untuk Fitur Rekap Pelanggaran Satu Pekan & Per Bulan (Semua Kelas & Semua Jenis Pelanggaran)
  const [recapPeriodMode, setRecapPeriodMode] = useState<'PEKAN' | 'BULAN'>('PEKAN');
  const [recapWeekStart, setRecapWeekStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [recapWeekEnd, setRecapWeekEnd] = useState<string>(() => getTodayIsoDate());
  const [recapMonth, setRecapMonth] = useState<string>(() =>
    getTodayIsoDate().slice(0, 7)
  );
  const [recapAspekFilter, setRecapAspekFilter] = useState<string>('ALL');
  const [recapKelasFilter, setRecapKelasFilter] = useState<string>('ALL');
  const [recapShowEmptyTypes, setRecapShowEmptyTypes] = useState<boolean>(false);
  const [recapShowEmptyClasses, setRecapShowEmptyClasses] = useState<boolean>(true);
  const [recapSearch, setRecapSearch] = useState<string>('');

  const shiftRecapWeek = (deltaDays: number) => {
    const startObj = new Date(`${recapWeekStart}T00:00:00`);
    const endObj = new Date(`${recapWeekEnd}T00:00:00`);
    if (isNaN(startObj.getTime()) || isNaN(endObj.getTime())) return;
    startObj.setDate(startObj.getDate() + deltaDays);
    endObj.setDate(endObj.getDate() + deltaDays);
    const fmt = (dt: Date) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
    setRecapWeekStart(fmt(startObj));
    setRecapWeekEnd(fmt(endObj));
  };

  const resetRecapToThisWeek = () => {
    const endObj = new Date();
    const startObj = new Date();
    startObj.setDate(endObj.getDate() - 6);
    const fmt = (dt: Date) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
    setRecapWeekStart(fmt(startObj));
    setRecapWeekEnd(fmt(endObj));
  };

  // Rekap akumulasi per kode pelanggaran untuk seluruh murid pada kelas/jenjang terpilih di semester aktif
  const filteredStudentIds = new Set(filteredStudents.map((s) => s.id));
  const classSemesterCodeSummary = (() => {
    const codeMap = new Map<
      string,
      {
        kode: string;
        deskripsi: string;
        tingkatan: ViolationSeverity;
        totalKali: number;
        studentIds: Set<string>;
        offenders: Map<
          string,
          {
            studentId: string;
            name: string;
            kelas: string;
            jumlahKali: number;
            dates: string[];
          }
        >;
      }
    >();

    budayaViolations.forEach((v) => {
      if (!filteredStudentIds.has(v.studentId)) return;
      const sem = normalizeSemesterLabel(v.semester, schoolSettings.semester);
      if (sem !== selectedSemester) return;
      const codeKey = v.kode.trim().toUpperCase();
      const stu = students.find((s) => s.id === v.studentId);
      const stuName = stu?.name || v.studentId;
      const stuKelas = stu?.kelas || '-';
      const kali = Math.max(1, v.jumlahKali || 1);
      const dates =
        v.riwayatTanggal && v.riwayatTanggal.length > 0
          ? v.riwayatTanggal
          : [v.date];

      let curr = codeMap.get(codeKey);
      if (!curr) {
        curr = {
          kode: codeKey,
          deskripsi: v.deskripsi,
          tingkatan: v.tingkatan,
          totalKali: 0,
          studentIds: new Set(),
          offenders: new Map(),
        };
        codeMap.set(codeKey, curr);
      }
      curr.totalKali += kali;
      curr.studentIds.add(v.studentId);
      const prevOff = curr.offenders.get(v.studentId);
      if (!prevOff) {
        curr.offenders.set(v.studentId, {
          studentId: v.studentId,
          name: stuName,
          kelas: stuKelas,
          jumlahKali: kali,
          dates: [...dates],
        });
      } else {
        prevOff.jumlahKali += kali;
        dates.forEach((d) => {
          if (!prevOff.dates.includes(d)) prevOff.dates.push(d);
        });
      }
    });

    return Array.from(codeMap.values()).sort((a, b) => b.totalKali - a.totalKali);
  })();

  // =========================================================================
  // REKAP PELANGGARAN SATU PEKAN & PER BULAN (SEMUA KELAS & SEMUA JENIS PELANGGARAN)
  // =========================================================================
  const availableViolationMonths = Array.from(
    new Set<string>([
      getTodayIsoDate().slice(0, 7),
      ...budayaViolations.flatMap((v) => {
        const dts =
          v.riwayatTanggal && v.riwayatTanggal.length > 0
            ? v.riwayatTanggal
            : [v.date];
        return dts.map((d) => (d || '').slice(0, 7)).filter((m) => m.length === 7);
      }),
    ])
  ).sort((a, b) => b.localeCompare(a));

  const formatMonthLabel = (yyyyMm: string) => {
    const [yyyy, mm] = (yyyyMm || '').split('-');
    const monthIdx = Math.max(0, Math.min(11, parseInt(mm || '1', 10) - 1));
    return `${INDONESIAN_MONTHS[monthIdx]} ${yyyy || ''}`;
  };

  const periodMatchedOccurrences = (() => {
    const items: Array<{
      violationId: string;
      studentId: string;
      studentName: string;
      kelas: string;
      nis: string;
      kode: string;
      aspek: string;
      deskripsi: string;
      tingkatan: ViolationSeverity;
      kategoriLabel: string;
      matchingDates: string[];
      kaliInPeriod: number;
      catatanTindakLanjut?: string;
    }> = [];

    budayaViolations.forEach((v) => {
      const stu = students.find((s) => s.id === v.studentId);
      if (!stu) return;
      if (recapKelasFilter !== 'ALL' && stu.kelas !== recapKelasFilter) return;

      const codeUpper = v.kode.trim().toUpperCase();
      const master = violationCodes.find(
        (m) => m.kode.trim().toUpperCase() === codeUpper
      );
      const aspek = master?.aspek || 'Lainnya';
      if (recapAspekFilter !== 'ALL' && aspek !== recapAspekFilter) return;

      const rawDates =
        v.riwayatTanggal && v.riwayatTanggal.length > 0
          ? v.riwayatTanggal
          : [v.date];

      const matchingDates = rawDates.filter((dt) => {
        if (!dt) return false;
        if (recapPeriodMode === 'PEKAN') {
          if (recapWeekStart && dt < recapWeekStart) return false;
          if (recapWeekEnd && dt > recapWeekEnd) return false;
          return true;
        } else {
          return dt.startsWith(recapMonth);
        }
      });

      if (matchingDates.length === 0) return;

      const q = recapSearch.trim().toLowerCase();
      if (
        q &&
        !stu.name.toLowerCase().includes(q) &&
        !stu.kelas.toLowerCase().includes(q) &&
        !codeUpper.toLowerCase().includes(q) &&
        !v.deskripsi.toLowerCase().includes(q) &&
        !aspek.toLowerCase().includes(q)
      ) {
        return;
      }

      const kaliInPeriod =
        v.riwayatTanggal && v.riwayatTanggal.length > 1
          ? matchingDates.length
          : Math.max(1, matchingDates.length);

      items.push({
        violationId: v.id,
        studentId: stu.id,
        studentName: stu.name,
        kelas: stu.kelas,
        nis: stu.nis,
        kode: codeUpper,
        aspek,
        deskripsi: v.deskripsi || master?.jenisPelanggaran || '',
        tingkatan: v.tingkatan,
        kategoriLabel: v.kategoriLabel,
        matchingDates,
        kaliInPeriod,
        catatanTindakLanjut: v.catatanTindakLanjut,
      });
    });

    return items;
  })();

  // 1) Rekap Semua Jenis Pelanggaran (Muncul Nama-Nama Anak Melanggar)
  const recapByViolationType = (() => {
    const map = new Map<
      string,
      {
        kode: string;
        aspek: string;
        deskripsi: string;
        tingkatan: ViolationSeverity;
        totalKali: number;
        offenders: Array<{
          studentId: string;
          studentName: string;
          kelas: string;
          nis: string;
          kali: number;
          dates: string[];
        }>;
      }
    >();

    violationCodes.forEach((mc) => {
      if (recapAspekFilter !== 'ALL' && mc.aspek !== recapAspekFilter) return;
      const codeKey = mc.kode.trim().toUpperCase();
      if (recapShowEmptyTypes) {
        map.set(codeKey, {
          kode: codeKey,
          aspek: mc.aspek,
          deskripsi: mc.jenisPelanggaran,
          tingkatan: mc.tingkatan,
          totalKali: 0,
          offenders: [],
        });
      }
    });

    periodMatchedOccurrences.forEach((occ) => {
      let entry = map.get(occ.kode);
      if (!entry) {
        entry = {
          kode: occ.kode,
          aspek: occ.aspek,
          deskripsi: occ.deskripsi,
          tingkatan: occ.tingkatan,
          totalKali: 0,
          offenders: [],
        };
        map.set(occ.kode, entry);
      }
      entry.totalKali += occ.kaliInPeriod;
      const existingOffender = entry.offenders.find(
        (o) => o.studentId === occ.studentId
      );
      if (!existingOffender) {
        entry.offenders.push({
          studentId: occ.studentId,
          studentName: occ.studentName,
          kelas: occ.kelas,
          nis: occ.nis,
          kali: occ.kaliInPeriod,
          dates: [...occ.matchingDates],
        });
      } else {
        existingOffender.kali += occ.kaliInPeriod;
        occ.matchingDates.forEach((dt) => {
          if (!existingOffender.dates.includes(dt)) existingOffender.dates.push(dt);
        });
      }
    });

    const list = Array.from(map.values());
    return list.sort((a, b) => {
      if (b.totalKali !== a.totalKali) return b.totalKali - a.totalKali;
      return a.kode.localeCompare(b.kode, undefined, { numeric: true });
    });
  })();

  // 2) Rekap Semua Kelas (7A s.d. 9E — Muncul Nama-Nama Anak Melanggar & Jenis Pelanggarannya)
  const recapByClassAll = (() => {
    const targetClasses =
      recapKelasFilter === 'ALL'
        ? ALL_CLASSES
        : ALL_CLASSES.filter((c) => c === recapKelasFilter);

    const rows = targetClasses.map((kls) => {
      const homeroom = getHomeroomTeacherByClass(kls);
      const classOccurrences = periodMatchedOccurrences.filter(
        (o) => o.kelas === kls
      );

      const studentMap = new Map<
        string,
        {
          studentId: string;
          studentName: string;
          kelas: string;
          nis: string;
          totalKali: number;
          violations: Array<{
            kode: string;
            deskripsi: string;
            tingkatan: ViolationSeverity;
            kali: number;
            dates: string[];
          }>;
        }
      >();

      let ringan = 0;
      let sedang = 0;
      let berat = 0;

      classOccurrences.forEach((occ) => {
        if (occ.tingkatan === 'Ringan') ringan += occ.kaliInPeriod;
        else if (occ.tingkatan === 'Sedang') sedang += occ.kaliInPeriod;
        else berat += occ.kaliInPeriod;

        let stuEntry = studentMap.get(occ.studentId);
        if (!stuEntry) {
          stuEntry = {
            studentId: occ.studentId,
            studentName: occ.studentName,
            kelas: occ.kelas,
            nis: occ.nis,
            totalKali: 0,
            violations: [],
          };
          studentMap.set(occ.studentId, stuEntry);
        }
        stuEntry.totalKali += occ.kaliInPeriod;
        const existingVio = stuEntry.violations.find((v) => v.kode === occ.kode);
        if (!existingVio) {
          stuEntry.violations.push({
            kode: occ.kode,
            deskripsi: occ.deskripsi,
            tingkatan: occ.tingkatan,
            kali: occ.kaliInPeriod,
            dates: [...occ.matchingDates],
          });
        } else {
          existingVio.kali += occ.kaliInPeriod;
          occ.matchingDates.forEach((dt) => {
            if (!existingVio.dates.includes(dt)) existingVio.dates.push(dt);
          });
        }
      });

      const offenders = Array.from(studentMap.values()).sort(
        (a, b) => b.totalKali - a.totalKali
      );

      return {
        kelas: kls,
        waliKelas: homeroom?.name || '-',
        totalStudentsInClass: students.filter((s) => s.kelas === kls).length,
        offendingStudentCount: offenders.length,
        totalKali: ringan + sedang + berat,
        ringan,
        sedang,
        berat,
        offenders,
      };
    });

    return recapShowEmptyClasses
      ? rows
      : rows.filter((r) => r.offendingStudentCount > 0);
  })();

  const totalPeriodViolationsKali = periodMatchedOccurrences.reduce(
    (acc, o) => acc + o.kaliInPeriod,
    0
  );
  const totalPeriodOffendingStudents = new Set(
    periodMatchedOccurrences.map((o) => o.studentId)
  ).size;
  const totalPeriodOffendingClasses = new Set(
    periodMatchedOccurrences.map((o) => o.kelas)
  ).size;

  const handleExportRecapPekanBulanCsv = () => {
    const periodLabel =
      recapPeriodMode === 'PEKAN'
        ? `Pekan_${recapWeekStart}_sd_${recapWeekEnd}`
        : `Bulan_${recapMonth}`;

    const headers = [
      'No',
      'Periode Rekap',
      'Kelas',
      'Wali Kelas',
      'Nama Anak Melanggar',
      'NIS',
      'Kode Pelanggaran',
      'Aspek',
      'Jenis Pelanggaran',
      'Tingkatan',
      'Frekuensi (Kali)',
      'Tanggal Kejadian',
      'Tindak Lanjut / Sanksi',
    ];

    const csvRows = periodMatchedOccurrences.map((occ, idx) => {
      const wk = getHomeroomTeacherByClass(occ.kelas)?.name || '-';
      const esc = (val: string | number) =>
        `"${String(val ?? '').replace(/"/g, '""')}"`;
      return [
        idx + 1,
        esc(
          recapPeriodMode === 'PEKAN'
            ? `1 Pekan (${recapWeekStart} s.d. ${recapWeekEnd})`
            : `Bulan ${formatMonthLabel(recapMonth)}`
        ),
        esc(occ.kelas),
        esc(wk),
        esc(occ.studentName),
        esc(occ.nis),
        esc(occ.kode),
        esc(occ.aspek),
        esc(occ.deskripsi),
        esc(occ.tingkatan),
        occ.kaliInPeriod,
        esc(occ.matchingDates.join(', ')),
        esc(occ.catatanTindakLanjut || '-'),
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap_Pelanggaran_${periodLabel}_Semua_Kelas.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerBanner(
      `File CSV Rekap Pelanggaran (${periodLabel}) berhasil diunduh!`
    );
  };

  // Compute total violation statistics for active student in active semester
  const totalRinganKali = studentViolations
    .filter((v) => v.tingkatan === 'Ringan')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const totalSedangKali = studentViolations
    .filter((v) => v.tingkatan === 'Sedang')
    .reduce((acc, v) => acc + v.jumlahKali, 0);
  const totalBeratKali = studentViolations
    .filter((v) => v.tingkatan === 'Berat')
    .reduce((acc, v) => acc + v.jumlahKali, 0);

  // =========================================================================
  // RECHARTS DATA: GRAFIK PELANGGARAN (GURU/ADMIN VS GRAFIK PRIBADI MURID SESUAI AKUN)
  // DENGAN FILTER RENTANG TANGGAL (START DATE - END DATE)
  // =========================================================================
  // Jika login sebagai Murid, paksa hanya menampilkan data pribadi murid sesuai akun login
  const rawScopedChartViolations = isStudentRole
    ? rawStudentViolations
    : violationChartScope === 'STUDENT'
    ? rawStudentViolations
    : budayaViolations.filter((v) => filteredStudentIds.has(v.studentId));

  const isChartDateRangeActive = Boolean(chartStartDate || chartEndDate);

  const scopedChartViolations: BudayaViolationRecord[] = rawScopedChartViolations
    .map((v) => {
      if (!chartStartDate && !chartEndDate) return v;

      const dates =
        v.riwayatTanggal && v.riwayatTanggal.length > 0
          ? v.riwayatTanggal
          : [v.date];

      const matchingDates = dates.filter((dt) => {
        if (chartStartDate && dt < chartStartDate) return false;
        if (chartEndDate && dt > chartEndDate) return false;
        return true;
      });

      if (matchingDates.length === 0) return null;

      const resolvedCount =
        v.riwayatTanggal && v.riwayatTanggal.length > 1
          ? matchingDates.length
          : Math.max(1, v.jumlahKali || 1);

      return {
        ...v,
        date: matchingDates[matchingDates.length - 1] || v.date,
        jumlahKali: resolvedCount,
        riwayatTanggal: matchingDates,
      };
    })
    .filter((v): v is BudayaViolationRecord => v !== null);

  const chartSem1Violations = scopedChartViolations.filter(
    (v) => normalizeSemesterLabel(v.semester, schoolSettings.semester) === '1 (Satu)'
  );
  const chartSem2Violations = scopedChartViolations.filter(
    (v) => normalizeSemesterLabel(v.semester, schoolSettings.semester) === '2 (Dua)'
  );

  const sumChartSeverity = (
    list: BudayaViolationRecord[],
    sev: 'Ringan' | 'Sedang' | 'Berat'
  ) =>
    list
      .filter((v) => v.tingkatan === sev)
      .reduce((acc, v) => acc + Math.max(1, v.jumlahKali || 1), 0);

  const chartSem1Ringan = sumChartSeverity(chartSem1Violations, 'Ringan');
  const chartSem1Sedang = sumChartSeverity(chartSem1Violations, 'Sedang');
  const chartSem1Berat = sumChartSeverity(chartSem1Violations, 'Berat');
  const chartSem1Total = chartSem1Ringan + chartSem1Sedang + chartSem1Berat;

  const chartSem2Ringan = sumChartSeverity(chartSem2Violations, 'Ringan');
  const chartSem2Sedang = sumChartSeverity(chartSem2Violations, 'Sedang');
  const chartSem2Berat = sumChartSeverity(chartSem2Violations, 'Berat');
  const chartSem2Total = chartSem2Ringan + chartSem2Sedang + chartSem2Berat;

  const chartSemesterDelta = chartSem2Total - chartSem1Total;

  const semesterComparisonChartData = [
    {
      semester: 'Semester 1 (Ganjil)',
      Ringan: chartSem1Ringan,
      Sedang: chartSem1Sedang,
      Berat: chartSem1Berat,
      TotalAkumulasi: chartSem1Total,
    },
    {
      semester: 'Semester 2 (Genap)',
      Ringan: chartSem2Ringan,
      Sedang: chartSem2Sedang,
      Berat: chartSem2Berat,
      TotalAkumulasi: chartSem2Total,
    },
  ];

  const periodBuckets = [
    { id: 'P1', label: 'Jul–Agu (Sem 1)', sem: '1 (Satu)', months: ['07', '08'] },
    { id: 'P2', label: 'Sep–Okt (Sem 1)', sem: '1 (Satu)', months: ['09', '10'] },
    { id: 'P3', label: 'Nov–Des (Sem 1)', sem: '1 (Satu)', months: ['11', '12'] },
    { id: 'P4', label: 'Jan–Feb (Sem 2)', sem: '2 (Dua)', months: ['01', '02'] },
    { id: 'P5', label: 'Mar–Apr (Sem 2)', sem: '2 (Dua)', months: ['03', '04'] },
    { id: 'P6', label: 'Mei–Jun (Sem 2)', sem: '2 (Dua)', months: ['05', '06'] },
  ];

  let runningChartSem1 = 0;
  let runningChartSem2 = 0;
  const semesterPeriodTrendChartData = periodBuckets.map((bucket) => {
    const matching = scopedChartViolations.filter((v) => {
      const sem = normalizeSemesterLabel(v.semester, schoolSettings.semester);
      if (sem !== bucket.sem) return false;
      const monthPart = (v.date || '').split('-')[1] || '';
      if (bucket.months.includes(monthPart)) return true;
      if (
        bucket.id === 'P2' &&
        sem === '1 (Satu)' &&
        !['07', '08', '09', '10', '11', '12'].includes(monthPart)
      ) {
        return true;
      }
      if (
        bucket.id === 'P5' &&
        sem === '2 (Dua)' &&
        !['01', '02', '03', '04', '05', '06'].includes(monthPart)
      ) {
        return true;
      }
      return false;
    });

    const pRingan = sumChartSeverity(matching, 'Ringan');
    const pSedang = sumChartSeverity(matching, 'Sedang');
    const pBerat = sumChartSeverity(matching, 'Berat');
    const pJumlah = pRingan + pSedang + pBerat;

    if (bucket.sem === '1 (Satu)') {
      runningChartSem1 += pJumlah;
    } else {
      runningChartSem2 += pJumlah;
    }

    return {
      semester: bucket.label,
      Ringan: pRingan,
      Sedang: pSedang,
      Berat: pBerat,
      TotalAkumulasi: bucket.sem === '1 (Satu)' ? runningChartSem1 : runningChartSem2,
    };
  });

  const violationByCodeChartData = (() => {
    const map = new Map<
      string,
      {
        kode: string;
        deskripsi: string;
        Semester1: number;
        Semester2: number;
        Total: number;
      }
    >();

    scopedChartViolations.forEach((v) => {
      const code = v.kode.trim().toUpperCase();
      const sem = normalizeSemesterLabel(v.semester, schoolSettings.semester);
      const count = Math.max(1, v.jumlahKali || 1);
      const existing = map.get(code) || {
        kode: code,
        deskripsi: v.deskripsi,
        Semester1: 0,
        Semester2: 0,
        Total: 0,
      };
      if (sem === '1 (Satu)') {
        existing.Semester1 += count;
      } else {
        existing.Semester2 += count;
      }
      existing.Total = existing.Semester1 + existing.Semester2;
      map.set(code, existing);
    });

    const list = Array.from(map.values()).sort((a, b) => b.Total - a.Total);
    if (list.length === 0) {
      return [
        {
          kode: 'Nihil',
          deskripsi: 'Tidak ada catatan pelanggaran',
          Semester1: 0,
          Semester2: 0,
          Total: 0,
        },
      ];
    }
    return list;
  })();

  const triggerBanner = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 3500);
  };

  const handleSelectClassFilter = (kelas: string) => {
    setClassFilter(kelas);
    if (kelas !== 'ALL') {
      if (jenjangFilter !== 'ALL' && !kelas.startsWith(jenjangFilter)) {
        setJenjangFilter('ALL');
      }
      const first = students.find((s) => s.kelas === kelas);
      if (first) setSelectedStudentId(first.id);
    }
  };

  const handleSelectChartClassFilter = (kelas: string) => {
    setViolationChartScope('CLASS_SCHOOL');
    handleSelectClassFilter(kelas);
  };

  const handleSelectJenjangFilter = (jenjang: 'ALL' | '7' | '8' | '9') => {
    setJenjangFilter(jenjang);
    setClassFilter('ALL');
    if (jenjang !== 'ALL') {
      const first = students.find((s) => s.kelas.startsWith(jenjang));
      if (first) setSelectedStudentId(first.id);
    }
  };

  // Auto-sync Deskripsi Raport when Jenis Lomba, Juara, or Tingkat changes
  const updateAutoAwardDescription = (
    lomba: string,
    juara: string,
    tingkat: AwardLevel
  ) => {
    if (
      lomba.toLowerCase().includes('tertib budaya') ||
      lomba.toLowerCase().includes('peringkat')
    ) {
      setAwardDeskripsiRaport(lomba);
    } else {
      setAwardDeskripsiRaport(`${juara} ${lomba} Tingkat ${tingkat}`);
    }
  };

  // Handle adding a new Penghargaan
  const handleAddAwardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!awardJenisLomba.trim()) return;

    addBudayaAward({
      studentId: activeStudent.id,
      date: awardDate,
      jenisLomba: awardJenisLomba.trim(),
      juara: awardJuara,
      tingkat: awardTingkat,
      kategoriPenyelenggara: awardPenyelenggara,
      deskripsiRaport:
        awardDeskripsiRaport.trim() ||
        `${awardJuara} ${awardJenisLomba.trim()} Tingkat ${awardTingkat}`,
      certificateDataUrl: awardCertUrl,
      certificateFileName: awardCertName,
      createdBy:
        currentUser?.name ||
        schoolSettings.budayaCoordinatorName ||
        'Wiswaskito Nugroho, S.Pd.',
    });

    setAwardCertUrl(undefined);
    setAwardCertName(undefined);
    triggerBanner(
      `Penghargaan "${awardDeskripsiRaport || awardJenisLomba}" untuk ${
        activeStudent.name
      } berhasil disimpan dan ditambahkan ke Raport Budaya Sekolah!`
    );
  };

  // Handle selecting a Master Violation Code
  const handleSelectViolationCode = (kode: string) => {
    setSelectedKode(kode);
    setCustomKodeInput(kode);
    const found = violationCodes.find(
      (c) => c.kode.toUpperCase() === kode.toUpperCase()
    );
    if (found) {
      setViolationDeskripsi(found.jenisPelanggaran);
      setViolationSeverity(found.tingkatan);
      setViolationKategoriLabel(found.kategoriDetail);
      setViolationCatatan(found.konsekuensi || '');
    }
  };

  // Handle adding a Pelanggaran record
  const handleAddViolationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customKodeInput.trim() || !violationDeskripsi.trim()) return;

    const cleanKode = customKodeInput.trim().toUpperCase();

    // Also ensure this code exists in Master Violation Codes so user's custom codes are saved!
    const existsInMaster = violationCodes.some(
      (c) => c.kode.toUpperCase() === cleanKode
    );
    if (!existsInMaster) {
      upsertViolationCode({
        kode: cleanKode,
        aspek: 'Lainnya',
        jenisPelanggaran: violationDeskripsi.trim(),
        tingkatan: violationSeverity,
        kategoriDetail: violationKategoriLabel || violationSeverity,
        konsekuensi: violationCatatan,
      });
    }

    const previousCodeCount = modalCurrentCodeAccumulatedItem
      ? modalCurrentCodeAccumulatedItem.jumlahKali
      : 0;
    const newAccumulatedTotal =
      previousCodeCount + Math.max(1, violationJumlahKali);

    addBudayaViolation({
      studentId: modalActiveStudent.id,
      date: violationDate,
      semester: selectedSemester,
      kode: cleanKode,
      deskripsi: violationDeskripsi.trim(),
      tingkatan: violationSeverity,
      kategoriLabel: violationKategoriLabel || violationSeverity,
      jumlahKali: Math.max(1, violationJumlahKali),
      catatanTindakLanjut: violationCatatan,
      createdBy:
        currentUser?.name ||
        schoolSettings.budayaCoordinatorName ||
        'Wiswaskito Nugroho, S.Pd.',
    });

    triggerBanner(
      previousCodeCount > 0
        ? `Pelanggaran Kode ${cleanKode} pada Semester ${selectedSemester} diakumulasikan: ${previousCodeCount}x + ${violationJumlahKali}x = Total ${newAccumulatedTotal}x untuk ${modalActiveStudent.name}.`
        : `Pelanggaran Kode ${cleanKode} (${violationSeverity} · ${violationJumlahKali}x) pada Semester ${selectedSemester} untuk ${modalActiveStudent.name} berhasil dicatat.`
    );

    if (!keepViolationModalOpen) {
      setIsViolationInputModalOpen(false);
    }
  };

  const handleOpenViolationModalForStudent = (studentId?: string) => {
    const targetId = studentId || selectedStudentId || activeStudent?.id || students[0]?.id || 'std-1';
    setModalSelectedStudentId(targetId);
    setSelectedStudentId(targetId);
    setViolationJumlahKali(1);
    setIsViolationInputModalOpen(true);
  };

  const handleAdjustAccumulatedViolation = (
    item: BudayaViolationRecord,
    delta: number
  ) => {
    const nextCount = item.jumlahKali + delta;
    if (nextCount <= 0) {
      deleteBudayaViolation(item.id);
      triggerBanner(
        `Akumulasi pelanggaran Kode ${item.kode} (Semester ${selectedSemester}) telah dihapus.`
      );
      return;
    }

    let resolvedKategori = item.kategoriLabel;
    if (item.tingkatan === 'Ringan') {
      if (nextCount >= 12) resolvedKategori = 'Sedang 3';
      else if (nextCount >= 8) resolvedKategori = 'Sedang 2';
      else if (nextCount >= 4) resolvedKategori = 'Sedang 1';
      else resolvedKategori = 'Ringan';
    }

    const updatedDates =
      delta > 0
        ? [...(item.riwayatTanggal || [item.date]), getTodayIsoDate()]
        : item.riwayatTanggal || [item.date];

    updateBudayaViolation({
      ...item,
      semester: selectedSemester,
      jumlahKali: nextCount,
      kategoriLabel: resolvedKategori,
      riwayatTanggal: updatedDates,
      date: delta > 0 ? getTodayIsoDate() : item.date,
    });

    triggerBanner(
      `Total akumulasi Kode ${item.kode} (Semester ${selectedSemester}) diperbarui menjadi ${nextCount}x.`
    );
  };

  // Handle saving new/edited Master Violation Code
  const handleSaveMasterCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMasterKode.trim() || !newMasterJenis.trim()) return;
    const kodeUpper = newMasterKode.trim().toUpperCase();
    upsertViolationCode({
      kode: kodeUpper,
      aspek: newMasterAspek,
      jenisPelanggaran: newMasterJenis.trim(),
      tingkatan: newMasterTingkatan,
      kategoriDetail: newMasterKategoriDetail.trim() || newMasterTingkatan,
      konsekuensi: newMasterKonsekuensi.trim(),
    });
    handleSelectViolationCode(kodeUpper);
    setNewMasterKode('');
    setNewMasterJenis('');
    setNewMasterKonsekuensi('');
    triggerBanner(
      `Master Kode Pelanggaran "${kodeUpper}" berhasil disimpan ke database Budaya Sekolah!`
    );
  };

  // Filter master codes in selector
  const filteredMasterCodes = violationCodes.filter((c) => {
    const matchAspect = aspectFilter === 'ALL' ? true : c.aspek === aspectFilter;
    const q = violationSearch.trim().toLowerCase();
    const matchQuery =
      !q ||
      c.kode.toLowerCase().includes(q) ||
      c.jenisPelanggaran.toLowerCase().includes(q) ||
      c.kategoriDetail.toLowerCase().includes(q);
    return matchAspect && matchQuery;
  });

  // Download Printable HTML for Raport Budaya Sekolah
  const handleDownloadBudayaReportHtml = () => {
    const el = document.getElementById('alazhar-budaya-report-sheet');
    if (!el) return;
    const htmlContent = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Pelaksanaan Budaya Sekolah - ${activeStudent.name}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: 215mm 330mm; margin: 0mm; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #fff; color: #000; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display: none !important; }
    .report-safe-zone { padding: 14mm 18mm !important; }
  </style>
</head>
<body onload="window.print()">
  ${el.outerHTML}
</body>
</html>`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Raport_Budaya_Sekolah_${activeStudent.name.replace(/\s+/g, '_')}_${activeStudent.kelas}.html`;
    a.click();
    URL.revokeObjectURL(url);
    triggerBanner('File Raport Budaya Sekolah siap cetak berhasil diunduh.');
  };

  const budayaPdfFileName = `Raport_Budaya_Sekolah_${activeStudent.name.replace(/\s+/g, '_')}_${activeStudent.kelas}.pdf`;

  const handleCetakBudayaPdf = async () => {
    setIsGeneratingBudayaPdf(true);
    triggerBanner(
      `Sedang membuat file PDF halaman Raport Budaya Sekolah untuk ${activeStudent.name} (${activeStudent.kelas})...`
    );
    const ok = await exportReportElementToPdf(
      'alazhar-budaya-report-sheet',
      budayaPdfFileName
    );
    setIsGeneratingBudayaPdf(false);
    if (ok) {
      triggerBanner(
        `File PDF Raport Budaya Sekolah (${budayaPdfFileName}) berhasil diunduh sesuai halaman raport saja!`
      );
    } else {
      await printReportElementOnly(
        'alazhar-budaya-report-sheet',
        `Raport Budaya Sekolah - ${activeStudent.name} (${activeStudent.kelas})`
      );
    }
  };

  const [isBudayaF4PrintPreviewOpen, setIsBudayaF4PrintPreviewOpen] =
    useState(false);

  const handleCetakBudayaPrint = () => {
    setIsBudayaF4PrintPreviewOpen(true);
  };

  // Prepare 10 fixed rows for I. PENGHARGAAN & II. PELANGGARAN on the A4 sheet (matching uploaded PDF)
  const tenAwardRows = Array.from({ length: 10 }, (_, idx) => {
    const item = studentAwards[idx];
    return {
      no: idx + 1,
      deskripsi: item ? item.deskripsiRaport : '',
    };
  });

  const tenViolationRows = Array.from({ length: 10 }, (_, idx) => {
    const item = studentViolations[idx];
    return {
      no: idx + 1,
      kode: item ? item.kode : '',
      deskripsi: item ? item.deskripsi : '',
      kategori: item ? item.kategoriLabel : '',
      jml: item ? String(item.jumlahKali) : '',
    };
  });

  return (
    <div className="space-y-6">
      {/* =====================================================================
          HEADER & SUB-NAVIGATION MENU BUDAYA SEKOLAH (Hidden on Print)
          ===================================================================== */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Menu Budaya Sekolah · Penghargaan, Pelanggaran, Raport & Buku Flip
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pantauan pelaksanaan budaya sekolah, input prestasi & upload sertifikat, pencatatan kode pelanggaran (A1–F29), cetak Raport Budaya Sekolah A4, dan Buku Budaya Sekolah Flipbook.
          </p>
        </div>

        {/* 4 Sub-Feature Navigation Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => handleTabClick('PENGHARGAAN')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'PENGHARGAAN'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>1. Penghargaan & Sertifikat ({studentAwards.length})</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabClick('PELANGGARAN')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'PELANGGARAN'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>2. Pelanggaran Kode ({studentViolations.length})</span>
          </button>

          {!isStudentRole && (
            <button
              type="button"
              onClick={() => {
                handleTabClick('PELANGGARAN');
                setTimeout(() => {
                  document
                    .getElementById('rekap-pelanggaran-pekan-bulan')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 80);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold bg-amber-600 text-white hover:bg-amber-700 shadow-xs transition-all cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Rekap Pekan & Bulan (Semua Kelas)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleTabClick('RAPORT_BUDAYA')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'RAPORT_BUDAYA'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>3. Raport Budaya Sekolah</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabClick('BUKU_FLIP')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'BUKU_FLIP'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>4. Buku Budaya Sekolah (Flip)</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          FILTER KELAS & PILIH MURID (Khusus Guru/Admin; Murid terkunci di akun sendiri)
          ===================================================================== */}
      {!isStudentRole ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 no-print shadow-2xs">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 mr-1">
                <Filter className="w-3.5 h-3.5 text-emerald-600" />
                Filter Kelas:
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

            <div className="flex flex-wrap items-center gap-3">
              {/* Semester Selector for Violation Accumulation */}
              <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 rounded-lg p-1">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 px-2">
                  Semester Akumulasi:
                </span>
                {(['1 (Satu)', '2 (Dua)'] as const).map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => handleSelectSemester(sem)}
                    className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition-colors cursor-pointer ${
                      selectedSemester === sem
                        ? 'bg-emerald-700 text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/60'
                    }`}
                  >
                    Semester {sem}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300">
                  <Users className="w-3.5 h-3.5 text-emerald-600" />
                  Pilih Murid ({filteredStudents.length}):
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
            </div>
          </div>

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
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50'
                  }`}
                >
                  {kls} ({countInClass})
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 flex items-center justify-between text-xs no-print">
          <span className="font-bold text-emerald-900 dark:text-emerald-200">
            Data Budaya Sekolah Pribadi: {activeStudent.name} · Kelas {activeStudent.kelas} (NIS: {activeStudent.nis})
          </span>
          <span className="font-mono text-emerald-700 dark:text-emerald-400">
            Penghargaan: {studentAwards.length} · Pelanggaran: {studentViolations.length}
          </span>
        </div>
      )}

      {statusBanner && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200 no-print">
          ✓ {statusBanner}
        </div>
      )}

      <div key={activeTab} className="tab-stage-enter space-y-6">
        {/* =====================================================================
            TAB 1: PENGHARGAAN (INPUT JENIS LOMBA, JUARA, TINGKAT & UPLOAD SERTIFIKAT)
            ===================================================================== */}
        {activeTab === 'PENGHARGAAN' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 no-print">
          {/* Left (5 cols): Form Input Penghargaan & Upload Sertifikat */}
          <form
            onSubmit={handleAddAwardSubmit}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs h-fit"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>Input Penghargaan & Upload Sertifikat</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Murid: <strong>{activeStudent.name}</strong> (Kelas {activeStudent.kelas})
                </p>
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Pilih Cepat dari 21 Jenis Penghargaan Resmi Buku Budaya */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Pilih Cepat Katalog Penghargaan Buku Budaya (Opsional)
                </label>
                <select
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setAwardJenisLomba(e.target.value);
                    setAwardDeskripsiRaport(e.target.value);
                  }}
                  defaultValue=""
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                >
                  <option value="">-- Pilih dari 21 Penghargaan Resmi atau Ketik Lomba di Bawah --</option>
                  {OFFICIAL_AWARD_TYPES.map((t, i) => (
                    <option key={i} value={t}>
                      {i + 1}. {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Input Jenis Lomba / Nama Kejuaraan */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Jenis Lomba / Nama Penghargaan yang Diraih *
                </label>
                <input
                  type="text"
                  required
                  value={awardJenisLomba}
                  onChange={(e) => {
                    setAwardJenisLomba(e.target.value);
                    updateAutoAwardDescription(e.target.value, awardJuara, awardTingkat);
                  }}
                  placeholder="Contoh: Olimpiade Sains Matematika / MAPSI Kaligrafi / Tertib Budaya"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-semibold text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                />
              </div>

              {/* Grid Juara & Tingkat */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Juara / Predikat *
                  </label>
                  <select
                    value={awardJuara}
                    onChange={(e) => {
                      setAwardJuara(e.target.value);
                      updateAutoAwardDescription(awardJenisLomba, e.target.value, awardTingkat);
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-bold text-slate-900 dark:text-white"
                  >
                    {JUARA_OPTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tingkat Kejuaraan *
                  </label>
                  <select
                    value={awardTingkat}
                    onChange={(e) => {
                      const nextLevel = e.target.value as AwardLevel;
                      setAwardTingkat(nextLevel);
                      updateAutoAwardDescription(awardJenisLomba, awardJuara, nextLevel);
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-bold text-slate-900 dark:text-white"
                  >
                    {AWARD_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Tingkat {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Kategori Penyelenggara & Tanggal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kategori Penyelenggara
                  </label>
                  <select
                    value={awardPenyelenggara}
                    onChange={(e) =>
                      setAwardPenyelenggara(
                        e.target.value as
                          | 'Internal Al Azhar'
                          | 'Eksternal Al Azhar'
                          | 'Budaya Sekolah'
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="Eksternal Al Azhar">Kejuaraan Eksternal Al Azhar</option>
                    <option value="Internal Al Azhar">Kejuaraan Internal YPI Al Azhar</option>
                    <option value="Budaya Sekolah">Apresiasi Budaya Sekolah</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Diraih
                  </label>
                  <input
                    type="date"
                    value={awardDate}
                    onChange={(e) => setAwardDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Deskripsi pada Tabel I. PENGHARGAAN Raport Budaya Sekolah */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Teks Deskripsi pada Raport Budaya Sekolah (Bagian I. Penghargaan) *
                </label>
                <input
                  type="text"
                  required
                  value={awardDeskripsiRaport}
                  onChange={(e) => setAwardDeskripsiRaport(e.target.value)}
                  placeholder="Contoh: Tertib budaya sekolah selama semester 1 / Juara 1 MAPSI..."
                  className="w-full rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 px-3 py-2 font-semibold text-slate-900 dark:text-white"
                />
              </div>

              {/* Upload Sertifikat / Piagam */}
              <div className="rounded-xl border-2 border-dashed border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FileBadge className="w-4 h-4 text-amber-600" />
                      <span>Upload Sertifikat / Piagam Penghargaan</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Mendukung file Gambar (PNG, JPG, WebP) atau PDF sertifikat lomba.
                    </p>
                  </div>
                </div>

                {awardCertUrl && (
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {awardCertUrl.startsWith('data:image/') ? (
                        <img
                          src={awardCertUrl}
                          alt="Preview Sertifikat"
                          className="w-12 h-12 object-cover rounded border border-slate-200 shrink-0"
                        />
                      ) : (
                        <FileCheck2 className="w-8 h-8 text-emerald-600 shrink-0" />
                      )}
                      <span className="text-xs font-semibold truncate">
                        {awardCertName || 'Sertifikat_Terunggah'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAwardCertUrl(undefined);
                        setAwardCertName(undefined);
                      }}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <label className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 transition-colors cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {awardCertUrl ? 'Ganti File Sertifikat' : 'Pilih File Sertifikat / Piagam'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      readCertificateFile(f, (url, name) => {
                        setAwardCertUrl(url);
                        setAwardCertName(name);
                      });
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-extrabold text-white hover:bg-emerald-800 transition-colors cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Simpan Penghargaan & Masukkan ke Raport Budaya</span>
              </button>
            </div>
          </form>

          {/* Right (7 cols): Daftar Penghargaan Murid & Galeri Sertifikat */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Daftar Penghargaan & Sertifikat · {activeStudent.name} ({activeStudent.kelas})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Seluruh penghargaan di bawah ini otomatis tercantum pada bagian <strong>I. PENGHARGAAN</strong> di Raport Budaya Sekolah.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('RAPORT_BUDAYA')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 cursor-pointer shrink-0"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Lihat di Raport Budaya</span>
                </button>
              </div>

              {studentAwards.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-center space-y-2">
                  <Award className="w-8 h-8 text-slate-400 mx-auto" />
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Belum Ada Catatan Penghargaan untuk {activeStudent.name}
                  </div>
                  <p className="text-xs text-slate-500">
                    Gunakan formulir di sebelah kiri untuk menambahkan prestasi lomba atau ketertiban budaya sekolah beserta sertifikatnya.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {studentAwards.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            #{idx + 1}
                          </span>
                          <span>·</span>
                          <span className="font-bold text-amber-700 dark:text-amber-400">
                            {item.juara}
                          </span>
                          <span>·</span>
                          <span>Tingkat {item.tingkat}</span>
                          <span>·</span>
                          <span className="font-mono">{item.date}</span>
                        </div>
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {item.deskripsiRaport}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          Jenis Lomba/Apresiasi: <strong>{item.jenisLomba}</strong> ({item.kategoriPenyelenggara || 'Budaya Sekolah'})
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* View or Upload Certificate directly on item */}
                        {item.certificateDataUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewCertificate({
                                title: item.deskripsiRaport,
                                url: item.certificateDataUrl!,
                                fileName: item.certificateFileName,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Lihat Sertifikat</span>
                          </button>
                        ) : (
                          <label className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload Sertifikat</span>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                readCertificateFile(f, (url, name) => {
                                  updateBudayaAward({
                                    ...item,
                                    certificateDataUrl: url,
                                    certificateFileName: name,
                                  });
                                  triggerBanner(
                                    `Sertifikat untuk "${item.deskripsiRaport}" berhasil diunggah!`
                                  );
                                });
                              }}
                              className="hidden"
                            />
                          </label>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            deleteBudayaAward(item.id);
                            triggerBanner('Data penghargaan telah dihapus.');
                          }}
                          className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Hapus Penghargaan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: PELANGGARAN (INPUT BERDASARKAN KODE, JUMLAH KALI, RINGAN/SEDANG/BERAT)
          ===================================================================== */}
      {activeTab === 'PELANGGARAN' && (
        <div className="space-y-6 no-print">
          {/* =================================================================
              GRAFIK PELANGGARAN RECHARTS:
              - UNTUK GURU & ADMIN: Tampil Grafik Pelanggaran Sekolah / Kelas & Siswa
              - UNTUK MURID: Keluar Hanya Grafik Pribadi Murid Sesuai Akun
              ================================================================= */}
          <div className="rounded-2xl border-2 border-amber-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                      {!isStudentRole
                        ? violationChartScope === 'STUDENT'
                          ? `Grafik Akumulasi Pelanggaran Siswa: ${activeStudent.name} (Kelas ${activeStudent.kelas})`
                          : classFilter !== 'ALL'
                          ? `Grafik Tren Akumulasi Pelanggaran per Semester — Kelas ${classFilter}`
                          : jenjangFilter !== 'ALL'
                          ? `Grafik Tren Akumulasi Pelanggaran per Semester — Jenjang Kelas ${jenjangFilter}`
                          : 'Grafik Tren Akumulasi Jumlah Pelanggaran Siswa per Semester (Semua Kelas)'
                        : `Grafik Pelanggaran Pribadi Murid: ${activeStudent.name} (Kelas ${activeStudent.kelas})`}
                    </h2>
                    {!isStudentRole ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 dark:bg-amber-950/70 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        <ShieldAlert className="w-3 h-3" />
                        Khusus Guru & Admin
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 dark:bg-emerald-950/70 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                        <UserCheck className="w-3 h-3" />
                        Grafik Pribadi Murid Sesuai Akun (@{currentUser?.username || activeStudent.username})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {!isStudentRole ? (
                      <>
                        Visualisasi tren akumulasi pelanggaran (Ringan, Sedang, Berat) dan rincian per kode pelanggaran antara{' '}
                        <strong>Semester 1 (Ganjil)</strong> dan <strong>Semester 2 (Genap)</strong> untuk{' '}
                        <strong>
                          {violationChartScope === 'STUDENT'
                            ? `Murid: ${activeStudent.name} (Kelas ${activeStudent.kelas})`
                            : classFilter !== 'ALL'
                            ? `Kelas ${classFilter} (${filteredStudents.length} Murid)`
                            : jenjangFilter !== 'ALL'
                            ? `Jenjang Kelas ${jenjangFilter} (${filteredStudents.length} Murid)`
                            : `Seluruh Siswa Sekolah (${students.length} Murid)`}
                        </strong>
                        .
                      </>
                    ) : (
                      <>
                        Menampilkan <strong>hanya grafik pribadi murid sesuai akun login</strong>:{' '}
                        <strong>
                          {activeStudent.name} (Kelas {activeStudent.kelas} · NIS: {activeStudent.nis})
                        </strong>
                        . Grafik pelanggaran kelas/sekolah hanya ditampilkan pada akun Guru dan Admin.
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Controls: Dropdown Filter Kelas Khusus Guru & Admin, Scope & Chart Mode */}
              <div className="flex flex-wrap items-center gap-2">
                {!isStudentRole && (
                  <>
                    {/* Dropdown Filter Kelas Khusus Guru untuk Menampilkan Grafik Akumulasi Per Kelas */}
                    <div className="flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/80 dark:bg-slate-800 px-2.5 py-1.5">
                      <label
                        htmlFor="chart-class-filter-select"
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-900 dark:text-amber-300 whitespace-nowrap"
                      >
                        <Filter className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>Filter Kelas Grafik:</span>
                      </label>
                      <select
                        id="chart-class-filter-select"
                        aria-label="Filter Kelas Grafik Pelanggaran"
                        value={classFilter}
                        onChange={(e) => handleSelectChartClassFilter(e.target.value)}
                        className="rounded-lg border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none cursor-pointer"
                      >
                        <option value="ALL">
                          Semua Kelas Sekolah (7A–9E) — {students.length} Murid
                        </option>
                        {(['7', '8', '9'] as const).map((jenjang) => (
                          <optgroup
                            key={jenjang}
                            label={`Jenjang Kelas ${jenjang} (${jenjang}A–${jenjang}E)`}
                          >
                            {ALL_CLASSES.filter((k) => k.startsWith(jenjang)).map((kls) => {
                              const classStudents = students.filter((s) => s.kelas === kls);
                              const classStudentIds = new Set(classStudents.map((s) => s.id));
                              const classViolationTotal = budayaViolations
                                .filter((v) => classStudentIds.has(v.studentId))
                                .reduce((acc, v) => acc + Math.max(1, v.jumlahKali || 1), 0);
                              const isWaliClass = currentUser?.kelasDiampu === kls;
                              return (
                                <option key={kls} value={kls}>
                                  Kelas {kls} ({classStudents.length} Murid · {classViolationTotal}x Pelanggaran)
                                  {isWaliClass ? ' ★ Wali Kelas' : ''}
                                </option>
                              );
                            })}
                          </optgroup>
                        ))}
                      </select>

                      {currentUser?.kelasDiampu && classFilter !== currentUser.kelasDiampu && (
                        <button
                          type="button"
                          onClick={() => handleSelectChartClassFilter(currentUser.kelasDiampu!)}
                          className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                          title={`Tampilkan grafik Kelas ${currentUser.kelasDiampu}`}
                        >
                          Kelas Saya ({currentUser.kelasDiampu})
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setViolationChartScope('CLASS_SCHOOL')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          violationChartScope === 'CLASS_SCHOOL'
                            ? 'bg-emerald-700 text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {classFilter !== 'ALL'
                          ? `Rekap Kelas ${classFilter}`
                          : jenjangFilter !== 'ALL'
                          ? `Rekap Jenjang ${jenjangFilter}`
                          : 'Seluruh Siswa Sekolah'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setViolationChartScope('STUDENT')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          violationChartScope === 'STUDENT'
                            ? 'bg-emerald-700 text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Murid: {activeStudent.name.split(' ')[0]} ({activeStudent.kelas})
                      </button>
                    </div>
                  </>
                )}

                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setViolationChartMode('SEMESTER_COMPARE')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      violationChartMode === 'SEMESTER_COMPARE'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Per Semester (Sem 1 vs Sem 2)
                  </button>
                  <button
                    type="button"
                    onClick={() => setViolationChartMode('PERIOD_TREND')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      violationChartMode === 'PERIOD_TREND'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Tren Bertahap per Periode
                  </button>
                </div>
              </div>
            </div>

            {/* Kontrol Filter Rentang Tanggal (Start Date - End Date) untuk Melihat Tren Pelanggaran dalam Periode Spesifik */}
            <div className="rounded-xl border border-amber-200 dark:border-slate-800 bg-amber-50/40 dark:bg-slate-800/60 p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-900 dark:text-amber-300">
                  <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>Filter Rentang Tanggal Grafik (Start Date – End Date):</span>
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1">
                    <label
                      htmlFor="chart-start-date"
                      className="text-[11px] font-bold text-slate-500 dark:text-slate-400"
                    >
                      Start Date:
                    </label>
                    <input
                      id="chart-start-date"
                      type="date"
                      aria-label="Start Date Filter Grafik Pelanggaran"
                      value={chartStartDate}
                      max={chartEndDate || undefined}
                      onChange={(e) => setChartStartDate(e.target.value)}
                      className="bg-transparent font-mono text-xs font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                    />
                  </div>

                  <span className="font-bold text-slate-400">s/d</span>

                  <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1">
                    <label
                      htmlFor="chart-end-date"
                      className="text-[11px] font-bold text-slate-500 dark:text-slate-400"
                    >
                      End Date:
                    </label>
                    <input
                      id="chart-end-date"
                      type="date"
                      aria-label="End Date Filter Grafik Pelanggaran"
                      value={chartEndDate}
                      min={chartStartDate || undefined}
                      onChange={(e) => setChartEndDate(e.target.value)}
                      className="bg-transparent font-mono text-xs font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setChartStartDate('2024-07-01');
                    setChartEndDate('2024-12-31');
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:bg-amber-50 cursor-pointer"
                >
                  Periode Sem 1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChartStartDate('2025-01-01');
                    setChartEndDate('2025-06-30');
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:bg-amber-50 cursor-pointer"
                >
                  Periode Sem 2
                </button>
                {isChartDateRangeActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setChartStartDate('');
                      setChartEndDate('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-[11px] font-extrabold text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Rentang Tanggal</span>
                  </button>
                )}
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/60 font-mono text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                  {isChartDateRangeActive
                    ? `Periode: ${chartStartDate || 'Awal'} s/d ${chartEndDate || 'Akhir'} (${
                        chartSem1Total + chartSem2Total
                      }x)`
                    : `Semua Tanggal (${chartSem1Total + chartSem2Total}x)`}
                </span>
              </div>
            </div>

            {/* Summary KPI Strip for Semester Violation Accumulation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  {isStudentRole
                    ? 'Akumulasi Pribadi Semester 1 (Ganjil)'
                    : 'Total Akumulasi Semester 1 (Ganjil)'}
                </div>
                <div className="mt-1 text-xl font-extrabold font-mono text-slate-900 dark:text-white">
                  {chartSem1Total} Kali
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                  Ringan: {chartSem1Ringan}x · Sedang: {chartSem1Sedang}x · Berat: {chartSem1Berat}x
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  {isStudentRole
                    ? 'Akumulasi Pribadi Semester 2 (Genap)'
                    : 'Total Akumulasi Semester 2 (Genap)'}
                </div>
                <div className="mt-1 text-xl font-extrabold font-mono text-slate-900 dark:text-white">
                  {chartSem2Total} Kali
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                  Ringan: {chartSem2Ringan}x · Sedang: {chartSem2Sedang}x · Berat: {chartSem2Berat}x
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  Tren Perubahan (Sem 1 ➔ Sem 2)
                </div>
                <div
                  className={`mt-1 text-xl font-extrabold font-mono flex items-center gap-1.5 ${
                    chartSemesterDelta <= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {chartSemesterDelta <= 0 ? (
                    <TrendingDown className="w-5 h-5" />
                  ) : (
                    <TrendingUp className="w-5 h-5" />
                  )}
                  <span>
                    {chartSemesterDelta > 0
                      ? `+${chartSemesterDelta} Kali`
                      : `${chartSemesterDelta} Kali`}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {chartSemesterDelta < 0
                    ? 'Kedisiplinan membaik (pelanggaran menurun)'
                    : chartSemesterDelta === 0
                    ? 'Stabil / Nihil kenaikan pelanggaran'
                    : 'Perlu pembinaan intensif Wali Kelas & BK'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  {isStudentRole
                    ? 'Kode Pelanggaran Pribadi Terbanyak'
                    : 'Kode Pelanggaran Terbanyak'}
                </div>
                <div className="mt-1 text-xl font-extrabold font-mono text-amber-600 dark:text-amber-400">
                  {violationByCodeChartData[0]?.kode !== 'Nihil'
                    ? `Kode ${violationByCodeChartData[0].kode} (${violationByCodeChartData[0].Total}x)`
                    : 'Nihil (0x)'}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                  {violationByCodeChartData[0]?.deskripsi || 'Tertib Budaya Sekolah'}
                </div>
              </div>
            </div>

            {/* Two Side-by-Side Recharts Visualizations */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Chart 1 (7 cols): Recharts ComposedChart — Tren Akumulasi Jumlah Pelanggaran per Semester */}
              <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      {isStudentRole
                        ? `Grafik Pribadi ${activeStudent.name}: Semester 1 vs Semester 2`
                        : violationChartMode === 'SEMESTER_COMPARE'
                        ? `Grafik Tren Akumulasi Pelanggaran ${
                            violationChartScope === 'STUDENT'
                              ? activeStudent.name.split(' ')[0]
                              : classFilter !== 'ALL'
                              ? `Kelas ${classFilter}`
                              : jenjangFilter !== 'ALL'
                              ? `Jenjang ${jenjangFilter}`
                              : 'Semua Kelas'
                          }: Semester 1 vs Semester 2`
                        : `Grafik Tren Kumulatif Pelanggaran ${
                            violationChartScope === 'STUDENT'
                              ? activeStudent.name.split(' ')[0]
                              : classFilter !== 'ALL'
                              ? `Kelas ${classFilter}`
                              : jenjangFilter !== 'ALL'
                              ? `Jenjang ${jenjangFilter}`
                              : 'Semua Kelas'
                          } Sepanjang Semester 1 & 2`}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Kombinasi diagram batang per kategori (Ringan, Sedang, Berat) dan garis tren total akumulasi
                    </p>
                  </div>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={
                        violationChartMode === 'SEMESTER_COMPARE'
                          ? semesterComparisonChartData
                          : semesterPeriodTrendChartData
                      }
                      margin={{ top: 12, right: 16, left: -12, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="semester"
                        tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12px',
                          fontWeight: 600,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                      <Area
                        type="monotone"
                        dataKey="TotalAkumulasi"
                        name="Kurva Akumulasi Semester"
                        fill="#fef3c7"
                        stroke="none"
                        fillOpacity={0.45}
                      />
                      <Bar
                        dataKey="Ringan"
                        name="Pelanggaran Ringan"
                        fill="#10b981"
                        radius={[6, 6, 0, 0]}
                        barSize={28}
                      />
                      <Bar
                        dataKey="Sedang"
                        name="Pelanggaran Sedang"
                        fill="#f59e0b"
                        radius={[6, 6, 0, 0]}
                        barSize={28}
                      />
                      <Bar
                        dataKey="Berat"
                        name="Pelanggaran Berat"
                        fill="#e11d48"
                        radius={[6, 6, 0, 0]}
                        barSize={28}
                      />
                      <Line
                        type="monotone"
                        dataKey="TotalAkumulasi"
                        name="Total Akumulasi (Kali)"
                        stroke="#d97706"
                        strokeWidth={3}
                        dot={{ r: 5, fill: '#d97706', strokeWidth: 2, stroke: '#ffffff' }}
                        activeDot={{ r: 7 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Chart 2 (5 cols): Recharts BarChart — Akumulasi per Kode Pelanggaran Setiap Semester */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-4 space-y-3">
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                    {isStudentRole
                      ? `Akumulasi Kode Pelanggaran Pribadi (${activeStudent.name.split(' ')[0]})`
                      : `Akumulasi Kode Pelanggaran per Semester (${
                          violationChartScope === 'STUDENT'
                            ? `${activeStudent.name.split(' ')[0]} · ${activeStudent.kelas}`
                            : classFilter !== 'ALL'
                            ? `Kelas ${classFilter}`
                            : jenjangFilter !== 'ALL'
                            ? `Jenjang ${jenjangFilter}`
                            : 'Semua Kelas'
                        })`}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Perbandingan jumlah kejadian tiap kode pelanggaran pada Semester 1 & Semester 2
                  </p>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={violationByCodeChartData}
                      margin={{ top: 12, right: 12, left: -16, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="kode"
                        tick={{ fontSize: 11, fill: '#334155', fontWeight: 700 }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                      />
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          `${value} Kali`,
                          String(name),
                        ]}
                        labelFormatter={(label: unknown) => {
                          const found = violationByCodeChartData.find(
                            (item) => item.kode === String(label)
                          );
                          return found
                            ? `Kode ${found.kode}: ${found.deskripsi}`
                            : `Kode ${String(label)}`;
                        }}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                      <Bar
                        dataKey="Semester1"
                        name="Akumulasi Semester 1"
                        fill="#f59e0b"
                        radius={[6, 6, 0, 0]}
                        barSize={24}
                      />
                      <Bar
                        dataKey="Semester2"
                        name="Akumulasi Semester 2"
                        fill="#059669"
                        radius={[6, 6, 0, 0]}
                        barSize={24}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Top Summary Strip of Active Student's Violations & Escalation Rules per Semester */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-emerald-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">
                Akumulasi Ringan · Sem {selectedSemester}
              </div>
              <div className="mt-1 text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                {totalRinganKali} Kali
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Akumulasi 4x Ringan = Sedang 1 · 8x = Sedang 2
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">
                Akumulasi Sedang · Sem {selectedSemester}
              </div>
              <div className="mt-1 text-2xl font-extrabold font-mono text-amber-600">
                {totalSedangKali + Math.floor(totalRinganKali / 4)} Kali
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Termasuk konversi akumulasi pelanggaran ringan
              </div>
            </div>

            <div className="rounded-2xl border border-rose-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">
                Akumulasi Berat · Sem {selectedSemester}
              </div>
              <div className="mt-1 text-2xl font-extrabold font-mono text-rose-600">
                {totalBeratKali} Kali
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Penanganan langsung Wakasek & Kepala Sekolah
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Rekap Semester 1 vs Semester 2
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono">
                  Sem 1: <strong>{totalSem1Kali}x</strong> ({studentSem1Violations.length} Kode) · Sem 2:{' '}
                  <strong>{totalSem2Kali}x</strong> ({studentSem2Violations.length} Kode)
                </div>
              </div>
              {!isStudentRole && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenViolationModalForStudent(activeStudent.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Input Pelanggaran (Pop-Up)</span>
                  </button>
                  {currentUser?.role === UserRole.ADMIN && (
                    <button
                      type="button"
                      onClick={() => setShowCodeMasterEditor(!showCodeMasterEditor)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 dark:bg-emerald-700 px-2.5 py-2 text-xs font-bold text-white hover:opacity-95 cursor-pointer"
                      title="Kelola Master Kode Pelanggaran"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>{showCodeMasterEditor ? 'Tutup' : 'Master Kode'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Expandable Master Code Creator/Editor (Khusus Admin; Disembunyikan pada Panel Guru) */}
          {currentUser?.role === UserRole.ADMIN && showCodeMasterEditor && (
            <form
              onSubmit={handleSaveMasterCode}
              className="rounded-2xl border-2 border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-emerald-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Kelola / Input Master Kode & Keterangan Pelanggaran Baru
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tambahkan kode pelanggaran baru atau perbarui keterangan kode yang sudah ada (misal: A18, B8, G1, dll).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kode Pelanggaran *
                  </label>
                  <input
                    type="text"
                    required
                    value={newMasterKode}
                    onChange={(e) => setNewMasterKode(e.target.value.toUpperCase())}
                    placeholder="Misal: B8 / A18"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono font-bold text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Aspek Tata Tertib
                  </label>
                  <select
                    value={newMasterAspek}
                    onChange={(e) => setNewMasterAspek(e.target.value as ViolationAspect)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="Keagamaan">A. Keagamaan</option>
                    <option value="Kedisiplinan">B. Kedisiplinan</option>
                    <option value="Kebersihan">C. Kebersihan</option>
                    <option value="Kerapian">D. Kerapian</option>
                    <option value="Ketertiban">E. Ketertiban</option>
                    <option value="Perilaku">F. Perilaku</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tingkatan *
                  </label>
                  <select
                    value={newMasterTingkatan}
                    onChange={(e) => {
                      const val = e.target.value as ViolationSeverity;
                      setNewMasterTingkatan(val);
                      setNewMasterKategoriDetail(val);
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-bold text-slate-900 dark:text-white"
                  >
                    <option value="Ringan">Ringan</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Berat">Berat</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Label Kategori Raport
                  </label>
                  <select
                    value={newMasterKategoriDetail}
                    onChange={(e) => setNewMasterKategoriDetail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="Ringan">Ringan</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Sedang 1">Sedang 1</option>
                    <option value="Sedang 2">Sedang 2</option>
                    <option value="Sedang 3">Sedang 3</option>
                    <option value="Berat">Berat</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Deskripsi / Keterangan Pelanggaran *
                  </label>
                  <input
                    type="text"
                    required
                    value={newMasterJenis}
                    onChange={(e) => setNewMasterJenis(e.target.value)}
                    placeholder="Masukkan keterangan pelanggaran..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 text-xs">
                <input
                  type="text"
                  value={newMasterKonsekuensi}
                  onChange={(e) => setNewMasterKonsekuensi(e.target.value)}
                  placeholder="Konsekuensi / tindak lanjut sanksi (opsional)..."
                  className="flex-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer shrink-0"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan Master Kode</span>
                </button>
              </div>
            </form>
          )}

          {/* Panel Daftar Cepat Murid (Konsep Aplikasi Tahfizh: Klik "+ Input Pelanggaran" pada Murid untuk membuka Jendela Pop-Up) */}
          {!isStudentRole && (
            <div className="rounded-2xl border border-amber-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-600" />
                    <span>
                      Daftar Murid & Input Cepat Pelanggaran (Pop-Up){' '}
                      {classFilter !== 'ALL'
                        ? `— Kelas ${classFilter}`
                        : jenjangFilter !== 'ALL'
                        ? `— Jenjang Kelas ${jenjangFilter}`
                        : '— Semua Kelas'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih murid di bawah lalu klik tombol <strong>+ Input Pelanggaran</strong> untuk membuka jendela pop-up pencatatan kode pelanggaran.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenViolationModalForStudent(activeStudent.id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Input Pelanggaran {activeStudent.name.split(' ')[0]} ({activeStudent.kelas})</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {filteredStudents.map((stu) => {
                  const stuViolations = accumulateViolationsByCode(
                    budayaViolations.filter((v) => v.studentId === stu.id),
                    selectedSemester,
                    schoolSettings.semester
                  );
                  const stuTotalKali = stuViolations.reduce((acc, v) => acc + v.jumlahKali, 0);
                  const isCurrentSelected = stu.id === activeStudent.id;
                  return (
                    <div
                      key={stu.id}
                      onClick={() => setSelectedStudentId(stu.id)}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        isCurrentSelected
                          ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 shadow-2xs'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-amber-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-900 dark:bg-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                            {stu.kelas}
                          </span>
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {stu.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          Sem {selectedSemester.split(' ')[0]}:{' '}
                          <strong
                            className={
                              stuTotalKali > 0
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }
                          >
                            {stuTotalKali}x ({stuViolations.length} Kode)
                          </strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenViolationModalForStudent(stu.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-2xs transition-colors cursor-pointer shrink-0"
                        title={`Buka Pop-Up Input Pelanggaran untuk ${stu.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Input</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Full-Width (12 cols): Tabel Akumulasi Pelanggaran Per Kode Setiap Semester */}
            <div className="lg:col-span-12 space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      Akumulasi Pelanggaran Per Kode · Semester {selectedSemester}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Murid: <strong>{activeStudent.name}</strong> ({activeStudent.kelas}) — Setiap kode pelanggaran yang sama pada Semester {selectedSemester} otomatis dijumlahkan dan masuk ke tabel <strong>II. PELANGGARAN</strong> Raport Budaya Sekolah.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!isStudentRole && (
                      <button
                        type="button"
                        onClick={() => handleOpenViolationModalForStudent(activeStudent.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ Input Pelanggaran</span>
                      </button>
                    )}
                    {(['1 (Satu)', '2 (Dua)'] as const).map((sem) => (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => handleSelectSemester(sem)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          selectedSemester === sem
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Sem {sem.split(' ')[0]}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setActiveTab('RAPORT_BUDAYA')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 cursor-pointer shrink-0"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Lihat di Raport Budaya</span>
                    </button>
                  </div>
                </div>

                {studentViolations.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-emerald-300 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-8 text-center space-y-2">
                    <Check className="w-8 h-8 text-emerald-600 mx-auto" />
                    <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                      Alhamdulillah, Nihil Pelanggaran pada Semester {selectedSemester} (0 Akumulasi Kode)
                    </div>
                    <p className="text-xs text-slate-500">
                      {activeStudent.name} tertib menjalankan budaya sekolah dan tidak memiliki akumulasi pelanggaran pada Semester {selectedSemester}.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-bold text-slate-700 dark:text-slate-300">
                          <th className="py-2.5 px-3 w-10">No</th>
                          <th className="py-2.5 px-3 w-16">Kode</th>
                          <th className="py-2.5 px-3">
                            Deskripsi Pelanggaran & Riwayat Tanggal (Semester {selectedSemester})
                          </th>
                          <th className="py-2.5 px-3 text-center w-28">
                            Kategori Akumulasi
                          </th>
                          <th className="py-2.5 px-3 text-center w-32">
                            Akumulasi Sem {selectedSemester.split(' ')[0]}
                          </th>
                          {!isStudentRole && (
                            <th className="py-2.5 px-3 text-right w-14">Aksi</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {studentViolations.map((v, idx) => {
                          const datesList =
                            v.riwayatTanggal && v.riwayatTanggal.length > 0
                              ? v.riwayatTanggal
                              : [v.date];
                          return (
                            <tr key={v.id}>
                              <td className="py-3 px-3 font-mono">{idx + 1}</td>
                              <td className="py-3 px-3">
                                <span className="inline-flex items-center justify-center rounded-md bg-slate-900 dark:bg-slate-700 px-2 py-1 font-mono font-extrabold text-white">
                                  {v.kode}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {v.deskripsi}
                                </div>
                                {v.catatanTindakLanjut && (
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    Sanksi/Pembinaan: {v.catatanTindakLanjut}
                                  </div>
                                )}
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  <span className="text-[10px] font-bold text-slate-400">
                                    Riwayat Tgl ({datesList.length} kejadian):
                                  </span>
                                  {datesList.map((dt, dIdx) => (
                                    <span
                                      key={`${dt}-${dIdx}`}
                                      className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-300"
                                    >
                                      {dt}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-center font-bold">
                                <span
                                  className={
                                    v.tingkatan === 'Ringan' && v.jumlahKali < 4
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : v.tingkatan === 'Berat'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }
                                >
                                  {v.kategoriLabel} ({v.tingkatan})
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <div className="inline-flex items-center gap-1.5">
                                  {!isStudentRole && (
                                    <button
                                      type="button"
                                      onClick={() => handleAdjustAccumulatedViolation(v, -1)}
                                      className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                                      title="Kurangi 1x akumulasi"
                                    >
                                      -
                                    </button>
                                  )}
                                  <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white px-1.5">
                                    {v.jumlahKali}x
                                  </span>
                                  {!isStudentRole && (
                                    <button
                                      type="button"
                                      onClick={() => handleAdjustAccumulatedViolation(v, 1)}
                                      className="w-6 h-6 rounded bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white cursor-pointer"
                                      title={`Tambah +1x akumulasi Kode ${v.kode} pada Semester ${selectedSemester}`}
                                    >
                                      +
                                    </button>
                                  )}
                                </div>
                              </td>
                              {!isStudentRole && (
                                <td className="py-3 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteBudayaViolation(v.id);
                                      triggerBanner(
                                        `Catatan akumulasi pelanggaran Kode ${v.kode} (Semester ${selectedSemester}) dihapus.`
                                      );
                                    }}
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                    title="Hapus Akumulasi Kode Ini"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Tabel Rekapitulasi Akumulasi Per Kode Pelanggaran Kelas / Jenjang pada Semester Aktif */}
              {!isStudentRole && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Rekapitulasi Akumulasi Per Kode Pelanggaran · Semester {selectedSemester}
                      </h4>
                      <p className="text-xs text-slate-500">
                        Total akumulasi jumlah pelanggaran berdasarkan kode pelanggaran untuk{' '}
                        {classFilter === 'ALL'
                          ? jenjangFilter === 'ALL'
                            ? 'Seluruh Kelas (7A–9E)'
                            : `Jenjang Kelas ${jenjangFilter}`
                          : `Kelas ${classFilter}`}{' '}
                        selama Semester {selectedSemester}.
                      </p>
                    </div>
                  </div>

                  {classSemesterCodeSummary.length === 0 ? (
                    <div className="text-xs text-slate-500 py-3 text-center">
                      Belum ada catatan kode pelanggaran pada Semester {selectedSemester} untuk filter kelas ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-bold text-slate-700 dark:text-slate-300">
                            <th className="py-2 px-3 w-20">Kode</th>
                            <th className="py-2 px-3">Jenis Pelanggaran</th>
                            <th className="py-2 px-3">Nama-Nama Anak Melanggar & Kelas</th>
                            <th className="py-2 px-3 text-center w-24">Tingkatan</th>
                            <th className="py-2 px-3 text-center w-28">Jumlah Murid</th>
                            <th className="py-2 px-3 text-center w-32">Total Akumulasi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {classSemesterCodeSummary.map((item) => (
                            <tr key={item.kode}>
                              <td className="py-2.5 px-3 font-mono font-extrabold text-slate-900 dark:text-white">
                                {item.kode}
                              </td>
                              <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                                {item.deskripsi}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex flex-wrap gap-1.5">
                                  {Array.from(item.offenders.values()).map((off) => (
                                    <button
                                      key={off.studentId}
                                      type="button"
                                      onClick={() => setSelectedStudentId(off.studentId)}
                                      className="inline-flex items-center gap-1 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] font-bold text-slate-800 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                                      title={`Klik untuk melihat detail ${off.name} (${off.kelas})`}
                                    >
                                      <span className="rounded bg-slate-900 text-white px-1 py-0.2 font-mono text-[9px]">
                                        {off.kelas}
                                      </span>
                                      <span>{off.name}</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-400">
                                        ({off.jumlahKali}x)
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold">
                                {item.tingkatan}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono">
                                {item.studentIds.size} Murid
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-extrabold text-amber-700 dark:text-amber-400">
                                {item.totalKali} Kali
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* =====================================================================
                  FITUR BARU: REKAP PELANGGARAN SATU PEKAN & PER BULAN DI SEMUA KELAS
                  & SEMUA JENIS PELANGGARAN (MUNCUL NAMA-NAMA ANAK MELANGGAR)
                  ===================================================================== */}
              {!isStudentRole && (
                <div
                  id="rekap-pelanggaran-pekan-bulan"
                  className="rounded-2xl border-2 border-amber-300 dark:border-amber-800/80 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-xs"
                >
                  {/* Header & Mode Switcher (Satu Pekan vs Per Bulan) */}
                  <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 dark:bg-amber-950/70 px-3 py-1 text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          REKAP PELANGGARAN MINGGUAN (1 PEKAN) & BULANAN · SEMUA KELAS & SEMUA JENIS PELANGGARAN
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                        Rekap Pelanggaran {recapPeriodMode === 'PEKAN' ? 'Satu Pekan (Mingguan)' : 'Per Bulan'} — Daftar Nama Anak yang Melanggar
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Menampilkan rekapitulasi pelanggaran di <strong>semua kelas (7A s.d. 9E)</strong> dan <strong>semua jenis pelanggaran (A1 s.d. F29)</strong> lengkap dengan <strong>nama-nama anak yang melanggar</strong>.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-slate-800 p-1">
                        <button
                          type="button"
                          onClick={() => setRecapPeriodMode('PEKAN')}
                          className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                            recapPeriodMode === 'PEKAN'
                              ? 'bg-amber-600 text-white shadow-2xs'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-amber-100/60'
                          }`}
                        >
                          Rekap Satu Pekan (Mingguan)
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecapPeriodMode('BULAN')}
                          className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                            recapPeriodMode === 'BULAN'
                              ? 'bg-amber-600 text-white shadow-2xs'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-amber-100/60'
                          }`}
                        >
                          Rekap Per Bulan (Bulanan)
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleExportRecapPekanBulanCsv}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-extrabold text-white shadow-2xs transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV Rekap {recapPeriodMode === 'PEKAN' ? 'Pekan' : 'Bulan'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Filter Bar: Pilih Pekan / Pilih Bulan, Filter Kelas, Filter Aspek, Pencarian */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      {recapPeriodMode === 'PEKAN' ? (
                        <div className="md:col-span-5 space-y-1">
                          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            Rentang Satu Pekan (7 Hari)
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="date"
                              value={recapWeekStart}
                              onChange={(e) => setRecapWeekStart(e.target.value)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
                            />
                            <span className="text-xs font-bold text-slate-400">s.d.</span>
                            <input
                              type="date"
                              value={recapWeekEnd}
                              onChange={(e) => setRecapWeekEnd(e.target.value)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => shiftRecapWeek(-7)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                              title="Mundur 1 Pekan (-7 Hari)"
                            >
                              ◀ -1 Pekan
                            </button>
                            <button
                              type="button"
                              onClick={resetRecapToThisWeek}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-[11px] font-extrabold text-white hover:bg-amber-700 cursor-pointer"
                            >
                              Pekan Ini
                            </button>
                            <button
                              type="button"
                              onClick={() => shiftRecapWeek(7)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                              title="Maju 1 Pekan (+7 Hari)"
                            >
                              +1 Pekan ▶
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="md:col-span-5 space-y-1">
                          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            Pilih Bulan Rekapitulasi
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="month"
                              value={recapMonth}
                              onChange={(e) => setRecapMonth(e.target.value)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
                            />
                            {availableViolationMonths.slice(0, 4).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setRecapMonth(m)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                                  recapMonth === m
                                    ? 'bg-amber-600 text-white'
                                    : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {formatMonthLabel(m)}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                          Filter Kelas
                        </label>
                        <select
                          value={recapKelasFilter}
                          onChange={(e) => setRecapKelasFilter(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white"
                        >
                          <option value="ALL">Semua Kelas (7A–9E)</option>
                          {ALL_CLASSES.map((kls) => (
                            <option key={kls} value={kls}>
                              Kelas {kls}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                          Aspek Pelanggaran
                        </label>
                        <select
                          value={recapAspekFilter}
                          onChange={(e) => setRecapAspekFilter(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white"
                        >
                          <option value="ALL">Semua Jenis / Aspek</option>
                          <option value="Keagamaan">A. Keagamaan</option>
                          <option value="Kedisiplinan">B. Kedisiplinan</option>
                          <option value="Kebersihan">C. Kebersihan</option>
                          <option value="Kerapian">D. Kerapian</option>
                          <option value="Ketertiban">E. Ketertiban</option>
                          <option value="Perilaku">F. Perilaku</option>
                        </select>
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                          Cari Nama Anak / Kode / Jenis
                        </label>
                        <input
                          type="text"
                          value={recapSearch}
                          onChange={(e) => setRecapSearch(e.target.value)}
                          placeholder="Ketik nama anak, kelas, atau kode..."
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Ringkasan Statistik Cepat Pekan / Bulan */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-bold text-slate-500">
                            Periode Aktif ({recapPeriodMode === 'PEKAN' ? 'Satu Pekan' : 'Per Bulan'})
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white font-mono mt-0.5">
                            {recapPeriodMode === 'PEKAN'
                              ? `${recapWeekStart} s.d. ${recapWeekEnd}`
                              : formatMonthLabel(recapMonth)}
                          </div>
                        </div>
                        <span className="rounded-lg bg-amber-100 dark:bg-amber-950 px-2.5 py-1 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                          {totalPeriodViolationsKali} Kejadian
                        </span>
                      </div>

                      <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-bold text-slate-500">
                            Total Anak yang Melanggar
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">
                            Tersebar di {totalPeriodOffendingClasses} Kelas
                          </div>
                        </div>
                        <span className="rounded-lg bg-rose-100 dark:bg-rose-950 px-2.5 py-1 text-xs font-extrabold text-rose-800 dark:text-rose-300">
                          {totalPeriodOffendingStudents} Anak
                        </span>
                      </div>

                      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-bold text-slate-500">
                            Jenis Pelanggaran Terjadi
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">
                            Dari 92 Kode Buku Budaya
                          </div>
                        </div>
                        <span className="rounded-lg bg-emerald-100 dark:bg-emerald-950 px-2.5 py-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                          {recapByViolationType.filter((t) => t.totalKali > 0).length} Jenis
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* BAGIAN 1: REKAP SEMUA JENIS PELANGGARAN & NAMA-NAMA ANAK YANG MELANGGAR */}
                  <div className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          1. Rekap Semua Jenis Pelanggaran & Daftar Nama Anak yang Melanggar ({recapPeriodMode === 'PEKAN' ? `Pekan ${recapWeekStart} s.d. ${recapWeekEnd}` : `Bulan ${formatMonthLabel(recapMonth)}`})
                        </h4>
                        <p className="text-xs text-slate-500">
                          Setiap jenis pelanggaran menampilkan nama-nama anak yang melanggar beserta kelas, frekuensi, dan tanggal kejadiannya.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRecapShowEmptyTypes(!recapShowEmptyTypes)}
                        className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                      >
                        {recapShowEmptyTypes
                          ? 'Hanya Tampilkan Jenis yang Ada Pelanggaran'
                          : 'Tampilkan Semua 92 Jenis Pelanggaran (A1–F29)'}
                      </button>
                    </div>

                    {recapByViolationType.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-emerald-300 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-6 text-center text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        Alhamdulillah, tidak ada catatan pelanggaran pada periode ini. Klik &quot;Tampilkan Semua 92 Jenis Pelanggaran&quot; jika ingin melihat seluruh daftar kode.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/80 font-extrabold text-slate-700 dark:text-slate-200">
                              <th className="py-2.5 px-3 w-16">Kode</th>
                              <th className="py-2.5 px-3 w-28">Aspek</th>
                              <th className="py-2.5 px-3">Jenis Pelanggaran</th>
                              <th className="py-2.5 px-3">
                                Nama-Nama Anak yang Melanggar (Semua Kelas)
                              </th>
                              <th className="py-2.5 px-3 text-center w-24">Tingkatan</th>
                              <th className="py-2.5 px-3 text-center w-24">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {recapByViolationType.map((item) => (
                              <tr
                                key={item.kode}
                                className={
                                  item.totalKali > 0
                                    ? 'bg-white dark:bg-slate-900'
                                    : 'bg-slate-50/50 dark:bg-slate-900/40 opacity-75'
                                }
                              >
                                <td className="py-2.5 px-3 font-mono font-extrabold">
                                  <span className="inline-flex items-center justify-center rounded-md bg-slate-900 dark:bg-slate-700 px-2 py-0.5 text-white">
                                    {item.kode}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-slate-600 dark:text-slate-300">
                                  {item.aspek}
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                                  {item.deskripsi}
                                </td>
                                <td className="py-2.5 px-3">
                                  {item.offenders.length === 0 ? (
                                    <span className="text-[11px] italic text-emerald-600 dark:text-emerald-400">
                                      Nihil (Tidak ada anak melanggar)
                                    </span>
                                  ) : (
                                    <div className="flex flex-wrap gap-1.5">
                                      {item.offenders.map((off) => (
                                        <button
                                          key={off.studentId}
                                          type="button"
                                          onClick={() => setSelectedStudentId(off.studentId)}
                                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 text-[11px] font-bold text-slate-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                                          title={`Klik untuk pilih ${off.studentName} (${off.kelas}) · Tgl: ${off.dates.join(', ')}`}
                                        >
                                          <span className="rounded bg-emerald-800 text-white px-1.5 py-0.2 font-mono text-[10px] font-extrabold">
                                            {off.kelas}
                                          </span>
                                          <span>{off.studentName}</span>
                                          <span className="font-mono text-amber-700 dark:text-amber-400">
                                            ({off.kali}x · {off.dates.join(', ')})
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-center font-bold">
                                  <span
                                    className={
                                      item.tingkatan === 'Berat'
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : item.tingkatan === 'Sedang'
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                    }
                                  >
                                    {item.tingkatan}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center font-mono font-extrabold text-slate-900 dark:text-white">
                                  {item.offenders.length} Anak ({item.totalKali}x)
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* BAGIAN 2: REKAP PELANGGARAN DI SEMUA KELAS (7A s.d. 9E) & NAMA-NAMA ANAK MELANGGAR */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          2. Rekap Pelanggaran di Semua Kelas (7A s.d. 9E) — Nama-Nama Anak Melanggar & Jenis Pelanggarannya
                        </h4>
                        <p className="text-xs text-slate-500">
                          Rekapitulasi per kelas untuk memantau siapa saja anak yang melanggar di setiap kelas beserta jenis pelanggaran yang dilakukan.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRecapShowEmptyClasses(!recapShowEmptyClasses)}
                        className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                      >
                        {recapShowEmptyClasses
                          ? 'Hanya Tampilkan Kelas yang Ada Pelanggaran'
                          : 'Tampilkan Semua 15 Kelas (7A–9E)'}
                      </button>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/80 font-extrabold text-slate-700 dark:text-slate-200">
                            <th className="py-2.5 px-3 w-20">Kelas</th>
                            <th className="py-2.5 px-3 w-48">Wali Kelas</th>
                            <th className="py-2.5 px-3">
                              Nama-Nama Anak yang Melanggar & Jenis Pelanggaran
                            </th>
                            <th className="py-2.5 px-3 text-center w-28">Anak Melanggar</th>
                            <th className="py-2.5 px-3 text-center w-28">Total Kejadian</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {recapByClassAll.map((clsRow) => (
                            <tr
                              key={clsRow.kelas}
                              className={
                                clsRow.offendingStudentCount > 0
                                  ? 'bg-white dark:bg-slate-900'
                                  : 'bg-slate-50/40 dark:bg-slate-900/40'
                              }
                            >
                              <td className="py-3 px-3 font-mono font-extrabold">
                                <span className="inline-flex items-center justify-center rounded-lg bg-emerald-800 px-2.5 py-1 text-white">
                                  {clsRow.kelas}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-semibold text-slate-700 dark:text-slate-300">
                                {clsRow.waliKelas}
                              </td>
                              <td className="py-3 px-3">
                                {clsRow.offenders.length === 0 ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                    <Check className="w-3.5 h-3.5" />
                                    Tertib / Nihil Pelanggaran
                                  </span>
                                ) : (
                                  <div className="space-y-1.5">
                                    {clsRow.offenders.map((stuOff) => (
                                      <div
                                        key={stuOff.studentId}
                                        className="rounded-lg border border-amber-200 dark:border-slate-700 bg-amber-50/50 dark:bg-slate-800/70 p-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
                                      >
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setSelectedStudentId(stuOff.studentId)}
                                            className="font-extrabold text-slate-900 dark:text-white hover:text-amber-700 underline decoration-dotted cursor-pointer text-left"
                                          >
                                            {stuOff.studentName}
                                          </button>
                                          <span className="rounded bg-amber-600 text-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
                                            {stuOff.totalKali}x Melanggar
                                          </span>
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                          {stuOff.violations.map((vItem) => (
                                            <span
                                              key={vItem.kode}
                                              className="inline-flex items-center gap-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-200"
                                            >
                                              <strong className="font-mono text-amber-700 dark:text-amber-400">
                                                [{vItem.kode}]
                                              </strong>
                                              <span>{vItem.deskripsi}</span>
                                              <span className="font-mono text-[10px] text-slate-500">
                                                ({vItem.kali}x · {vItem.dates.join(', ')})
                                              </span>
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-bold">
                                {clsRow.offendingStudentCount} Anak
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-extrabold text-amber-700 dark:text-amber-400">
                                {clsRow.totalKali} Kali
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: RAPORT BUDAYA SEKOLAH (SESUAI PDF & LOGO AL AZHAR UPLOAD TERAKHIR)
          ===================================================================== */}
      {activeTab === 'RAPORT_BUDAYA' && (
        <div className="space-y-5">
          {/* Toolbar Cetak, Upload Logo & Pengaturan Penandatangan Raport Budaya */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 no-print shadow-2xs">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {/* Upload / Ganti Gambar Logo Raport Budaya Sekolah */}
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>
                  {schoolSettings.logoAlAzharUrl
                    ? 'Ganti Gambar Logo'
                    : 'Upload Gambar Logo'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    readCertificateFile(f, (url) => {
                      updateSchoolSettings({
                        ...schoolSettings,
                        logoAlAzharUrl: url,
                      });
                      triggerBanner(
                        'Gambar Logo berhasil diunggah dan dipasang pada Raport Budaya Sekolah & Sampul Buku Budaya!'
                      );
                    });
                  }}
                  className="hidden"
                />
              </label>

              {schoolSettings.logoAlAzharUrl && (
                <button
                  type="button"
                  onClick={() => {
                    updateSchoolSettings({
                      ...schoolSettings,
                      logoAlAzharUrl: undefined,
                    });
                    triggerBanner('Gambar logo telah dihapus.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 font-semibold text-red-600 hover:bg-red-100 cursor-pointer"
                  title="Hapus Gambar Logo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Logo</span>
                </button>
              )}

              {!isStudentRole && (
                <button
                  type="button"
                  onClick={() => setShowRaportSettingsPanel(!showRaportSettingsPanel)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>
                    {showRaportSettingsPanel
                      ? 'Tutup Pengaturan Koordinator & TTD'
                      : 'Atur Tanggal, Koordinator Budaya & TTD'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBudayaReportHtml}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh HTML</span>
              </button>

              <button
                type="button"
                onClick={handleCetakBudayaPrint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                title="Langsung Cetak Print Halaman Raport Budaya Sekolah Saja Ukuran F4 (215 x 330 mm) ke Dialog Print Komputer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Print (F4)</span>
              </button>

              <button
                type="button"
                disabled={isGeneratingBudayaPdf}
                onClick={handleCetakBudayaPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer shadow-xs"
                title="Cetak & Unduh File PDF Halaman Raport Budaya Sekolah A4"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>
                  {isGeneratingBudayaPdf ? 'Membuat PDF...' : 'Cetak PDF'}
                </span>
              </button>
            </div>
          </div>

          {/* Expandable Settings Panel for Raport Budaya Sekolah */}
          {!isStudentRole && showRaportSettingsPanel && (
            <div className="rounded-2xl border border-amber-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 no-print shadow-xs text-xs">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Pengaturan Tanggal, Kepala Sekolah & Koordinator Budaya Sekolah
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Semester
                  </label>
                  <input
                    type="text"
                    value={schoolSettings.semester}
                    onChange={(e) =>
                      updateSchoolSettings({
                        ...schoolSettings,
                        semester: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tahun Ajaran
                  </label>
                  <input
                    type="text"
                    value={schoolSettings.tahunPelajaran}
                    onChange={(e) =>
                      updateSchoolSettings({
                        ...schoolSettings,
                        tahunPelajaran: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tempat & Tanggal Raport
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={schoolSettings.reportPlaceDate}
                      onChange={(e) =>
                        updateSchoolSettings({
                          ...schoolSettings,
                          reportPlaceDate: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
                    />
                    <input
                      type="date"
                      onChange={(e) => {
                        if (!e.target.value) return;
                        updateSchoolSettings({
                          ...schoolSettings,
                          reportPlaceDate: formatIsoToPlaceDate(
                            e.target.value,
                            schoolSettings.reportPlaceDate
                          ),
                        });
                      }}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Koordinator Budaya Sekolah
                  </label>
                  <input
                    type="text"
                    value={
                      schoolSettings.budayaCoordinatorName ??
                      'Wiswaskito Nugroho, S.Pd.'
                    }
                    onChange={(e) =>
                      updateSchoolSettings({
                        ...schoolSettings,
                        budayaCoordinatorName: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-bold text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    NIK Koordinator Budaya Sekolah
                  </label>
                  <input
                    type="text"
                    value={
                      schoolSettings.budayaCoordinatorNik ?? 'NIK. 08.04.0159'
                    }
                    onChange={(e) =>
                      updateSchoolSettings({
                        ...schoolSettings,
                        budayaCoordinatorNik: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Kepala Sekolah
                  </label>
                  <input
                    type="text"
                    value={schoolSettings.principalName}
                    onChange={(e) =>
                      updateSchoolSettings({
                        ...schoolSettings,
                        principalName: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Upload TTD Kepala Sekolah
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      readCertificateFile(f, (url) => {
                        updateSchoolSettings({
                          ...schoolSettings,
                          principalSignatureUrl: url,
                        });
                      });
                    }}
                    className="w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-emerald-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Upload TTD Koordinator Budaya
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      readCertificateFile(f, (url) => {
                        updateSchoolSettings({
                          ...schoolSettings,
                          budayaCoordinatorSignatureUrl: url,
                        });
                      });
                    }}
                    className="w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-emerald-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              A4 SHEET: LAPORAN PELAKSANAAN BUDAYA SEKOLAH (EXACT PDF MATCH)
              ================================================================= */}
          <div className="flex justify-center">
            <div
              id="alazhar-budaya-report-sheet"
              className="print-only-sheet report-safe-zone relative w-full max-w-[215mm] min-h-[330mm] bg-white text-black shadow-xl border border-neutral-200 select-text overflow-hidden box-border"
            >
              {/* Floating Top-Right 'Cetak Print' & 'Cetak PDF' Quick Action Bar inside Preview Sheet (Hidden on Print via .no-print) */}
              <div className="no-print absolute top-3 right-3 z-30 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCetakBudayaPrint}
                  className="no-print inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white hover:bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-800 shadow-md transition-colors cursor-pointer"
                  title="Langsung Cetak Print Halaman Raport Budaya Saja Ukuran F4 (215 x 330 mm)"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Print (F4)</span>
                </button>
                <button
                  type="button"
                  disabled={isGeneratingBudayaPdf}
                  onClick={handleCetakBudayaPdf}
                  className="no-print inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-md transition-colors cursor-pointer"
                  title="Cetak & Unduh PDF Halaman Raport Budaya"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>{isGeneratingBudayaPdf ? 'Membuat PDF...' : 'Cetak PDF'}</span>
                </button>
              </div>
              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  {/* TOP CENTER LOGO (Upload Gambar Logo langsung di lembar raport) */}
                  <div className="flex flex-col items-center justify-center mb-3">
                    {schoolSettings.logoAlAzharUrl ? (
                      <div className="flex flex-col items-center">
                        <img
                          src={schoolSettings.logoAlAzharUrl}
                          alt="Logo Sekolah"
                          className="w-[78px] h-[78px] object-contain mx-auto"
                        />
                        <div className="no-print mt-1 flex items-center gap-1.5">
                          <label className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer">
                            <Upload className="w-2.5 h-2.5" />
                            <span>Ganti Logo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                readCertificateFile(f, (url) => {
                                  updateSchoolSettings({
                                    ...schoolSettings,
                                    logoAlAzharUrl: url,
                                  });
                                  triggerBanner('Gambar Logo berhasil diperbarui!');
                                });
                              }}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              updateSchoolSettings({
                                ...schoolSettings,
                                logoAlAzharUrl: undefined,
                              });
                            }}
                            className="inline-flex items-center gap-0.5 rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                            title="Hapus Logo"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Empty space when printed if no logo uploaded */}
                        <div className="hidden print:block h-[60px]" />
                        <label className="no-print w-24 h-24 rounded-xl border-2 border-dashed border-emerald-600 bg-emerald-50/50 hover:bg-emerald-50 flex flex-col items-center justify-center p-2 text-emerald-800 cursor-pointer transition-colors">
                          <Upload className="w-5 h-5 text-emerald-700 mb-1" />
                          <span className="text-[10px] font-bold leading-tight text-center">
                            Upload Gambar Logo
                          </span>
                          <span className="text-[8px] text-slate-500 mt-0.5">
                            Klik Pilih File
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              readCertificateFile(f, (url) => {
                                updateSchoolSettings({
                                  ...schoolSettings,
                                  logoAlAzharUrl: url,
                                });
                                triggerBanner(
                                  'Gambar Logo berhasil diunggah dan dipasang pada Raport Budaya Sekolah!'
                                );
                              });
                            }}
                            className="hidden"
                          />
                        </label>
                      </>
                    )}
                  </div>

                  {/* TITLE BLOCK MATCHING PDF PAGE 1 */}
                  <div className="text-center space-y-0.5 mb-5">
                    <h2 className="text-sm sm:text-[15px] font-extrabold tracking-wide text-black uppercase leading-snug">
                      LAPORAN PELAKSANAAN BUDAYA SEKOLAH
                    </h2>
                    <h3 className="text-sm sm:text-[15px] font-extrabold tracking-wide text-black uppercase leading-snug">
                      {schoolSettings.schoolName}
                    </h3>
                    <div className="text-sm sm:text-[14.5px] font-extrabold text-black leading-snug">
                      Tahun Ajaran {schoolSettings.tahunPelajaran}
                    </div>
                  </div>

                  {/* STUDENT IDENTITY METADATA */}
                  <div className="mb-4 text-xs sm:text-[12px] space-y-1 max-w-xl">
                    <div className="grid grid-cols-12 items-baseline">
                      <div className="col-span-4 sm:col-span-3 text-black">Nama Murid</div>
                      <div className="col-span-1 text-center">:</div>
                      <div className="col-span-7 sm:col-span-8 font-bold text-black">
                        {activeStudent.name}
                      </div>
                    </div>
                    <div className="grid grid-cols-12 items-baseline">
                      <div className="col-span-4 sm:col-span-3 text-black">
                        No. Induk / NISN
                      </div>
                      <div className="col-span-1 text-center">:</div>
                      <div className="col-span-7 sm:col-span-8 font-bold text-black">
                        {activeStudent.nis} / {activeStudent.nisn}
                      </div>
                    </div>
                    <div className="grid grid-cols-12 items-baseline">
                      <div className="col-span-4 sm:col-span-3 text-black">Kelas</div>
                      <div className="col-span-1 text-center">:</div>
                      <div className="col-span-7 sm:col-span-8 font-bold text-black">
                        {activeStudent.kelas}
                      </div>
                    </div>
                    <div className="grid grid-cols-12 items-baseline">
                      <div className="col-span-4 sm:col-span-3 text-black">Semester</div>
                      <div className="col-span-1 text-center">:</div>
                      <div className="col-span-7 sm:col-span-8 font-bold text-black">
                        {schoolSettings.semester}
                      </div>
                    </div>
                  </div>

                  {/* INTRODUCTORY PARAGRAPH MATCHING PDF */}
                  <p className="text-xs sm:text-[12px] text-black leading-relaxed text-justify mb-4">
                    Berdasarkan laporan pelaksanaan budaya sekolah yang dijalankan oleh murid SMP Islam Al Azhar 21 Sukoharjo selama semester{' '}
                    {schoolSettings.semester.toLowerCase().includes('dua') ||
                    schoolSettings.semester.includes('2')
                      ? '2'
                      : '1'}{' '}
                    tahun ajaran {schoolSettings.tahunPelajaran}, maka kami selaku koordinator budaya sekolah menyampaikan bahwa ananda mendapatkan catatan penghargaan dan pelanggaran sebagai berikut:
                  </p>

                  {/* ===========================================================
                      I. PENGHARGAAN (10 ROWS TABLE)
                      =========================================================== */}
                  <div className="mb-4">
                    <div className="text-xs sm:text-[12.5px] font-bold text-black mb-1.5 flex items-center gap-3">
                      <span>I.</span>
                      <span>PENGHARGAAN</span>
                    </div>
                    <table className="w-full border-collapse border-[1.5px] border-black text-xs sm:text-[11.5px]">
                      <thead>
                        <tr className="text-black font-bold">
                          <th className="border-[1.5px] border-black py-1 px-2 text-center w-[7%]">
                            No
                          </th>
                          <th className="border-[1.5px] border-black py-1 px-3 text-center w-[93%]">
                            Deskripsi
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {tenAwardRows.map((row) => (
                          <tr key={row.no} className="h-[23px]">
                            <td className="border-[1.5px] border-black px-2 py-0.5 text-center text-black">
                              {row.no}
                            </td>
                            <td className="border-[1.5px] border-black px-2.5 py-0.5 text-left text-black">
                              {row.deskripsi}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* ===========================================================
                      II. PELANGGARAN (10 ROWS TABLE: No | Kode | Deskripsi | Kategori | Jml)
                      =========================================================== */}
                  <div className="mb-4">
                    <div className="text-xs sm:text-[12.5px] font-bold text-black mb-1.5 flex items-center gap-3">
                      <span>II.</span>
                      <span>PELANGGARAN</span>
                    </div>
                    <table className="w-full border-collapse border-[1.5px] border-black text-xs sm:text-[11.5px]">
                      <thead>
                        <tr className="text-black font-bold">
                          <th className="border-[1.5px] border-black py-1 px-1.5 text-center w-[7%]">
                            No
                          </th>
                          <th className="border-[1.5px] border-black py-1 px-1.5 text-center w-[9%]">
                            Kode
                          </th>
                          <th className="border-[1.5px] border-black py-1 px-3 text-center w-[66%]">
                            Deskripsi
                          </th>
                          <th className="border-[1.5px] border-black py-1 px-1.5 text-center w-[12%]">
                            Kategori
                          </th>
                          <th className="border-[1.5px] border-black py-1 px-1.5 text-center w-[6%]">
                            Jml
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {tenViolationRows.map((row) => (
                          <tr key={row.no} className="h-[23px]">
                            <td className="border-[1.5px] border-black px-1.5 py-0.5 text-center text-black">
                              {row.no}
                            </td>
                            <td className="border-[1.5px] border-black px-1.5 py-0.5 text-center font-mono text-black">
                              {row.kode}
                            </td>
                            <td className="border-[1.5px] border-black px-2.5 py-0.5 text-left text-black">
                              {row.deskripsi}
                            </td>
                            <td className="border-[1.5px] border-black px-1.5 py-0.5 text-center text-black">
                              {row.kategori}
                            </td>
                            <td className="border-[1.5px] border-black px-1.5 py-0.5 text-center font-mono text-black">
                              {row.jml}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* SIGNATURES FOOTER MATCHING PDF */}
                <div className="mt-4 grid grid-cols-2 gap-6 text-center text-xs text-black">
                  {/* Left: Principal */}
                  <div className="flex flex-col items-center">
                    <div>Mengetahui,</div>
                    <div>Kepala SMP Islam Al Azhar 21</div>
                    <div className="h-16 flex items-center justify-center my-1">
                      {schoolSettings.principalSignatureUrl ? (
                        <img
                          src={schoolSettings.principalSignatureUrl}
                          alt="TTD Kepala Sekolah"
                          className="max-h-14 max-w-[150px] object-contain mx-auto"
                        />
                      ) : !isStudentRole ? (
                        <label className="no-print inline-flex items-center gap-1 rounded border border-dashed border-slate-300 px-2.5 py-1 text-[10px] text-slate-400 hover:border-emerald-600 hover:text-emerald-700 cursor-pointer">
                          <Upload className="w-3 h-3" />
                          <span>Upload TTD Kepala</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              readCertificateFile(f, (url) => {
                                updateSchoolSettings({
                                  ...schoolSettings,
                                  principalSignatureUrl: url,
                                });
                              });
                            }}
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

                  {/* Right: Koordinator Budaya Sekolah */}
                  <div className="flex flex-col items-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <span>{schoolSettings.reportPlaceDate}</span>
                      {!isStudentRole && (
                        <label
                          className="no-print inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                          title="Klik untuk ubah tanggal raport"
                        >
                          <Calendar className="w-2.5 h-2.5" />
                          <span>Ubah Tgl</span>
                          <input
                            type="date"
                            onChange={(e) => {
                              if (!e.target.value) return;
                              updateSchoolSettings({
                                ...schoolSettings,
                                reportPlaceDate: formatIsoToPlaceDate(
                                  e.target.value,
                                  schoolSettings.reportPlaceDate
                                ),
                              });
                            }}
                            className="sr-only"
                          />
                        </label>
                      )}
                    </div>
                    <div>Koordinator Budaya Sekolah</div>
                    <div className="h-16 flex items-center justify-center my-1">
                      {schoolSettings.budayaCoordinatorSignatureUrl ||
                      schoolSettings.coordinatorSignatureUrl ? (
                        <img
                          src={
                            schoolSettings.budayaCoordinatorSignatureUrl ||
                            schoolSettings.coordinatorSignatureUrl
                          }
                          alt="TTD Koordinator Budaya Sekolah"
                          className="max-h-14 max-w-[150px] object-contain mx-auto"
                        />
                      ) : !isStudentRole ? (
                        <label className="no-print inline-flex items-center gap-1 rounded border border-dashed border-slate-300 px-2.5 py-1 text-[10px] text-slate-400 hover:border-emerald-600 hover:text-emerald-700 cursor-pointer">
                          <Upload className="w-3 h-3" />
                          <span>Upload TTD Koordinator</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              readCertificateFile(f, (url) => {
                                updateSchoolSettings({
                                  ...schoolSettings,
                                  budayaCoordinatorSignatureUrl: url,
                                });
                              });
                            }}
                            className="hidden"
                          />
                        </label>
                      ) : null}
                    </div>
                    <div className="font-bold underline decoration-black underline-offset-2">
                      {schoolSettings.budayaCoordinatorName ||
                        'Wiswaskito Nugroho, S.Pd.'}
                    </div>
                    <div className="mt-0.5">
                      {schoolSettings.budayaCoordinatorNik || 'NIK. 08.04.0159'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* =====================================================================
            TAB 4: BUKU BUDAYA SEKOLAH INTERACTIVE FLIPBOOK
            ===================================================================== */}
        {activeTab === 'BUKU_FLIP' && <BukuBudayaFlipbook />}
      </div>

      {/* =====================================================================
          MODAL POP-UP INPUT PELANGGARAN SISWA (KONSEP INPUT HAFALAN APLIKASI TAHFIZH)
          ===================================================================== */}
      {isViolationInputModalOpen && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-5 no-print overflow-y-auto"
          onClick={() => setIsViolationInputModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border-2 border-amber-300 dark:border-slate-700 shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Jendela Pop-Up ala Input Setoran Hafalan Aplikasi Tahfizh */}
            <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-emerald-700 px-5 py-4 text-white flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-extrabold text-base shrink-0 border border-white/30">
                  {modalActiveStudent.kelas}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                      Jendela Input Pelanggaran Budaya Sekolah
                    </span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-mono font-bold">
                      Semester {selectedSemester}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold mt-0.5">
                    {modalActiveStudent.name} — Kelas {modalActiveStudent.kelas} (NIS: {modalActiveStudent.nis})
                  </h2>
                  <p className="text-[11px] text-white/90">
                    Akumulasi Saat Ini (Sem {selectedSemester.split(' ')[0]}):{' '}
                    <strong>Ringan {modalTotalRingan}x</strong> ·{' '}
                    <strong>Sedang {modalTotalSedang + Math.floor(modalTotalRingan / 4)}x</strong> ·{' '}
                    <strong>Berat {modalTotalBerat}x</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsViolationInputModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
                title="Tutup Jendela Pop-Up"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleAddViolationSubmit}
              className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs"
            >
              {/* Bagian Pemilihan Murid: Filter Kelas, Pencarian Nama Anak & Daftar Nama Murid */}
              <div className="space-y-3 rounded-2xl border border-amber-200/90 dark:border-amber-900/50 bg-gradient-to-br from-amber-50/50 via-white to-slate-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/40 p-3.5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-amber-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-amber-600 text-white flex items-center justify-center font-black text-[11px]">
                      1
                    </span>
                    <label className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Pilih Murid yang Dicatat Pelanggaran
                    </label>
                  </div>

                  {/* Semester Akumulasi Selector */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Semester:</span>
                    <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                      {(['1 (Satu)', '2 (Dua)'] as const).map((sem) => (
                        <button
                          key={sem}
                          type="button"
                          onClick={() => handleSelectSemester(sem)}
                          className={`py-1 px-2.5 rounded-md text-[11px] font-extrabold transition-colors cursor-pointer ${
                            selectedSemester === sem
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                          }`}
                        >
                          Sem {sem.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Filter Kelas dan Kotak Pencarian Nama Anak */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  {/* Dropdown Filter Kelas */}
                  <div className="sm:col-span-5">
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Filter Kelas ({ALL_CLASSES.length} Rombel):
                    </label>
                    <select
                      value={modalStudentKelasFilter}
                      onChange={(e) => setModalStudentKelasFilter(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 cursor-pointer"
                    >
                      <option value="ALL">Semua Kelas ({students.length} Siswa)</option>
                      <optgroup label="Filter Per Jenjang">
                        <option value="JENJANG_7">Semua Kelas 7 (7A - 7E)</option>
                        <option value="JENJANG_8">Semua Kelas 8 (8A - 8E)</option>
                        <option value="JENJANG_9">Semua Kelas 9 (9A - 9E)</option>
                      </optgroup>
                      <optgroup label="Kelas Spesifik">
                        {ALL_CLASSES.map((kls) => {
                          const count = students.filter((s) => s.kelas === kls).length;
                          return (
                            <option key={kls} value={kls}>
                              {kls} ({count} siswa)
                            </option>
                          );
                        })}
                      </optgroup>
                    </select>
                  </div>

                  {/* Input Pencarian Nama Anak / NIS */}
                  <div className="sm:col-span-7">
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Cari Nama Anak / NIS:
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={modalStudentSearch}
                        onChange={(e) => setModalStudentSearch(e.target.value)}
                        placeholder="Ketik nama anak atau NIS (contoh: Abigail, Fathan, 4321)..."
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500"
                      />
                      {modalStudentSearch && (
                        <button
                          type="button"
                          onClick={() => setModalStudentSearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Jenjang Badges / Filter Cepat */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mr-1">
                    Cepat:
                  </span>
                  {[
                    { label: 'Semua Rombel', val: 'ALL' },
                    { label: 'Kelas 7 (A–E)', val: 'JENJANG_7' },
                    { label: 'Kelas 8 (A–E)', val: 'JENJANG_8' },
                    { label: 'Kelas 9 (A–E)', val: 'JENJANG_9' },
                  ].map((btn) => (
                    <button
                      key={btn.val}
                      type="button"
                      onClick={() => setModalStudentKelasFilter(btn.val)}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                        modalStudentKelasFilter === btn.val
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-amber-400'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                  <span className="ml-auto text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Ditemukan: <strong className="text-amber-600 dark:text-amber-400">{modalFilteredStudents.length}</strong> anak
                  </span>
                </div>

                {/* DAFTAR NAMA ANAK: Scrollable Interactive Grid Cards */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1 p-1 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80">
                    {modalFilteredStudents.length > 0 ? (
                      modalFilteredStudents.map((stu) => {
                        const isSelected = stu.id === modalActiveStudent.id;
                        const vCount = violationCountByStudent.get(stu.id) || 0;
                        return (
                          <button
                            key={stu.id}
                            type="button"
                            onClick={() => {
                              setModalSelectedStudentId(stu.id);
                              setSelectedStudentId(stu.id);
                            }}
                            className={`text-left rounded-xl border p-2.5 transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                              isSelected
                                ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/60 ring-2 ring-amber-500/30 shadow-xs'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-amber-300 hover:bg-amber-50/40 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-[11px] shrink-0 ${
                                  isSelected
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                }`}
                              >
                                {stu.kelas.split(' ')[0]}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {stu.name}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {stu.kelas} · NIS: {stu.nis}
                                </div>
                              </div>
                            </div>
                            <div className="shrink-0 flex flex-col items-end gap-1">
                              {isSelected ? (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-600 text-white text-[9px] font-black uppercase tracking-wider">
                                  <Check className="w-2.5 h-2.5" /> Terpilih
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Pilih</span>
                              )}
                              {vCount > 0 ? (
                                <span className="rounded px-1.5 py-0.5 font-mono text-[9px] font-extrabold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                                  {vCount}x Catatan
                                </span>
                              ) : (
                                <span className="rounded px-1.5 py-0.5 text-[9px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                                  0 Catatan
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="col-span-full py-6 text-center text-slate-400 text-xs">
                        Tidak ditemukan murid dengan filter kelas / pencarian &ldquo;{modalStudentSearch}&rdquo;.
                      </div>
                    )}
                  </div>

                  {/* Highlight banner Murid Aktif yang sedang dipilih */}
                  <div className="rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-500/10 dark:bg-amber-950/30 px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-extrabold text-amber-900 dark:text-amber-200">
                        Murid Terpilih:
                      </span>
                      <span className="font-black text-slate-900 dark:text-white truncate">
                        [{modalActiveStudent.kelas}] {modalActiveStudent.name} (NIS: {modalActiveStudent.nis})
                      </span>
                    </div>
                    <div className="shrink-0 font-bold text-[11px] text-amber-800 dark:text-amber-300">
                      Ringan {modalTotalRingan}x · Sedang {modalTotalSedang + Math.floor(modalTotalRingan / 4)}x · Berat {modalTotalBerat}x
                    </div>
                  </div>
                </div>
              </div>

              {/* Bagian 2: Filter Aspek & Pilih Cepat Kode Pelanggaran (Grid Kartu seperti Pilih Surah/Ayat di Tahfizh) */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="font-extrabold text-slate-800 dark:text-slate-200">
                    2. Pilih Aspek & Kode Pelanggaran ({filteredMasterCodes.length} Kode Tersedia)
                  </span>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={violationSearch}
                      onChange={(e) => setViolationSearch(e.target.value)}
                      placeholder="Cari kode (A1, B1, D9) atau kata..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Tombol Aspek Tata Tertib */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      'ALL',
                      'Keagamaan',
                      'Kedisiplinan',
                      'Kebersihan',
                      'Kerapian',
                      'Ketertiban',
                      'Perilaku',
                    ] as const
                  ).map((asp) => (
                    <button
                      key={asp}
                      type="button"
                      onClick={() => setAspectFilter(asp)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        aspectFilter === asp
                          ? 'bg-emerald-700 text-white shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {asp === 'ALL' ? 'Semua Kode' : asp}
                    </button>
                  ))}
                </div>

                {/* Grid Kartu Kode Pelanggaran (Klik untuk Memilih Kode) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1 pt-1">
                  {filteredMasterCodes.map((c) => {
                    const isSelectedCode =
                      customKodeInput.trim().toUpperCase() === c.kode.toUpperCase();
                    const existingAcc = studentViolations.find(
                      (v) => v.kode.toUpperCase() === c.kode.toUpperCase()
                    );
                    return (
                      <button
                        key={c.kode}
                        type="button"
                        onClick={() => handleSelectViolationCode(c.kode)}
                        className={`text-left rounded-xl border p-2.5 transition-all cursor-pointer flex items-start justify-between gap-2 ${
                          isSelectedCode
                            ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/50 ring-2 ring-amber-500/30'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-amber-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-extrabold ${
                                isSelectedCode
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-slate-900 dark:bg-slate-700 text-white'
                              }`}
                            >
                              {c.kode}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                c.tingkatan === 'Ringan'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : c.tingkatan === 'Sedang'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              }`}
                            >
                              {c.kategoriDetail}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-1 line-clamp-2">
                            {c.jenisPelanggaran}
                          </div>
                        </div>
                        {existingAcc && (
                          <span className="shrink-0 rounded-md bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                            Sudah {existingAcc.jumlahKali}x
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bagian 3: Kode Terpilih, Stepper Jumlah Kejadian (+/-) & Simulasi Akumulasi Semester */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                <div className="sm:col-span-3">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    3. Kode Pelanggaran *
                  </label>
                  <input
                    type="text"
                    required
                    value={customKodeInput}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setCustomKodeInput(val);
                      const match = violationCodes.find(
                        (c) => c.kode.toUpperCase() === val.trim()
                      );
                      if (match) {
                        setSelectedKode(match.kode);
                        setViolationDeskripsi(match.jenisPelanggaran);
                        setViolationSeverity(match.tingkatan);
                        setViolationKategoriLabel(match.kategoriDetail);
                        setViolationCatatan(match.konsekuensi || '');
                      }
                    }}
                    placeholder="B1 / A4"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm font-extrabold text-slate-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tambah Jumlah Kejadian (+Jml) *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(1, violationJumlahKali - 1);
                        setViolationJumlahKali(next);
                      }}
                      className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-extrabold text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-200 cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      required
                      value={violationJumlahKali}
                      onChange={(e) => {
                        const count = Math.max(1, parseInt(e.target.value, 10) || 1);
                        setViolationJumlahKali(count);
                        const projectedTotal =
                          (modalCurrentCodeAccumulatedItem?.jumlahKali || 0) + count;
                        if (violationSeverity === 'Ringan' && projectedTotal >= 8) {
                          setViolationKategoriLabel('Sedang 2');
                        } else if (violationSeverity === 'Ringan' && projectedTotal >= 4) {
                          setViolationKategoriLabel('Sedang 1');
                        }
                      }}
                      className="w-full text-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 font-mono text-sm font-extrabold text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(30, violationJumlahKali + 1);
                        setViolationJumlahKali(next);
                        const projectedTotal =
                          (modalCurrentCodeAccumulatedItem?.jumlahKali || 0) + next;
                        if (violationSeverity === 'Ringan' && projectedTotal >= 8) {
                          setViolationKategoriLabel('Sedang 2');
                        } else if (violationSeverity === 'Ringan' && projectedTotal >= 4) {
                          setViolationKategoriLabel('Sedang 1');
                        }
                      }}
                      className="w-9 h-9 rounded-lg bg-amber-600 hover:bg-amber-700 font-extrabold text-sm text-white cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 p-2.5 flex flex-col justify-center">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    Kalkulasi Akumulasi Semester {selectedSemester.split(' ')[0]}
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-200 mt-0.5 font-mono">
                    Sebelumnya:{' '}
                    <strong>{modalCurrentCodeAccumulatedItem?.jumlahKali || 0}x</strong> + Input:{' '}
                    <strong>{Math.max(1, violationJumlahKali)}x</strong> ={' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      Total {(modalCurrentCodeAccumulatedItem?.jumlahKali || 0) + Math.max(1, violationJumlahKali)}x
                    </strong>
                  </div>
                </div>
              </div>

              {/* Bagian 4: Tingkatan, Label Kategori Raport & Tanggal Kejadian */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tingkatan Pelanggaran *
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Ringan', 'Sedang', 'Berat'] as const).map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => {
                          setViolationSeverity(sev);
                          setViolationKategoriLabel(sev);
                        }}
                        className={`py-2 px-2 rounded-lg text-xs font-extrabold border transition-all cursor-pointer ${
                          violationSeverity === sev
                            ? sev === 'Ringan'
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : sev === 'Sedang'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Label Kolom Kategori Raport
                  </label>
                  <select
                    value={violationKategoriLabel}
                    onChange={(e) => setViolationKategoriLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-bold text-slate-900 dark:text-white"
                  >
                    <option value="Ringan">Ringan</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Sedang 1">Sedang 1</option>
                    <option value="Sedang 2">Sedang 2</option>
                    <option value="Sedang 3">Sedang 3</option>
                    <option value="Berat">Berat</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Kejadian
                  </label>
                  <input
                    type="date"
                    value={violationDate}
                    onChange={(e) => setViolationDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Bagian 5: Deskripsi Pelanggaran & Konsekuensi Pembinaan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    5. Keterangan / Deskripsi Pelanggaran *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={violationDeskripsi}
                    onChange={(e) => setViolationDeskripsi(e.target.value)}
                    placeholder="Deskripsi pelanggaran yang akan tampil di Raport Budaya Sekolah..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Konsekuensi / Sanksi Pembinaan
                  </label>
                  <textarea
                    rows={2}
                    value={violationCatatan}
                    onChange={(e) => setViolationCatatan(e.target.value)}
                    placeholder="Contoh: Ditegur & pembinaan wali kelas..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Footer Pop-Up: Opsi Tetap Buka & Tombol Simpan / Batal */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepViolationModalOpen}
                    onChange={(e) => setKeepViolationModalOpen(e.target.checked)}
                    className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Tetap buka jendela pop-up setelah simpan (input beruntun)</span>
                </label>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsViolationInputModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {modalCurrentCodeAccumulatedItem
                        ? `Simpan & Akumulasikan Kode ${customKodeInput.toUpperCase()} (Total ${
                            modalCurrentCodeAccumulatedItem.jumlahKali + violationJumlahKali
                          }x)`
                        : `Simpan Pelanggaran Kode ${customKodeInput.toUpperCase()}`}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* =====================================================================
          MODAL PREVIEW SERTIFIKAT / PIAGAM PENGHARGAAN
          ===================================================================== */}
      {previewCertificate && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 no-print overflow-y-auto"
          onClick={() => setPreviewCertificate(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Sertifikat Penghargaan: {previewCertificate.title}
                </h3>
                {previewCertificate.fileName && (
                  <p className="text-xs text-slate-500">{previewCertificate.fileName}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewCertificate.url}
                  download={previewCertificate.fileName || 'Sertifikat_Penghargaan.jpg'}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewCertificate(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-100 dark:bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              {previewCertificate.url.startsWith('data:application/pdf') ? (
                <iframe
                  src={previewCertificate.url}
                  title={previewCertificate.title}
                  className="w-full h-[65vh] rounded border border-slate-300"
                />
              ) : (
                <img
                  src={previewCertificate.url}
                  alt={previewCertificate.title}
                  className="max-h-[68vh] w-auto object-contain rounded shadow-md"
                />
              )}
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Visual F4 Print Preview Modal for Raport Budaya Sekolah */}
      <F4PrintPreviewModal
        isOpen={isBudayaF4PrintPreviewOpen}
        onClose={() => setIsBudayaF4PrintPreviewOpen(false)}
        elementId="alazhar-budaya-report-sheet"
        reportType="budaya"
        documentTitle={`Raport Budaya Sekolah - ${activeStudent.name} (${activeStudent.kelas})`}
        pdfFileName={budayaPdfFileName}
        studentName={activeStudent.name}
        studentKelas={activeStudent.kelas}
        studentId={activeStudent.id}
        semester={selectedSemester}
        studentsList={filteredStudents}
        onSelectStudent={!isStudentRole ? setSelectedStudentId : undefined}
        onPrintTriggered={(res) => {
          if (res === 'print_tab_opened') {
            triggerBanner(
              `Membuka halaman cetak Raport Budaya Sekolah Ukuran F4 (${activeStudent.name}) ke dialog print komputer...`
            );
          } else if (res === 'pdf_fallback') {
            triggerBanner(
              `File PDF Raport Budaya Sekolah Ukuran F4 (${budayaPdfFileName}) otomatis diunduh untuk dicetak.`
            );
          }
        }}
      />
    </div>
  );
};
