import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Check,
  Download,
  Edit3,
  Filter,
  Hash,
  Key,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  Share2,
  RotateCcw,
  ShieldCheck,
  CheckSquare,
  Square,
  FileText,
  Send,
  GraduationCap,
  Shield,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName } from '../data/initialData';
import { HomeroomTeacher, SchoolSettings, StudentProfile, UserAccount, UserRole } from '../types';
import { CsvUserUploadPanel } from './CsvUserUploadModal';
import { compressImageForUpload, AssetType } from '../utils/imageCompressor';
import { ShareAccountModal } from './ShareAccountModal';
import { StudentCredentialShareModal } from './StudentCredentialShareModal';
import { ModalPortal } from './ModalPortal';

export const AdminMasterView: React.FC = () => {
  const {
    accounts,
    currentUser,
    loginWithAccount,
    homeroomTeachers,
    addHomeroomTeacher,
    updateHomeroomTeacher,
    deleteHomeroomTeacher,
    getHomeroomTeacherByClass,
    syncHomeroomTeachersToFirestore,
    syncStudentsToFirestore,
    students,
    addStudent,
    updateStudent,
    deleteStudent,
    addUserAccount,
    updateUserAccount,
    deleteUserAccount,
    syncUsersWithMasterData,
    syncTahfizhAndAdabData,
    syncAllDataNow,
    pullAllDataFromFirestore,
    schoolSettings,
    updateSchoolSettings,
    dailyLogs,
    examRecords,
    budayaAwards,
    budayaViolations,
    attendanceRecords,
    waAttendanceLogs,
    resetOperationalData,
    resetAllMasterAndOperationalData,
    standardizeStudentCredentialsWithNis,
    setSingleStudentCredentialsToNis,
    lastSyncTime,
    firebaseSyncStatus,
    syncTransportMode,
    lastSyncError,
    pendingSyncCount,
    flushPendingSyncs,
  } = useApp();

  const [formSettings, setFormSettings] = useState(schoolSettings);
  const [uploadingAsset, setUploadingAsset] = useState<string | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isHostingModalOpen, setIsHostingModalOpen] = useState(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);

  // Reset & Bersihkan Data Operasional (Mulai dari Nol)
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetOptions, setResetOptions] = useState({
    dailyLogs: true,
    exams: true,
    attendance: true,
    violations: true,
    awards: true,
  });
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [isResettingOperational, setIsResettingOperational] = useState(false);

  // Reset Total Data Master & Operasional (Kosongkan ke 0, Sisakan Admin)
  const [isFullResetModalOpen, setIsFullResetModalOpen] = useState(false);
  const [fullResetConfirmText, setFullResetConfirmText] = useState('');
  const [isResettingFullMaster, setIsResettingFullMaster] = useState(false);

  // Synchronize formSettings with latest schoolSettings from Firestore & storage
  useEffect(() => {
    setFormSettings(schoolSettings);
  }, [schoolSettings]);

  const handleUploadBrandingImage = async (
    field: keyof SchoolSettings,
    type: AssetType,
    label: string,
    file?: File
  ) => {
    if (!file) return;
    setUploadingAsset(field as string);
    try {
      const compressedDataUrl = await compressImageForUpload(file, type);
      const next: SchoolSettings = {
        ...formSettings,
        ...schoolSettings,
        [field]: compressedDataUrl,
        ...(field === 'reportBorderImageUrl'
          ? { reportBorderStyle: 'custom-image' as const }
          : {}),
      };
      setFormSettings(next);
      updateSchoolSettings(next);
      triggerNotice(`✓ ${label} berhasil dioptimasi dan disinkronkan ke Cloud Firebase!`);
    } catch (err: any) {
      console.error(`Gagal mengunggah ${label}:`, err);
      triggerNotice(`Gagal mengunggah ${label}: ${err?.message || 'Format tidak didukung'}`);
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleClearBrandingImage = (field: keyof SchoolSettings, label: string) => {
    const next: SchoolSettings = {
      ...formSettings,
      ...schoolSettings,
      [field]: '',
    };
    setFormSettings(next);
    updateSchoolSettings(next);
    triggerNotice(`${label} berhasil dihapus.`);
  };
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [isSyncingWk, setIsSyncingWk] = useState(false);
  const [isPullingCloud, setIsPullingCloud] = useState(false);
  const [isFlushingPending, setIsFlushingPending] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNis, setNewNis] = useState('4321-2223088');
  const [newNisn, setNewNisn] = useState('0104410088');
  const [newKelas, setNewKelas] = useState('7A Tahfizh');
  const [newParent, setNewParent] = useState('');
  const [newPhone, setNewPhone] = useState('0812-3344-5566');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'success' | 'warning' | 'error'>('success');
  const noticeTimerRef = React.useRef<number | null>(null);

  // Homeroom teacher filter & inline edit state
  const [jenjangTab, setJenjangTab] = useState<'ALL' | '7' | '8' | '9'>('ALL');
  const [editingWkId, setEditingWkId] = useState<string | null>(null);
  const [draftWk, setDraftWk] = useState<HomeroomTeacher | null>(null);

  // Wali Kelas Modals & Form State (Tambah Baru, Edit Modal, Hapus)
  const [isAddWkModalOpen, setIsAddWkModalOpen] = useState(false);
  const [editingWkModal, setEditingWkModal] = useState<HomeroomTeacher | null>(null);
  const [deletingWk, setDeletingWk] = useState<HomeroomTeacher | null>(null);
  const [wkModalLoading, setWkModalLoading] = useState(false);

  const [newWkName, setNewWkName] = useState('');
  const [newWkKelas, setNewWkKelas] = useState('7A Tahfizh');
  const [newWkJenjang, setNewWkJenjang] = useState<'7' | '8' | '9'>('7');
  const [newWkNik, setNewWkNik] = useState('NIK. 04.0326');
  const [newWkPhone, setNewWkPhone] = useState('0812-3456-7890');
  const [newWkUsername, setNewWkUsername] = useState('wali7a');
  const [newWkPassword, setNewWkPassword] = useState('123456');

  const [editWkPassword, setEditWkPassword] = useState('');

  // Student per-class filter & inline edit state (Tampilkan Per Kelas Saja)
  const initialClass =
    currentUser?.kelasDiampu &&
    ALL_CLASSES.includes(normalizeClassName(currentUser.kelasDiampu))
      ? normalizeClassName(currentUser.kelasDiampu)
      : (() => {
          try {
            const saved = localStorage.getItem('alazhar21_admin_class_filter');
            if (saved && (saved === 'ALL' || ALL_CLASSES.includes(normalizeClassName(saved)))) {
              return saved;
            }
          } catch {}
          return normalizeClassName(students[0]?.kelas || '7A Tahfizh');
        })();
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [draftStudent, setDraftStudent] = useState<StudentProfile | null>(null);
  const [originalStudentUsername, setOriginalStudentUsername] = useState<string>('');
  const [editingStudentModal, setEditingStudentModal] = useState<StudentProfile | null>(null);
  const [editStudentPassword, setEditStudentPassword] = useState<string>('');
  const [deletingStudent, setDeletingStudent] = useState<StudentProfile | null>(null);
  const [isSyncingStudents, setIsSyncingStudents] = useState<boolean>(false);
  const [studentActionLoading, setStudentActionLoading] = useState<boolean>(false);
  const [studentJenjangFilter, setStudentJenjangFilter] = useState<'ALL' | '7' | '8' | '9'>('ALL');
  const [studentClassFilter, setStudentClassFilter] = useState<string>(initialClass);
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [studentSortBy, setStudentSortBy] = useState<
    'NAME_ASC' | 'NAME_DESC' | 'NIS_ASC' | 'NIS_DESC' | 'NISN_ASC'
  >('NAME_ASC');
  const [studentAlphabetFilter, setStudentAlphabetFilter] = useState<string>('ALL');
  const [studentNisFilter, setStudentNisFilter] = useState<string>('');

  // Share Student Credential Card (PDF & WA)
  const [isShareCredentialModalOpen, setIsShareCredentialModalOpen] = useState(false);
  const [shareCredentialStudentId, setShareCredentialStudentId] = useState<string | undefined>(undefined);
  const [shareCredentialClass, setShareCredentialClass] = useState<string>('ALL');

  // Bulk Standardize Username & Password with NIS
  const [isNisBulkModalOpen, setIsNisBulkModalOpen] = useState(false);
  const [nisBulkClass, setNisBulkClass] = useState<string>('ALL');
  const [nisBulkFormat, setNisBulkFormat] = useState<'with-hyphen' | 'digits-only'>('with-hyphen');
  const [nisBulkPasswordMode, setNisBulkPasswordMode] = useState<'same-as-nis' | 'custom'>('same-as-nis');
  const [nisBulkCustomPassword, setNisBulkCustomPassword] = useState<string>('');
  const [isExecutingNisBulk, setIsExecutingNisBulk] = useState(false);

  // User Accounts Management state
  const [accountClassFilter, setAccountClassFilter] = useState<string>(initialClass);
  const [accountSearch, setAccountSearch] = useState('');
  const [accountSortBy, setAccountSortBy] = useState<
    'NAME_ASC' | 'NAME_DESC' | 'NIS_ASC' | 'NIS_DESC'
  >('NAME_ASC');
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [draftAcc, setDraftAcc] = useState<UserAccount | null>(null);
  const [isAddAccOpen, setIsAddAccOpen] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccUsername, setNewAccUsername] = useState('');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [newAccRole, setNewAccRole] = useState<UserRole>(UserRole.MURID);
  const [newAccNis, setNewAccNis] = useState('');
  const [newAccNisn, setNewAccNisn] = useState('');
  const [newAccKelas, setNewAccKelas] = useState('7A Tahfizh');
  const [newAccTerm, setNewAccTerm] = useState(schoolSettings.defaultTerm || 'II (Dua)');
  const [newAccParentName, setNewAccParentName] = useState('');
  const [masterViewMode, setMasterViewMode] = useState<'SISWA' | 'GURU' | 'ADMIN'>('SISWA');

  // Persist class filter across refresh
  useEffect(() => {
    try {
      localStorage.setItem('alazhar21_admin_class_filter', studentClassFilter);
    } catch {}
  }, [studentClassFilter]);

  const triggerNotice = (msg: string, tone?: 'success' | 'warning' | 'error') => {
    const inferredTone: 'success' | 'warning' | 'error' =
      tone ||
      (msg.startsWith('⚠') || msg.startsWith('Catatan:')
        ? 'warning'
        : msg.startsWith('Gagal') || msg.startsWith('Pemberitahuan:')
        ? 'error'
        : 'success');
    setNoticeTone(inferredTone);
    setSavedNotice(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSavedNotice(null);
      noticeTimerRef.current = null;
    }, inferredTone === 'success' ? 3500 : 7000);
  };

  const handleExecuteBulkNisCredentials = async () => {
    setIsExecutingNisBulk(true);
    try {
      const res = await standardizeStudentCredentialsWithNis(
        nisBulkClass,
        {
          format: nisBulkFormat,
          passwordMode: nisBulkPasswordMode,
          customPassword: nisBulkCustomPassword,
        }
      );
      triggerNotice(`✓ Berhasil memperbarui ${res.updatedCount} akun siswa ke format NIS! Tersinkron ke Cloud.`);
      setIsNisBulkModalOpen(false);
    } catch (err: any) {
      console.error('Gagal memperbarui akun NIS:', err);
      triggerNotice(`Gagal memperbarui akun NIS: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setIsExecutingNisBulk(false);
    }
  };

  const handleSetSingleStudentNis = async (st: StudentProfile) => {
    if (!st.nis || !st.nis.trim()) {
      triggerNotice(`Siswa ${st.name} belum memiliki nomor NIS.`);
      return;
    }
    const cleanNis = st.nis.trim();
    try {
      await setSingleStudentCredentialsToNis(st.id, { format: 'with-hyphen' });
      triggerNotice(`✓ Akun ${st.name} diperbarui: Username & Password = ${cleanNis}`);
    } catch (err: any) {
      triggerNotice(`Gagal memperbarui akun: ${err.message || 'Terjadi kesalahan'}`);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSchoolSettings(formSettings);
    triggerNotice('Pengaturan Identitas Sekolah & Pejabat Penandatangan Raport disimpan (menyinkronkan ke Firebase Firestore...).');
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const cleanUname = newName.trim().toLowerCase().split(' ')[0].replace(/[^a-z0-9]/g, '');
    const created = addStudent(
      {
        name: newName.trim(),
        nis: newNis.trim(),
        nisn: newNisn.trim(),
        kelas: newKelas,
        term: formSettings.defaultTerm,
        parentName: newParent.trim() || `Wali dari ${newName.trim()}`,
        parentPhone: newPhone.trim(),
        username: cleanUname,
      },
      undefined,
      (syncRes) => {
        if (syncRes.ok) {
          triggerNotice(
            `✓ Data murid baru (${created.name} - Kelas ${created.kelas}) berhasil ditambahkan dan tersinkron ke Firebase Firestore!`,
            'success'
          );
        } else {
          triggerNotice(
            `⚠ Data murid ${created.name} tersimpan LOKAL, namun GAGAL masuk ke Firebase Firestore: ${syncRes.error || 'Koneksi Firebase tidak tersedia.'}`,
            'warning'
          );
        }
      }
    );
    setNewName('');
    setNewParent('');
    setStudentClassFilter(newKelas);
    setAccountClassFilter(newKelas);
    triggerNotice(
      `Menyimpan data murid baru (${created.name} - Kelas ${created.kelas}) ke Firebase Firestore...`,
      'success'
    );
  };

  const handleSaveStudentInline = async () => {
    if (!draftStudent) return;
    try {
      const res = await updateStudent(draftStudent, originalStudentUsername || undefined);
      setEditingStudentId(null);
      setDraftStudent(null);
      setOriginalStudentUsername('');
      if (res?.error) {
        triggerNotice(`Catatan: ${res.error}. Perubahan tersimpan di perangkat lokal.`);
      } else {
        triggerNotice(
          `✓ Data murid ${draftStudent.name} (${draftStudent.kelas}) berhasil disimpan dan disinkronkan ke Firebase Firestore!`
        );
      }
    } catch (e: any) {
      triggerNotice(`Pemberitahuan: ${e?.message || 'Gagal menyimpan perubahan siswa'}`);
    }
  };

  const handleUpdateStudentModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudentModal) return;
    if (!editingStudentModal.name.trim()) {
      triggerNotice('Mohon masukkan nama murid dengan lengkap.');
      return;
    }
    setStudentActionLoading(true);
    try {
      const updatedName = editingStudentModal.name;
      const updatedKelas = editingStudentModal.kelas;
      const res = await updateStudent(
        editingStudentModal,
        originalStudentUsername || undefined,
        editStudentPassword.trim() || undefined
      );
      setStudentClassFilter(updatedKelas);
      setAccountClassFilter(updatedKelas);
      setEditingStudentModal(null);
      setEditStudentPassword('');
      setOriginalStudentUsername('');
      if (res?.error) {
        triggerNotice(
          `✓ Data murid ${updatedName} (Kelas ${updatedKelas}) berhasil diperbarui di lokal. (Cloud sync catatan: ${res.error})`
        );
      } else {
        triggerNotice(
          `✓ Data murid ${updatedName} (Kelas ${updatedKelas}) berhasil diperbarui dan disinkronkan ke Firebase Firestore!`
        );
      }
    } catch (err: any) {
      triggerNotice(`Pemberitahuan: ${err?.message || 'Gagal memperbarui data siswa'}`);
    } finally {
      setStudentActionLoading(false);
    }
  };

  const handleDeleteStudentConfirm = async () => {
    if (!deletingStudent) return;
    setStudentActionLoading(true);
    try {
      const deletedName = deletingStudent.name;
      const deletedKelas = deletingStudent.kelas;
      const res = await deleteStudent(deletingStudent.id);
      setDeletingStudent(null);
      if (res?.error) {
        triggerNotice(
          `✓ Data murid ${deletedName} (Kelas ${deletedKelas}) dan akun loginnya dihapus dari sistem. (Cloud status: ${res.error})`
        );
      } else {
        triggerNotice(
          `✓ Data murid ${deletedName} (Kelas ${deletedKelas}) dan akun loginnya berhasil dihapus dan disinkronkan ke Firebase Firestore.`
        );
      }
    } catch (err: any) {
      triggerNotice(`Pemberitahuan: ${err?.message || 'Gagal menghapus siswa'}`);
    } finally {
      setStudentActionLoading(false);
    }
  };

  const handleSyncStudents = async () => {
    setIsSyncingStudents(true);
    try {
      const res = await syncStudentsToFirestore();
      if (res.success) {
        triggerNotice(
          `✓ Berhasil menyinkronkan seluruh ${res.count} Data Siswa dan Akun User Murid ke Firebase Firestore!`
        );
      } else {
        triggerNotice(`Catatan: ${res.error || 'Gagal menyinkronkan data siswa ke cloud.'}`);
      }
    } finally {
      setIsSyncingStudents(false);
    }
  };

  const handleSaveHomeroom = () => {
    if (!draftWk) return;
    const targetWk = draftWk;
    updateHomeroomTeacher(targetWk, undefined, (syncRes) => {
      if (syncRes.ok) {
        triggerNotice(
          `✓ Data Wali Kelas ${targetWk.kelas} (${targetWk.name}) berhasil diperbarui dan tersinkron ke Firebase Firestore.`,
          'success'
        );
      } else {
        triggerNotice(
          `⚠ Data Wali Kelas ${targetWk.kelas} tersimpan LOKAL, tetapi GAGAL masuk ke Firebase Firestore: ${syncRes.error || 'Koneksi Firebase tidak tersedia.'}`,
          'warning'
        );
      }
    });
    setEditingWkId(null);
    setDraftWk(null);
    triggerNotice(`Menyimpan pembaruan Wali Kelas ${targetWk.kelas}...`, 'success');
  };

  const handleCancelEditHomeroom = () => {
    setEditingWkId(null);
    setDraftWk(null);
  };

  const handleCreateHomeroom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWkName.trim()) {
      triggerNotice('Mohon masukkan nama lengkap wali kelas.', 'warning');
      return;
    }
    if (!newWkKelas.trim()) {
      triggerNotice('Mohon masukkan nama kelas.', 'warning');
      return;
    }
    setWkModalLoading(true);
    try {
      const created = addHomeroomTeacher(
        {
          name: newWkName.trim(),
          kelas: newWkKelas.trim(),
          jenjang: newWkJenjang,
          nik: newWkNik.trim(),
          phone: newWkPhone.trim(),
          username: newWkUsername.trim().toLowerCase(),
        },
        newWkPassword.trim() || '123456',
        (syncRes) => {
          if (syncRes.ok) {
            triggerNotice(
              `✓ Data Wali Kelas ${created.kelas} (${created.name}) dan akun @${created.username} berhasil ditambahkan & tersinkron ke Firebase Firestore!`,
              'success'
            );
          } else {
            triggerNotice(
              `⚠ Data Wali Kelas ${created.kelas} tersimpan LOKAL, tetapi GAGAL masuk ke Firebase Firestore: ${syncRes.error || 'Koneksi Firebase tidak tersedia.'}`,
              'warning'
            );
          }
        }
      );
      setIsAddWkModalOpen(false);
      setNewWkName('');
      triggerNotice(
        `Menyimpan Wali Kelas ${created.kelas} (${created.name}) ke Firebase Firestore...`,
        'success'
      );
    } finally {
      setWkModalLoading(false);
    }
  };

  const handleUpdateHomeroomModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWkModal) return;
    if (!editingWkModal.name.trim()) {
      triggerNotice('Mohon masukkan nama lengkap wali kelas.', 'warning');
      return;
    }
    setWkModalLoading(true);
    try {
      const updatedKelas = editingWkModal.kelas;
      const updatedName = editingWkModal.name;
      updateHomeroomTeacher(editingWkModal, editWkPassword.trim() || undefined, (syncRes) => {
        if (syncRes.ok) {
          triggerNotice(
            `✓ Data Wali Kelas ${updatedKelas} (${updatedName}) berhasil diperbarui & tersinkron ke Firebase Firestore!`,
            'success'
          );
        } else {
          triggerNotice(
            `⚠ Data Wali Kelas ${updatedKelas} diperbarui di LOKAL, tetapi GAGAL masuk ke Firebase Firestore: ${syncRes.error || 'Koneksi Firebase tidak tersedia.'}`,
            'warning'
          );
        }
      });
      setEditingWkModal(null);
      setEditWkPassword('');
      triggerNotice(`Menyimpan Wali Kelas ${updatedKelas}...`, 'success');
    } finally {
      setWkModalLoading(false);
    }
  };

  const handleDeleteHomeroomConfirm = () => {
    if (!deletingWk) return;
    setWkModalLoading(true);
    try {
      const deletedKelas = deletingWk.kelas;
      const deletedName = deletingWk.name;
      deleteHomeroomTeacher(deletingWk.id, (syncRes) => {
        if (syncRes.ok) {
          triggerNotice(
            `✓ Data Wali Kelas ${deletedKelas} (${deletedName}) berhasil dihapus di sistem & Firebase Firestore.`,
            'success'
          );
        } else {
          triggerNotice(
            `⚠ Data Wali Kelas ${deletedKelas} dihapus di LOKAL, tetapi GAGAL terhapus di Firebase Firestore: ${syncRes.error || 'Koneksi Firebase tidak tersedia.'}`,
            'warning'
          );
        }
      });
      setDeletingWk(null);
      triggerNotice(`Menghapus Wali Kelas ${deletedKelas} dari Firebase Firestore...`, 'success');
    } finally {
      setWkModalLoading(false);
    }
  };

  const handleExecuteResetOperational = async () => {
    if (resetConfirmText.trim().toUpperCase() !== 'KOSONGKAN') {
      alert('Mohon ketik kata KOSONGKAN persis dengan huruf besar untuk mengonfirmasi.');
      return;
    }
    setIsResettingOperational(true);
    try {
      const res = await resetOperationalData({
        clearDailyLogs: resetOptions.dailyLogs,
        clearExams: resetOptions.exams,
        clearAttendance: resetOptions.attendance,
        clearViolations: resetOptions.violations,
        clearAwards: resetOptions.awards,
      });

      if (res.success) {
        setIsResetModalOpen(false);
        setResetConfirmText('');
        triggerNotice(
          `✓ Data operasional berhasil dikosongkan! (${res.clearedCount} catatan dibersihkan). Data Akun & Siswa tetap AMAN 100%.`
        );
      } else {
        triggerNotice(`Pemberitahuan: ${res.error || 'Terjadi kendala saat mengosongkan data.'}`);
      }
    } catch (err: any) {
      triggerNotice(`Gagal mengosongkan data: ${err?.message || 'Kesalahan sistem'}`);
    } finally {
      setIsResettingOperational(false);
    }
  };

  const handleExecuteFullMasterReset = async () => {
    if (fullResetConfirmText.trim().toUpperCase() !== 'HAPUS SEMUA') {
      alert('Mohon ketik kata HAPUS SEMUA persis dengan huruf besar untuk mengonfirmasi.');
      return;
    }
    setIsResettingFullMaster(true);
    try {
      const res = await resetAllMasterAndOperationalData();
      setIsFullResetModalOpen(false);
      setFullResetConfirmText('');
      triggerNotice(res.message);
    } catch (err: any) {
      triggerNotice(`Gagal reset total data master: ${err?.message || 'Kesalahan sistem'}`);
    } finally {
      setIsResettingFullMaster(false);
    }
  };

  const filteredHomerooms = homeroomTeachers.filter((wk) =>
    jenjangTab === 'ALL' ? true : wk.jenjang === jenjangTab
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Data Master Siswa, Wali Kelas (7A–9E) & Pengaturan Raport
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Kelola data wali kelas 7A–7E, 8A–8E, 9A–9E, Koordinator Program Adab ({schoolSettings.coordinatorName}), impor CSV user, dan daftar induk murid.
        </p>
      </div>

      {savedNotice && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            noticeTone === 'error'
              ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200'
              : noticeTone === 'warning'
              ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200'
              : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          {savedNotice}
        </div>
      )}

      {(firebaseSyncStatus === 'error' ||
        (pendingSyncCount > 0 && syncTransportMode === 'mysql')) && (
        <div className="rounded-xl border-2 border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="font-extrabold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {firebaseSyncStatus === 'error'
                  ? `Sinkronisasi MySQL Hostinger Bermasalah (${pendingSyncCount} antrean belum masuk database)`
                  : `Sinkronisasi MySQL Hostinger Tertunda (${pendingSyncCount} perubahan belum masuk database)`}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-800/90 dark:text-amber-200/90">
              {lastSyncError ||
                'Input data baru saat ini tersimpan di browser ini (localStorage) sambil menunggu sinkronisasi ke /api.php MySQL Hostinger.'}
            </p>
          </div>
          <button
            type="button"
            disabled={isFlushingPending}
            onClick={async () => {
              setIsFlushingPending(true);
              try {
                const res = await flushPendingSyncs();
                if (res.success) {
                  triggerNotice(
                    res.syncedCount > 0
                      ? `✓ Berhasil mengirim ${res.syncedCount} perubahan tertunda ke MySQL Hostinger!`
                      : '✓ Seluruh data sudah tersinkron dengan MySQL Hostinger.',
                    'success'
                  );
                } else {
                  triggerNotice(
                    `⚠ Belum bisa menyinkronkan ke MySQL Hostinger: ${res.error || 'Server PHP /api.php belum aktif.'}`,
                    'warning'
                  );
                }
              } finally {
                setIsFlushingPending(false);
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFlushingPending ? 'animate-spin' : ''}`} />
            <span>{isFlushingPending ? 'Mengirim Ulang...' : 'Coba Sinkron Ulang Sekarang'}</span>
          </button>
        </div>
      )}

      {/* PUSAT SINKRONISASI SEMUA DATA & DAFTAR USER */}
      <div className="rounded-2xl border-2 border-emerald-500/40 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/30 p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3.5 border-b border-emerald-100 dark:border-slate-800 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                  firebaseSyncStatus === 'connected' && syncTransportMode === 'mysql'
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                    : firebaseSyncStatus === 'error'
                    ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300'
                    : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>
                  {firebaseSyncStatus === 'connected' && syncTransportMode === 'mysql'
                    ? 'Sinkronisasi 2 Arah Aktif (MySQL Hostinger)'
                    : syncTransportMode === 'offline'
                    ? 'Mode Preview Lokal (MySQL Aktif di Hostinger)'
                    : firebaseSyncStatus === 'error'
                    ? 'Sinkronisasi MySQL Bermasalah'
                    : 'Sinkronisasi Lokal & MySQL Hostinger'}
                </span>
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {lastSyncTime
                  ? `Sinkron terakhir: ${lastSyncTime}`
                  : `Status DB: ${
                      firebaseSyncStatus === 'connected'
                        ? 'Terhubung (MySQL)'
                        : firebaseSyncStatus === 'error'
                        ? 'Gagal Terhubung'
                        : 'Penyimpanan Lokal (Preview)'
                    }`}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1.5 leading-snug">
              Pusat Sinkronisasi Semua Data & Daftar User (Siswa, Wali Kelas, Ibadah, Raport & MySQL Hostinger)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Seluruh perubahan pada <strong>Data Siswa</strong>, <strong>Data Wali Kelas (7A–9E)</strong>, dan <strong>Daftar User</strong> tersinkronisasi otomatis pada 9 kolom utama (<code className="font-mono font-bold text-emerald-700 dark:text-emerald-400">nama, username, role, nis, nisn, kelas, term, nama_ortu, no_hp</code>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const res = syncUsersWithMasterData();
                if (syncTransportMode === 'offline' || firebaseSyncStatus === 'error') {
                  triggerNotice(
                    `✓ Daftar User (${res.totalAccounts} User) diselaraskan di penyimpanan lokal (otomatis tersinkron ke MySQL saat online di Hostinger).`,
                    'warning'
                  );
                } else {
                  triggerNotice(
                    `✓ Daftar User diselaraskan! Total ${res.totalAccounts} User (${res.totalStudents} Murid, ${res.totalTeachers} Wali Kelas, Koordinator & Admin).`,
                    'success'
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-700 cursor-pointer transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Sinkronkan Daftar User</span>
            </button>

            <button
              type="button"
              disabled={isSyncingAll}
              onClick={async () => {
                setIsSyncingAll(true);
                try {
                  const res = await syncAllDataNow();
                  if (res.cloudSuccess) {
                    triggerNotice(
                      `✓ Semua data berhasil disinkronkan ke Firebase Firestore! (${res.totalAccounts} User, ${res.totalStudents} Siswa, ${res.totalTeachers} Wali Kelas, ${res.syncedLogs} Log Ibadah & ${res.cloudCount} total record).`,
                      'success'
                    );
                  } else {
                    triggerNotice(
                      `⚠ Data lokal dirapikan (${res.totalAccounts} User, ${res.totalStudents} Siswa), tetapi GAGAL masuk ke Firebase Firestore: ${res.error || 'Koneksi Firebase belum terhubung.'}`,
                      'warning'
                    );
                  }
                } finally {
                  setIsSyncingAll(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-extrabold text-white shadow-sm shadow-emerald-700/20 cursor-pointer transition-all disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAll ? 'animate-spin' : ''}`} />
              <span>
                {isSyncingAll
                  ? 'Menyinkronkan Semua Data...'
                  : 'Sinkronkan Semua Data & User Sekarang'}
              </span>
            </button>

            <button
              type="button"
              disabled={isSyncingAll || isPullingCloud}
              onClick={async () => {
                setIsPullingCloud(true);
                try {
                  const res = await pullAllDataFromFirestore();
                  if (res.success) {
                    triggerNotice(
                      `Berhasil menarik ${res.count} data terbaru dari Cloud Firebase Firestore ke perangkat ini!`
                    );
                  } else {
                    triggerNotice(`Catatan: ${res.error || 'Gagal menarik data dari cloud.'}`);
                  }
                } finally {
                  setIsPullingCloud(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-sky-600/20 cursor-pointer transition-all disabled:opacity-60"
            >
              <Download className={`w-3.5 h-3.5 ${isPullingCloud ? 'animate-spin' : ''}`} />
              <span>
                {isPullingCloud
                  ? 'Menarik Data dari Cloud...'
                  : 'Tarik Data dari Cloud (Device Ini)'}
              </span>
            </button>

            {/* Bagikan Akun Siswa & Guru (Khusus Admin pada Menu Data Master) */}
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm shadow-emerald-600/20 cursor-pointer transition-all"
              title="Bagikan Akun Login Murid & Guru via WhatsApp atau Kartu Kredensial"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Berbagi Akun Siswa & Guru (WA / QR)</span>
            </button>

            {/* Download Paket Hosting Hostinger (dist.zip) */}
            <button
              type="button"
              onClick={() => setIsHostingModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm shadow-indigo-600/20 cursor-pointer transition-all"
              title="Unduh paket siap pakai dist.zip untuk dipasang langsung ke File Manager Hostinger"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Paket Hosting Hostinger (dist.zip)</span>
            </button>
          </div>
        </div>

        {/* Ringkasan Status Sinkronisasi Seluruh Modul */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total User Aktif
            </div>
            <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">
              {accounts.length} User
            </div>
            <div className="text-[10px] text-slate-500">
              {accounts.filter((a) => a.role === UserRole.MURID).length} murid ·{' '}
              {accounts.filter((a) => a.role === UserRole.GURU).length} guru ·{' '}
              {accounts.filter((a) => a.role === UserRole.ADMIN).length} admin
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Data Siswa & User Murid
            </div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              {students.length} Siswa
            </div>
            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
              ✓ 100% Terhubung ke User
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Wali Kelas (7A–9E)
            </div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              {homeroomTeachers.length} Rombel
            </div>
            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
              ✓ Sinkron Akun Guru
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Checklist Ibadah & Adab
            </div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              {dailyLogs.length} Catatan
            </div>
            <div className="text-[10px] text-slate-500">
              Sinkron Tahfizh & Raport
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Ujian Praktik Sholat
            </div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              {examRecords.length} Evaluasi
            </div>
            <div className="text-[10px] text-slate-500">
              Gerakan, Bacaan & Doa
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Budaya & Absensi
            </div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              {budayaAwards.length + budayaViolations.length + attendanceRecords.length} Data
            </div>
            <div className="text-[10px] text-slate-500">
              {budayaAwards.length} Prestasi · {attendanceRecords.length} Absen
            </div>
          </div>
        </div>
      </div>

      {/* PUSAT BERSIHKAN / RESET DATA OPERASIONAL (MULAI DARI NOL) */}
      <div className="rounded-2xl border-2 border-rose-300 dark:border-rose-900/60 bg-gradient-to-br from-rose-50/50 via-white to-amber-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-rose-950/20 p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-rose-100 dark:border-slate-800 pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-rose-600 text-white shadow-xs">
                <Trash2 className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Kosongkan Data Operasional (Mulai dari Nol)
              </h2>
              <span className="rounded-full bg-rose-100 dark:bg-rose-950/80 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-800 dark:text-rose-300">
                Fitur Khusus Admin
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Gunakan panel ini untuk membersihkan riwayat checklist harian, ujian praktik, absensi &amp; log WA, pelanggaran, serta prestasi saat memulai semester atau tahun ajaran baru.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setResetOptions({
                  dailyLogs: true,
                  exams: true,
                  attendance: true,
                  violations: true,
                  awards: true,
                })
              }
              className="text-xs font-semibold text-rose-700 dark:text-rose-400 hover:underline px-2 py-1 cursor-pointer"
            >
              Pilih Semua
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={() =>
                setResetOptions({
                  dailyLogs: false,
                  exams: false,
                  attendance: false,
                  violations: false,
                  awards: false,
                })
              }
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline px-2 py-1 cursor-pointer"
            >
              Batal Pilih
            </button>
          </div>
        </div>

        {/* Jaminan Keamanan Data User */}
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/40 p-3.5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="font-extrabold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <span>JAMINAN KEAMANAN DATA POKOK &amp; USER:</span>
              <span className="rounded bg-emerald-200 dark:bg-emerald-800 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900 dark:text-emerald-100">
                100% AMAN &amp; TIDAK DIHAPUS
              </span>
            </div>
            <p className="text-emerald-800 dark:text-emerald-300 leading-relaxed">
              Seluruh <strong>{accounts.length} Akun Pengguna</strong> (Admin, Guru, Wali Kelas, dan Murid), <strong>{students.length} Profil Siswa Induk (Kelas 7A–9E)</strong>, <strong>{homeroomTeachers.length} Data Wali Kelas</strong>, serta <strong>Pengaturan &amp; Logo Sekolah</strong> TIDAK AKAN PERNAH DIHAPUS. Hanya catatan transaksi yang dipilih di bawah ini yang akan dibersihkan.
            </p>
          </div>
        </div>

        {/* 5 Kategori Opsi Hapus */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* 1. Checklist Harian */}
          <div
            onClick={() =>
              setResetOptions((prev) => ({ ...prev, dailyLogs: !prev.dailyLogs }))
            }
            className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
              resetOptions.dailyLogs
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 ring-1 ring-rose-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                {resetOptions.dailyLogs ? (
                  <CheckSquare className="w-4 h-4 text-rose-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>Checklist Harian</span>
              </span>
              <span className="font-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200">
                {dailyLogs.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              Log sholat wajib, rawatib, dhuha, tahajud, tilawah, tahfizh, dan pembiasaan adab.
            </p>
          </div>

          {/* 2. Praktik Ujian Sholat */}
          <div
            onClick={() =>
              setResetOptions((prev) => ({ ...prev, exams: !prev.exams }))
            }
            className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
              resetOptions.exams
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 ring-1 ring-rose-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                {resetOptions.exams ? (
                  <CheckSquare className="w-4 h-4 text-rose-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>Ujian Praktik</span>
              </span>
              <span className="font-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200">
                {examRecords.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              Nilai evaluasi gerakan, bacaan sholat, dan doa harian siswa dari guru penguji.
            </p>
          </div>

          {/* 3. Absensi & Log WA */}
          <div
            onClick={() =>
              setResetOptions((prev) => ({ ...prev, attendance: !prev.attendance }))
            }
            className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
              resetOptions.attendance
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 ring-1 ring-rose-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                {resetOptions.attendance ? (
                  <CheckSquare className="w-4 h-4 text-rose-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>Absen &amp; Log WA</span>
              </span>
              <span className="font-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200">
                {attendanceRecords.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              Scan barcode/RFID/fingerprint kedatangan, kepulangan, sholat, dan {waAttendanceLogs.length} riwayat kirim WA.
            </p>
          </div>

          {/* 4. Pelanggaran Budaya */}
          <div
            onClick={() =>
              setResetOptions((prev) => ({ ...prev, violations: !prev.violations }))
            }
            className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
              resetOptions.violations
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 ring-1 ring-rose-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                {resetOptions.violations ? (
                  <CheckSquare className="w-4 h-4 text-rose-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>Pelanggaran</span>
              </span>
              <span className="font-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200">
                {budayaViolations.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              Riwayat poin pelanggaran tata tertib dan adab sekolah siswa.
            </p>
          </div>

          {/* 5. Penghargaan / Prestasi */}
          <div
            onClick={() =>
              setResetOptions((prev) => ({ ...prev, awards: !prev.awards }))
            }
            className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
              resetOptions.awards
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 ring-1 ring-rose-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                {resetOptions.awards ? (
                  <CheckSquare className="w-4 h-4 text-rose-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>Penghargaan</span>
              </span>
              <span className="font-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200">
                {budayaAwards.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              Prestasi, poin kebaikan, dan bintang adab budaya 5S yang diraih murid.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Total catatan terpilih yang akan dikosongkan:{' '}
            <span className="font-bold text-rose-700 dark:text-rose-400">
              {(resetOptions.dailyLogs ? dailyLogs.length : 0) +
                (resetOptions.exams ? examRecords.length : 0) +
                (resetOptions.attendance ? attendanceRecords.length : 0) +
                (resetOptions.violations ? budayaViolations.length : 0) +
                (resetOptions.awards ? budayaAwards.length : 0)}{' '}
              catatan
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFullResetConfirmText('');
                setIsFullResetModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-rose-600 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-4 py-2 text-xs font-extrabold text-rose-700 dark:text-rose-300 cursor-pointer transition-all"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Hapus Semua Data Master &amp; Operasional (Reset Total ke 0)...</span>
            </button>

            <button
              type="button"
              disabled={
                !resetOptions.dailyLogs &&
                !resetOptions.exams &&
                !resetOptions.attendance &&
                !resetOptions.violations &&
                !resetOptions.awards
              }
              onClick={() => {
                setResetConfirmText('');
                setIsResetModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm shadow-rose-600/30 cursor-pointer transition-all"
            >
              <Trash2 className="w-4 h-4" />
              <span>Kosongkan Data Terpilih &amp; Mulai dari Nol...</span>
            </button>
          </div>
        </div>
      </div>

      {/* DATA WALI KELAS 7A-7E, 8A-8E, 9A-9E */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Users className="w-5 h-5 text-emerald-600 shrink-0" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Data Wali Kelas & Musyrif Adab/Tahfizh ({homeroomTeachers.length} Rombel)
              </h2>
              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                Cloud Sync Aktif
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Koordinator Program Adab: <strong className="text-slate-800 dark:text-slate-200">{schoolSettings.coordinatorName}</strong> ({schoolSettings.coordinatorNik}) · Tersinkron langsung dengan Database Cloud Firebase Firestore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNewWkName('');
                setNewWkKelas('7A Tahfizh');
                setNewWkJenjang('7');
                setNewWkNik('NIK. 04.0326');
                setNewWkPhone('0812-3456-7890');
                setNewWkUsername('wali7a');
                setNewWkPassword('123456');
                setIsAddWkModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Wali Kelas</span>
            </button>

            <button
              type="button"
              disabled={isSyncingWk}
              onClick={async () => {
                setIsSyncingWk(true);
                try {
                  const res = await syncHomeroomTeachersToFirestore();
                  if (res.success) {
                    triggerNotice(
                      `✓ Berhasil menyinkronkan seluruh ${homeroomTeachers.length} Data Wali Kelas ke Cloud Firebase Firestore!`
                    );
                  } else {
                    triggerNotice(`Catatan: ${res.error || 'Gagal menyinkronkan data wali kelas ke cloud.'}`);
                  }
                } finally {
                  setIsSyncingWk(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/70 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900 cursor-pointer transition-colors shadow-2xs disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingWk ? 'animate-spin' : ''}`} />
              <span>{isSyncingWk ? 'Menyinkronkan...' : 'Sinkronkan ke Firebase'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { key: 'ALL', label: `Semua (${homeroomTeachers.length})` },
                  { key: '7', label: `Kelas 7 (${homeroomTeachers.filter((w) => w.jenjang === '7').length})` },
                  { key: '8', label: `Kelas 8 (${homeroomTeachers.filter((w) => w.jenjang === '8').length})` },
                  { key: '9', label: `Kelas 9 (${homeroomTeachers.filter((w) => w.jenjang === '9').length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setJenjangTab(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    jenjangTab === tab.key
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 font-semibold whitespace-nowrap">
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-3">Nama Wali Kelas</th>
                <th className="py-3 px-3">NIK</th>
                <th className="py-3 px-3">No. Telepon / WA</th>
                <th className="py-3 px-3">Username Login</th>
                <th className="py-3 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredHomerooms.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Belum ada data wali kelas untuk kategori ini.
                  </td>
                </tr>
              ) : (
                filteredHomerooms.map((wk) => {
                  const isEditing = editingWkId === wk.id && draftWk;
                  return (
                    <tr
                      key={wk.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftWk.kelas}
                            onChange={(e) =>
                              setDraftWk({ ...draftWk, kelas: e.target.value })
                            }
                            className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono font-bold"
                          />
                        ) : (
                          `Kelas ${wk.kelas}`
                        )}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftWk.name}
                            onChange={(e) =>
                              setDraftWk({ ...draftWk, name: e.target.value })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        ) : (
                          wk.name
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftWk.nik}
                            onChange={(e) =>
                              setDraftWk({ ...draftWk, nik: e.target.value })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          wk.nik
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftWk.phone}
                            onChange={(e) =>
                              setDraftWk({ ...draftWk, phone: e.target.value })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          wk.phone
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftWk.username}
                            onChange={(e) =>
                              setDraftWk({ ...draftWk, username: e.target.value.toLowerCase() })
                            }
                            className="w-24 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          `@${wk.username}`
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={handleSaveHomeroom}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Simpan</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEditHomeroom}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                <span>Batal</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWkModal({ ...wk });
                                  setEditWkPassword('');
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title="Ubah Data Wali Kelas"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Ubah</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setDeletingWk(wk)}
                                className="inline-flex items-center gap-1 rounded-md border border-rose-200 dark:border-rose-900/50 px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                title="Hapus Wali Kelas"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Hapus</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  loginWithAccount(`usr-${wk.id}`);
                                  triggerNotice(`Beralih ke akun Wali Kelas ${wk.kelas} (${wk.name}).`);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-600 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Masuk</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: TAMBAH WALI KELAS BARU */}
      {isAddWkModalOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Tambah Wali Kelas Baru
                  </h3>
                  <p className="text-xs text-slate-500">
                    Data wali kelas & akun login akan tersinkron langsung ke Cloud Firebase.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddWkModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateHomeroom} className="space-y-4">
              {/* Quick Class Selection Chips */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Pilih Cepat Rombongan Belajar (Rombel):
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                  {ALL_CLASSES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setNewWkKelas(c);
                        const j = (c.startsWith('8') ? '8' : c.startsWith('9') ? '9' : '7') as '7' | '8' | '9';
                        setNewWkJenjang(j);
                        setNewWkUsername(`wali${c.slice(0, 2).toLowerCase()}`);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                        newWkKelas === c
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Rombel / Kelas <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newWkKelas}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewWkKelas(val);
                      const j = val.startsWith('8') ? '8' : val.startsWith('9') ? '9' : '7';
                      setNewWkJenjang(j as '7' | '8' | '9');
                      setNewWkUsername(`wali${val.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)}`);
                    }}
                    placeholder="Contoh: 7A Tahfizh"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tingkat / Jenjang
                  </label>
                  <select
                    value={newWkJenjang}
                    onChange={(e) => setNewWkJenjang(e.target.value as '7' | '8' | '9')}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="7">Kelas 7</option>
                    <option value="8">Kelas 8</option>
                    <option value="9">Kelas 9</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap & Gelar Wali Kelas <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newWkName}
                  onChange={(e) => setNewWkName(e.target.value)}
                  placeholder="Contoh: Ahmad Dahlan, S.Pd.I., M.Pd."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NIK / NIP
                  </label>
                  <input
                    type="text"
                    value={newWkNik}
                    onChange={(e) => setNewWkNik(e.target.value)}
                    placeholder="NIK. 04.0326"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={newWkPhone}
                    onChange={(e) => setNewWkPhone(e.target.value)}
                    placeholder="0812-3456-7890"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 space-y-3">
                <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5" />
                  <span>Akun Akses Login Wali Kelas:</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Username Login <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newWkUsername}
                      onChange={(e) => setNewWkUsername(e.target.value.toLowerCase().trim())}
                      placeholder="wali7a"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Password Login
                    </label>
                    <input
                      type="text"
                      value={newWkPassword}
                      onChange={(e) => setNewWkPassword(e.target.value)}
                      placeholder="Default: 123456"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddWkModalOpen(false)}
                  disabled={wkModalLoading}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={wkModalLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {wkModalLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan ke Cloud...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan & Sinkronkan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL: UBAH DATA WALI KELAS */}
      {editingWkModal && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Ubah Data Wali Kelas
                  </h3>
                  <p className="text-xs text-slate-500">
                    Perubahan langsung disinkronkan ke Database Cloud Firebase.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingWkModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateHomeroomModal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kelas yang Diampu
                  </label>
                  <input
                    type="text"
                    required
                    value={editingWkModal.kelas}
                    onChange={(e) =>
                      setEditingWkModal({ ...editingWkModal, kelas: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tingkat / Jenjang
                  </label>
                  <select
                    value={editingWkModal.jenjang}
                    onChange={(e) =>
                      setEditingWkModal({
                        ...editingWkModal,
                        jenjang: e.target.value as '7' | '8' | '9',
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="7">Kelas 7</option>
                    <option value="8">Kelas 8</option>
                    <option value="9">Kelas 9</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap Wali Kelas & Musyrif
                </label>
                <input
                  type="text"
                  required
                  value={editingWkModal.name}
                  onChange={(e) =>
                    setEditingWkModal({ ...editingWkModal, name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NIK / NIP
                  </label>
                  <input
                    type="text"
                    value={editingWkModal.nik}
                    onChange={(e) =>
                      setEditingWkModal({ ...editingWkModal, nik: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={editingWkModal.phone}
                    onChange={(e) =>
                      setEditingWkModal({ ...editingWkModal, phone: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-blue-600" />
                  <span>Kredensial Akun Login:</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Username Login
                    </label>
                    <input
                      type="text"
                      required
                      value={editingWkModal.username}
                      onChange={(e) =>
                        setEditingWkModal({
                          ...editingWkModal,
                          username: e.target.value.toLowerCase().trim(),
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Reset Password (Opsional)
                    </label>
                    <input
                      type="text"
                      value={editWkPassword}
                      onChange={(e) => setEditWkPassword(e.target.value)}
                      placeholder="Biarkan kosong jika tidak ubah"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingWkModal(null)}
                  disabled={wkModalLoading}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={wkModalLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {wkModalLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL: KONFIRMASI HAPUS WALI KELAS */}
      {deletingWk && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="p-2.5 rounded-full bg-rose-100 dark:bg-rose-950/60">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Hapus Data Wali Kelas?
                </h3>
                <p className="text-xs text-slate-500">
                  Konfirmasi penghapusan data dan akun login
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 p-4 mb-4 text-xs text-rose-900 dark:text-rose-200 space-y-1.5">
              <p>
                Anda akan menghapus data Wali Kelas <strong>Kelas {deletingWk.kelas}</strong>:
              </p>
              <div className="font-semibold text-slate-900 dark:text-white pl-2 border-l-2 border-rose-400">
                • Nama: {deletingWk.name}<br />
                • NIK: {deletingWk.nik}<br />
                • Akun: @{deletingWk.username}
              </div>
              <p className="text-[11px] text-rose-700 dark:text-rose-300 pt-1">
                Data penugasan dan akun login akan dihapus secara permanen dari sistem dan disinkronkan langsung ke Cloud Firebase.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingWk(null)}
                disabled={wkModalLoading}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteHomeroomConfirm}
                disabled={wkModalLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-60"
              >
                {wkModalLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Menghapus dari Cloud...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Hapus Wali Kelas</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL: UBAH DATA SISWA & AKUN LOGIN */}
      {editingStudentModal && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Ubah Data Siswa & Akun Login
                  </h3>
                  <p className="text-xs text-slate-500">
                    Perubahan langsung disinkronkan ke Database Cloud Firebase Firestore &amp; Akun Login Murid.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudentModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStudentModal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap Siswa <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingStudentModal.name}
                  onChange={(e) =>
                    setEditingStudentModal({ ...editingStudentModal, name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kelas / Rombel <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editingStudentModal.kelas}
                    onChange={(e) =>
                      setEditingStudentModal({
                        ...editingStudentModal,
                        kelas: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white cursor-pointer"
                  >
                    {ALL_CLASSES.map((kls) => (
                      <option key={kls} value={kls}>
                        Kelas {kls}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Semester / Term
                  </label>
                  <input
                    type="text"
                    value={editingStudentModal.term || 'II (Dua)'}
                    onChange={(e) =>
                      setEditingStudentModal({ ...editingStudentModal, term: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NIS
                  </label>
                  <input
                    type="text"
                    value={editingStudentModal.nis}
                    onChange={(e) =>
                      setEditingStudentModal({ ...editingStudentModal, nis: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NISN
                  </label>
                  <input
                    type="text"
                    value={editingStudentModal.nisn}
                    onChange={(e) =>
                      setEditingStudentModal({ ...editingStudentModal, nisn: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Orang Tua / Wali
                  </label>
                  <input
                    type="text"
                    value={editingStudentModal.parentName}
                    onChange={(e) =>
                      setEditingStudentModal({
                        ...editingStudentModal,
                        parentName: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Telepon / WhatsApp Ortu
                  </label>
                  <input
                    type="text"
                    value={editingStudentModal.parentPhone}
                    onChange={(e) =>
                      setEditingStudentModal({
                        ...editingStudentModal,
                        parentPhone: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 space-y-3">
                <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5" />
                  <span>Kredensial Akun Login Murid & Orang Tua:</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        Username Login <span className="text-rose-500">*</span>
                      </label>
                      {editingStudentModal.nis && (
                        <button
                          type="button"
                          onClick={() => {
                            const cleanNis = editingStudentModal.nis.trim();
                            setEditingStudentModal({
                              ...editingStudentModal,
                              username: cleanNis,
                            });
                            setEditStudentPassword(cleanNis);
                          }}
                          className="text-[10px] text-emerald-700 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
                          title="Isi username dan reset password sama persis dengan nomor NIS"
                        >
                          ⚡ Gunakan NIS ({editingStudentModal.nis})
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      value={editingStudentModal.username}
                      onChange={(e) =>
                        setEditingStudentModal({
                          ...editingStudentModal,
                          username: e.target.value.toLowerCase().trim(),
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Reset Password (Opsional)
                    </label>
                    <input
                      type="text"
                      value={editStudentPassword}
                      onChange={(e) => setEditStudentPassword(e.target.value)}
                      placeholder="Biarkan kosong jika tidak ubah"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingStudentModal(null)}
                  disabled={studentActionLoading}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={studentActionLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {studentActionLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan ke Cloud...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan & Sinkronkan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL: KONFIRMASI HAPUS SISWA */}
      {deletingStudent && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="p-2.5 rounded-full bg-rose-100 dark:bg-rose-950/60">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Hapus Data Siswa?
                </h3>
                <p className="text-xs text-slate-500">
                  Konfirmasi penghapusan data dan akun login siswa
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 p-4 mb-4 text-xs text-rose-900 dark:text-rose-200 space-y-1.5">
              <p>
                Anda akan menghapus data siswa dari <strong>Kelas {deletingStudent.kelas}</strong>:
              </p>
              <div className="font-semibold text-slate-900 dark:text-white pl-2 border-l-2 border-rose-400 space-y-0.5">
                <div>• Nama: {deletingStudent.name}</div>
                <div>• NIS / NISN: {deletingStudent.nis} / {deletingStudent.nisn}</div>
                <div>• Akun Login: @{deletingStudent.username}</div>
                <div>• Orang Tua: {deletingStudent.parentName} ({deletingStudent.parentPhone})</div>
              </div>
              <p className="text-[11px] text-rose-700 dark:text-rose-300 pt-1">
                Data profil murid, penugasan, dan akun login akan dihapus secara permanen dari sistem dan disinkronkan langsung ke Cloud Firebase.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingStudent(null)}
                disabled={studentActionLoading}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteStudentConfirm}
                disabled={studentActionLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-60"
              >
                {studentActionLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Menghapus dari Cloud...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Hapus Siswa</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* CSV Bulk User Upload Section */}
      <CsvUserUploadPanel onImportSuccess={(msg) => triggerNotice(msg)} />

      {/* School & Report Card Signatory Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Pengaturan Header & Penandatangan Raport Adab
            </h2>
            <Settings className="w-4 h-4 text-slate-400" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Satuan Pendidikan
              </label>
              <input
                type="text"
                value={formSettings.schoolName}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, schoolName: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white font-semibold"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Semester
              </label>
              <input
                type="text"
                value={formSettings.semester}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, semester: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tahun Ajaran
              </label>
              <input
                type="text"
                value={formSettings.tahunPelajaran}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, tahunPelajaran: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Term Default
              </label>
              <input
                type="text"
                value={formSettings.defaultTerm}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, defaultTerm: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tempat & Tanggal Cetak Raport
              </label>
              <input
                type="text"
                value={formSettings.reportPlaceDate}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, reportPlaceDate: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Kepala Sekolah
              </label>
              <input
                type="text"
                value={formSettings.principalName}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, principalName: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                NIK Kepala Sekolah
              </label>
              <input
                type="text"
                value={formSettings.principalNik}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, principalNik: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Koordinator Program Adab
              </label>
              <input
                type="text"
                value={formSettings.coordinatorName}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, coordinatorName: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                NIK Koordinator Program Adab
              </label>
              <input
                type="text"
                value={formSettings.coordinatorNik}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, coordinatorNik: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white"
              />
            </div>

            {/* Upload Logo Sekolah Utama (Logo Awal & Kiri Atas), Logo Yayasan, Bismillah & Border Raport */}
            <div className="sm:col-span-2 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div className="font-bold text-slate-900 dark:text-white">
                  Upload Logo Sekolah Utama, Logo Yayasan, Bismillah, Border Raport & TTD
                </div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                  ✓ Kompresi otomatis & sinkronisasi langsung ke Cloud Firebase
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* 1. Logo Sekolah Utama */}
                <div className="rounded-xl border border-emerald-200 dark:border-slate-700 bg-emerald-50/50 dark:bg-slate-800/40 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-emerald-950 dark:text-emerald-300 text-xs">
                      Logo Sekolah Utama (Aplikasi, Login & Raport)
                    </label>
                    {uploadingAsset === 'logoAlAzharUrl' && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 animate-pulse font-semibold">
                        Mengompres & Menyimpan...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0">
                      {formSettings.logoAlAzharUrl ? (
                        <img
                          src={formSettings.logoAlAzharUrl}
                          alt="Logo Sekolah Utama"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400 text-center">Belum ada</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingAsset === 'logoAlAzharUrl'}
                        onChange={(e) =>
                          handleUploadBrandingImage(
                            'logoAlAzharUrl',
                            'logo',
                            'Logo Sekolah Utama',
                            e.target.files?.[0]
                          )
                        }
                        className="w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-emerald-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800 cursor-pointer disabled:opacity-50"
                      />
                      {formSettings.logoAlAzharUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearBrandingImage('logoAlAzharUrl', 'Logo Sekolah Utama')}
                          className="text-[11px] text-rose-600 hover:text-rose-800 dark:text-rose-400 font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Hapus Logo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Logo Yayasan / Makarim */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                      Logo Yayasan / Makarim (Kanan Atas)
                    </label>
                    {uploadingAsset === 'logoYayasanUrl' && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 animate-pulse font-semibold">
                        Mengompres & Menyimpan...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0">
                      {formSettings.logoYayasanUrl ? (
                        <img
                          src={formSettings.logoYayasanUrl}
                          alt="Logo Yayasan"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400 text-center">Belum ada</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingAsset === 'logoYayasanUrl'}
                        onChange={(e) =>
                          handleUploadBrandingImage(
                            'logoYayasanUrl',
                            'logo',
                            'Logo Yayasan',
                            e.target.files?.[0]
                          )
                        }
                        className="w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-emerald-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800 cursor-pointer disabled:opacity-50"
                      />
                      {formSettings.logoYayasanUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearBrandingImage('logoYayasanUrl', 'Logo Yayasan')}
                          className="text-[11px] text-rose-600 hover:text-rose-800 dark:text-rose-400 font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Hapus Logo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Gambar Tulisan Bismillah */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                      Gambar Tulisan Bismillah (Kop Raport)
                    </label>
                    {uploadingAsset === 'bismillahImageUrl' && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 animate-pulse font-semibold">
                        Mengompres & Menyimpan...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-20 h-14 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0">
                      {formSettings.bismillahImageUrl ? (
                        <img
                          src={formSettings.bismillahImageUrl}
                          alt="Bismillah"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400 text-center">Belum ada</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingAsset === 'bismillahImageUrl'}
                        onChange={(e) =>
                          handleUploadBrandingImage(
                            'bismillahImageUrl',
                            'bismillah',
                            'Gambar Bismillah',
                            e.target.files?.[0]
                          )
                        }
                        className="w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-emerald-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800 cursor-pointer disabled:opacity-50"
                      />
                      {formSettings.bismillahImageUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearBrandingImage('bismillahImageUrl', 'Gambar Bismillah')}
                          className="text-[11px] text-rose-600 hover:text-rose-800 dark:text-rose-400 font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Hapus Gambar
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4. Gambar Border / Bingkai Raport */}
                <div className="rounded-xl border border-amber-200 dark:border-slate-700 bg-amber-50/40 dark:bg-slate-800/40 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-amber-950 dark:text-amber-300 text-xs">
                      Gambar Border / Bingkai Raport (A4)
                    </label>
                    {uploadingAsset === 'reportBorderImageUrl' && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 animate-pulse font-semibold">
                        Mengompres & Menyimpan...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0">
                      {formSettings.reportBorderImageUrl ? (
                        <img
                          src={formSettings.reportBorderImageUrl}
                          alt="Border Raport"
                          className="max-h-full max-w-full object-contain rounded"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400 text-center">Belum ada</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingAsset === 'reportBorderImageUrl'}
                        onChange={(e) =>
                          handleUploadBrandingImage(
                            'reportBorderImageUrl',
                            'border',
                            'Border Raport',
                            e.target.files?.[0]
                          )
                        }
                        className="w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-amber-600 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-amber-700 cursor-pointer disabled:opacity-50"
                      />
                      {formSettings.reportBorderImageUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearBrandingImage('reportBorderImageUrl', 'Border Raport')}
                          className="text-[11px] text-rose-600 hover:text-rose-800 dark:text-rose-400 font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Hapus Border
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 5. File Gambar TTD Kepala Sekolah */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                      File Gambar TTD Kepala Sekolah (Transparan)
                    </label>
                    {uploadingAsset === 'principalSignatureUrl' && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 animate-pulse font-semibold">
                        Mengompres & Menyimpan...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-20 h-14 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0">
                      {formSettings.principalSignatureUrl ? (
                        <img
                          src={formSettings.principalSignatureUrl}
                          alt="TTD Kepala Sekolah"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400 text-center">Belum ada</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingAsset === 'principalSignatureUrl'}
                        onChange={(e) =>
                          handleUploadBrandingImage(
                            'principalSignatureUrl',
                            'signature',
                            'TTD Kepala Sekolah',
                            e.target.files?.[0]
                          )
                        }
                        className="w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-emerald-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800 cursor-pointer disabled:opacity-50"
                      />
                      {formSettings.principalSignatureUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearBrandingImage('principalSignatureUrl', 'TTD Kepala Sekolah')}
                          className="text-[11px] text-rose-600 hover:text-rose-800 dark:text-rose-400 font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Hapus TTD
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 6. File Gambar TTD Koordinator Adab */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                      File Gambar TTD Koordinator Adab (Transparan)
                    </label>
                    {uploadingAsset === 'coordinatorSignatureUrl' && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 animate-pulse font-semibold">
                        Mengompres & Menyimpan...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-20 h-14 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0">
                      {formSettings.coordinatorSignatureUrl ? (
                        <img
                          src={formSettings.coordinatorSignatureUrl}
                          alt="TTD Koordinator"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400 text-center">Belum ada</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingAsset === 'coordinatorSignatureUrl'}
                        onChange={(e) =>
                          handleUploadBrandingImage(
                            'coordinatorSignatureUrl',
                            'signature',
                            'TTD Koordinator Adab',
                            e.target.files?.[0]
                          )
                        }
                        className="w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-emerald-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800 cursor-pointer disabled:opacity-50"
                      />
                      {formSettings.coordinatorSignatureUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearBrandingImage('coordinatorSignatureUrl', 'TTD Koordinator Adab')}
                          className="text-[11px] text-rose-600 hover:text-rose-800 dark:text-rose-400 font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Hapus TTD
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Pengaturan Raport</span>
          </button>
        </form>

      {/* PUSAT MANAJEMEN DATA SISWA & PENGGUNA TERPADU (TANPA DUPLIKASI DATA) */}
      <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-emerald-600 text-white shadow-xs">
                <Users className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Manajemen Data Siswa &amp; Pengguna Terpadu
                </h2>
                <p className="text-xs text-slate-500">
                  Data siswa &amp; akun login tersinkronisasi 100% tanpa tabel ganda yang berulang.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMasterViewMode('SISWA');
                setIsAddAccOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                masterViewMode === 'SISWA'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Data Siswa Per Kelas ({students.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMasterViewMode('GURU');
                setAccountClassFilter('ALL');
                setNewAccRole(UserRole.GURU);
                setIsAddAccOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                masterViewMode === 'GURU'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>
                Akun Guru &amp; Tim Budaya (
                {accounts.filter((a) => a.role === UserRole.GURU || a.role === UserRole.TIM_BUDAYA).length}
                )
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMasterViewMode('ADMIN');
                setAccountClassFilter('ALL');
                setNewAccRole(UserRole.ADMIN);
                setIsAddAccOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                masterViewMode === 'ADMIN'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Akun Admin ({accounts.filter((a) => a.role === UserRole.ADMIN).length})</span>
            </button>
          </div>
        </div>

        {/* MODE SISWA: Registrasi & Tabel Siswa Per Kelas */}
        {masterViewMode === 'SISWA' && (
          <>
            {/* Add New Student Form */}
            <form
              onSubmit={handleAddStudent}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Registrasi Data Murid Baru
            </h2>
            <UserPlus className="w-4 h-4 text-slate-400" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Lengkap Murid
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Contoh: Muhammad Rayyan Al-Fatih"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nomor Induk Siswa (NIS)
              </label>
              <input
                type="text"
                value={newNis}
                onChange={(e) => setNewNis(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                NISN
              </label>
              <input
                type="text"
                value={newNisn}
                onChange={(e) => setNewNisn(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kelas (7A–7E, 8A–8E, 9A–9E)
              </label>
              <select
                value={newKelas}
                onChange={(e) => setNewKelas(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              >
                {ALL_CLASSES.map((kls) => {
                  const wk = getHomeroomTeacherByClass(kls);
                  return (
                    <option key={kls} value={kls}>
                      Kelas {kls} {wk ? `— ${wk.name}` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Orang Tua / Wali (nama_ortu)
              </label>
              <input
                type="text"
                value={newParent}
                onChange={(e) => setNewParent(e.target.value)}
                placeholder="Bpk. / Ibu ..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                No. HP Orang Tua / Wali (no_hp)
              </label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0812-3344-5566"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Murid ke Database</span>
          </button>
        </form>

      {/* Master Students Table — Filter Per Kelas atau Semua Kelas */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {studentClassFilter === 'ALL'
                    ? 'Data Siswa — Semua Rombel (7A–9E)'
                    : `Data Siswa Per Kelas — Kelas ${studentClassFilter}`}
                </span>
              </h3>
              <span className="inline-flex items-center rounded-md bg-emerald-100 dark:bg-emerald-950/70 px-2.5 py-0.5 text-xs font-mono font-bold text-emerald-800 dark:text-emerald-300">
                {
                  students.filter((s) =>
                    studentClassFilter === 'ALL'
                      ? (studentJenjangFilter === 'ALL' ? true : s.kelas.startsWith(studentJenjangFilter))
                      : normalizeClassName(s.kelas) === normalizeClassName(studentClassFilter)
                  ).length
                }{' '}
                Siswa
              </span>
              <span className="text-xs text-slate-400">
                (Total Basis Data: {students.length} Siswa)
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {studentClassFilter === 'ALL' ? (
                <span>Menampilkan data seluruh siswa terdaftar pada SMP Islam Al Azhar 21 Sukoharjo</span>
              ) : (
                <>
                  Wali Kelas {studentClassFilter}:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {getHomeroomTeacherByClass(studentClassFilter)?.name || '-'}
                  </strong>{' '}
                  ({getHomeroomTeacherByClass(studentClassFilter)?.phone || '-'})
                </>
              )}
              {' '}· Kolom:{' '}
              <code className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                nama, username, nis, nisn, kelas, term, nama_ortu, no_hp
              </code>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input across name, nim/nis, nisn, username */}
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder={
                  studentClassFilter === 'ALL'
                    ? 'Cari nama, NIM, NIS, username...'
                    : `Cari siswa di Kelas ${studentClassFilter}...`
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-8 py-1.5 text-xs text-slate-900 dark:text-white"
              />
              {studentSearch && (
                <button
                  type="button"
                  onClick={() => setStudentSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Hapus kata kunci pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Dropdown Pilih Kelas (Dengan opsi Semua Rombel) */}
            <select
              value={studentClassFilter}
              onChange={(e) => {
                const val = e.target.value;
                setStudentClassFilter(val);
                if (val !== 'ALL') {
                  setAccountClassFilter(val);
                  setNewKelas(val);
                }
              }}
              className="max-w-full sm:max-w-[270px] rounded-lg border border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 cursor-pointer"
            >
              <option value="ALL" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">
                Semua Kelas (7A–9E) — {students.length} Siswa
              </option>
              {ALL_CLASSES.map((kls) => {
                const wk = getHomeroomTeacherByClass(kls);
                const count = students.filter((s) => normalizeClassName(s.kelas) === kls).length;
                return (
                  <option key={kls} value={kls} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    Kelas {kls} ({count} Siswa) — {wk ? wk.name : '-'}
                  </option>
                );
              })}
            </select>

            {/* Tombol Atur User & Pass = NIS */}
            <button
              type="button"
              onClick={() => {
                setNisBulkClass(studentClassFilter);
                setIsNisBulkModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500 bg-indigo-50 dark:bg-indigo-950/70 px-3 py-1.5 text-xs font-bold text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900 cursor-pointer transition-colors shadow-2xs"
              title="Atur otomatis Username & Password Siswa menjadi Nomor Induk Siswa (contoh 4321-2627298)"
            >
              <Key className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Atur User &amp; Pass = NIS</span>
            </button>

            {/* Tombol Bagikan Kartu Akun (PDF & WA) */}
            <button
              type="button"
              onClick={() => {
                setShareCredentialClass(studentClassFilter);
                setShareCredentialStudentId(undefined);
                setIsShareCredentialModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer transition-colors shadow-2xs"
              title="Cetak & bagikan kartu PDF login akun siswa per siswa atau kolektif"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Bagikan Akun (PDF)</span>
            </button>

            {/* Tombol Bagikan Akun (WA / QR) */}
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer transition-colors shadow-2xs"
              title="Bagikan Akun Login Murid & Guru via WhatsApp atau QR"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Bagikan Akun (WA / QR)</span>
            </button>

            {/* Tombol Sinkronkan Siswa ke Firebase Firestore */}
            <button
              type="button"
              disabled={isSyncingStudents}
              onClick={handleSyncStudents}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/70 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900 cursor-pointer transition-colors shadow-2xs disabled:opacity-60"
              title="Sinkronkan seluruh data murid dan akun murid ke Firebase Firestore Cloud Database"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingStudents ? 'animate-spin' : ''}`} />
              <span>{isSyncingStudents ? 'Menyinkronkan...' : 'Sinkronkan Siswa ke Firebase'}</span>
            </button>
          </div>
        </div>

        {/* Baris Filter Jenjang & Tombol Pilih Kelas (7A–7E, 8A–8E, 9A–9E) */}
        <div className="px-5 py-3 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                Filter Jenjang:
              </span>
              {(
                [
                  { key: 'ALL', label: 'Semua Rombel (7A–9E)' },
                  { key: '7', label: 'Jenjang Kelas 7 (7A–7E)' },
                  { key: '8', label: 'Jenjang Kelas 8 (8A–8E)' },
                  { key: '9', label: 'Jenjang Kelas 9 (9A–9E)' },
                ] as const
              ).map((j) => (
                <button
                  key={j.key}
                  type="button"
                  onClick={() => {
                    setStudentJenjangFilter(j.key);
                    if (j.key !== 'ALL' && studentClassFilter !== 'ALL' && !studentClassFilter.startsWith(j.key)) {
                      const firstKls = normalizeClassName(`${j.key}A`);
                      setStudentClassFilter(firstKls);
                      setAccountClassFilter(firstKls);
                      setNewKelas(firstKls);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    studentJenjangFilter === j.key
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {j.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              {studentClassFilter === 'ALL' ? (
                <>Menampilkan: <strong>Semua Kelas (7A–9E)</strong></>
              ) : (
                <>Menampilkan Per Kelas: <strong>Kelas {studentClassFilter}</strong></>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              Pilih Kelas:
            </span>
            <button
              type="button"
              onClick={() => setStudentClassFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                studentClassFilter === 'ALL'
                  ? 'bg-emerald-700 text-white shadow-2xs ring-2 ring-emerald-500/30'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
              }`}
            >
              <span>Semua Rombel</span>
              <span
                className={`text-[10px] px-1 rounded ${
                  studentClassFilter === 'ALL'
                    ? 'bg-emerald-900/60 text-emerald-100'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {students.length}
              </span>
            </button>
            {ALL_CLASSES.filter((kls) =>
              studentJenjangFilter === 'ALL' ? true : kls.startsWith(studentJenjangFilter)
            ).map((kls) => {
              const count = students.filter((s) => normalizeClassName(s.kelas) === kls).length;
              const isSelected = normalizeClassName(studentClassFilter) === kls;
              return (
                <button
                  key={kls}
                  type="button"
                  onClick={() => {
                    setStudentClassFilter(kls);
                    setAccountClassFilter(kls);
                    setNewKelas(kls);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? 'bg-emerald-700 text-white shadow-2xs ring-2 ring-emerald-500/30'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                  }`}
                >
                  <span>{kls}</span>
                  <span
                    className={`text-[10px] px-1 rounded ${
                      isSelected
                        ? 'bg-emerald-900/60 text-emerald-100'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Baris Filter Abjad (A–Z), Filter NIM / NIS, & Pengurutan Data Murid */}
        <div className="px-5 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          {/* Baris Kontrol Urutan & Filter NIM */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Urutan Dropdown & Quick Sort Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
                <span>Urutkan:</span>
              </span>

              {/* Quick Sort Chips */}
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800/60 text-xs">
                <button
                  type="button"
                  onClick={() => setStudentSortBy('NAME_ASC')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    studentSortBy === 'NAME_ASC'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                  title="Urutkan Abjad Nama A ke Z"
                >
                  <ArrowUp className="w-3 h-3 text-emerald-600" />
                  <span>Abjad A–Z</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentSortBy('NAME_DESC')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    studentSortBy === 'NAME_DESC'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                  title="Urutkan Abjad Nama Z ke A"
                >
                  <ArrowDown className="w-3 h-3 text-emerald-600" />
                  <span>Abjad Z–A</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentSortBy('NIS_ASC')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    studentSortBy === 'NIS_ASC'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                  title="Urutkan Nomor Induk Siswa / NIM Terkecil (0-9)"
                >
                  <Hash className="w-3 h-3 text-emerald-600" />
                  <span>NIM/NIS ↑</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentSortBy('NIS_DESC')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    studentSortBy === 'NIS_DESC'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                  title="Urutkan Nomor Induk Siswa / NIM Terbesar (9-0)"
                >
                  <Hash className="w-3 h-3 text-emerald-600" />
                  <span>NIM/NIS ↓</span>
                </button>
              </div>

              {/* Dropdown for additional sorting options */}
              <select
                value={studentSortBy}
                onChange={(e) => setStudentSortBy(e.target.value as any)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="NAME_ASC">Abjad Nama (A–Z)</option>
                <option value="NAME_DESC">Abjad Nama (Z–A)</option>
                <option value="NIS_ASC">Nomor Induk Siswa / NIM (Terkecil 0-9)</option>
                <option value="NIS_DESC">Nomor Induk Siswa / NIM (Terbesar 9-0)</option>
                <option value="NISN_ASC">NISN (Terkecil)</option>
              </select>
            </div>

            {/* Dedicated Filter NIM / NIS Input */}
            <div className="flex items-center gap-2">
              <div className="relative w-full sm:w-48">
                <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentNisFilter}
                  onChange={(e) => setStudentNisFilter(e.target.value)}
                  placeholder="Filter NIM / NIS..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-7 pr-7 py-1 text-xs text-slate-900 dark:text-white font-mono placeholder:font-sans"
                />
                {studentNisFilter && (
                  <button
                    type="button"
                    onClick={() => setStudentNisFilter('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Hapus filter NIM/NIS"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {(studentAlphabetFilter !== 'ALL' || studentNisFilter.trim() !== '' || studentSearch.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setStudentAlphabetFilter('ALL');
                    setStudentNisFilter('');
                    setStudentSearch('');
                  }}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 cursor-pointer flex items-center gap-1 shrink-0"
                  title="Reset seluruh filter (Abjad, NIM, Pencarian)"
                >
                  <X className="w-3 h-3" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>
          </div>

          {/* Deretan Tombol Abjad A–Z */}
          <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-thin">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1 flex items-center gap-0.5">
                <Filter className="w-3 h-3 text-emerald-600" />
                <span>Filter Abjad:</span>
              </span>
              <button
                type="button"
                onClick={() => setStudentAlphabetFilter('ALL')}
                className={`px-2.5 py-0.5 rounded text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                  studentAlphabetFilter === 'ALL'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                Semua Abjad
              </button>
              {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => {
                const countForLetter = students.filter((s) => {
                  const matchClass =
                    studentClassFilter === 'ALL'
                      ? (studentJenjangFilter === 'ALL' ? true : s.kelas.startsWith(studentJenjangFilter))
                      : normalizeClassName(s.kelas) === normalizeClassName(studentClassFilter);
                  return matchClass && s.name.trim().toUpperCase().startsWith(letter);
                }).length;
                const isSelected = studentAlphabetFilter === letter;
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => setStudentAlphabetFilter(isSelected ? 'ALL' : letter)}
                    className={`min-w-6 h-6 px-1 rounded flex items-center justify-center text-[11px] font-mono font-bold shrink-0 transition-colors cursor-pointer gap-0.5 ${
                      isSelected
                        ? 'bg-emerald-700 text-white shadow-2xs ring-1 ring-emerald-500'
                        : countForLetter > 0
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                          : 'bg-slate-50 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 border border-slate-200/60 dark:border-slate-800 hover:bg-slate-100'
                    }`}
                    title={`Filter nama berawalan huruf ${letter} (${countForLetter} siswa)`}
                  >
                    <span>{letter}</span>
                    {countForLetter > 0 && !isSelected && (
                      <span className="text-[9px] text-emerald-600 font-sans opacity-70">
                        {countForLetter}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 font-semibold select-none whitespace-nowrap">
                <th className="py-3 px-2.5 w-10 text-center">No</th>
                <th
                  onClick={() =>
                    setStudentSortBy((prev) => (prev === 'NAME_ASC' ? 'NAME_DESC' : 'NAME_ASC'))
                  }
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-w-[165px]"
                  title="Klik untuk mengurutkan Nama Murid (A–Z / Z–A)"
                >
                  <div className="flex items-center gap-1.5">
                    <span>nama</span>
                    {studentSortBy === 'NAME_ASC' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
                    ) : studentSortBy === 'NAME_DESC' ? (
                      <ArrowDown className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    )}
                  </div>
                </th>
                <th className="py-3 px-2.5">username</th>
                <th
                  onClick={() =>
                    setStudentSortBy((prev) => (prev === 'NIS_ASC' ? 'NIS_DESC' : 'NIS_ASC'))
                  }
                  className="py-3 px-2.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Klik untuk mengurutkan Nomor Induk Siswa / NIM (0-9 / 9-0)"
                >
                  <div className="flex items-center gap-1.5">
                    <span>nis (nim)</span>
                    {studentSortBy === 'NIS_ASC' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
                    ) : studentSortBy === 'NIS_DESC' ? (
                      <ArrowDown className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() =>
                    setStudentSortBy((prev) => (prev === 'NISN_ASC' ? 'NAME_ASC' : 'NISN_ASC'))
                  }
                  className="py-3 px-2.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Klik untuk mengurutkan NISN"
                >
                  <div className="flex items-center gap-1.5">
                    <span>nisn</span>
                    {studentSortBy === 'NISN_ASC' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    )}
                  </div>
                </th>
                <th className="py-3 px-2.5">kelas</th>
                <th className="py-3 px-2.5">term</th>
                <th className="py-3 px-2.5 min-w-[130px]">nama_ortu</th>
                <th className="py-3 px-2.5">no_hp</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {(() => {
                const classStudents = students
                  .filter((st) => {
                    if (studentClassFilter === 'ALL') {
                      return studentJenjangFilter === 'ALL'
                        ? true
                        : st.kelas.startsWith(studentJenjangFilter);
                    }
                    return normalizeClassName(st.kelas) === normalizeClassName(studentClassFilter);
                  })
                  .filter((st) => {
                    if (studentAlphabetFilter === 'ALL') return true;
                    return st.name.trim().toUpperCase().startsWith(studentAlphabetFilter);
                  })
                  .filter((st) => {
                    if (!studentNisFilter.trim()) return true;
                    const qNis = studentNisFilter.trim().toLowerCase();
                    return (
                      st.nis.toLowerCase().includes(qNis) ||
                      (st.nisn && st.nisn.toLowerCase().includes(qNis))
                    );
                  })
                  .filter((st) => {
                    const q = studentSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      st.name.toLowerCase().includes(q) ||
                      st.username.toLowerCase().includes(q) ||
                      st.nis.toLowerCase().includes(q) ||
                      st.nisn.toLowerCase().includes(q) ||
                      st.parentName.toLowerCase().includes(q) ||
                      st.parentPhone.toLowerCase().includes(q) ||
                      st.kelas.toLowerCase().includes(q)
                    );
                  })
                  .sort((a, b) => {
                    if (studentSortBy === 'NAME_ASC') {
                      return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
                    }
                    if (studentSortBy === 'NAME_DESC') {
                      return b.name.localeCompare(a.name, 'id', { sensitivity: 'base' });
                    }
                    if (studentSortBy === 'NIS_ASC') {
                      return a.nis.localeCompare(b.nis, undefined, { numeric: true });
                    }
                    if (studentSortBy === 'NIS_DESC') {
                      return b.nis.localeCompare(a.nis, undefined, { numeric: true });
                    }
                    if (studentSortBy === 'NISN_ASC') {
                      return a.nisn.localeCompare(b.nisn, undefined, { numeric: true });
                    }
                    return 0;
                  });

                if (classStudents.length === 0) {
                  return (
                    <tr>
                      <td colSpan={10} className="py-8 px-4 text-center text-slate-500">
                        <div className="space-y-1.5">
                          <p>
                            Tidak ada murid yang cocok dengan filter aktif{' '}
                            {studentClassFilter !== 'ALL' && (
                              <span>pada <strong>Kelas {studentClassFilter}</strong></span>
                            )}
                            {studentAlphabetFilter !== 'ALL' && (
                              <span> (Abjad: <strong>&quot;{studentAlphabetFilter}&quot;</strong>)</span>
                            )}
                            {studentNisFilter.trim() !== '' && (
                              <span> (NIM/NIS: <strong>&quot;{studentNisFilter}&quot;</strong>)</span>
                            )}
                            {studentSearch.trim() !== '' && (
                              <span> (Kata kunci: <strong>&quot;{studentSearch}&quot;</strong>)</span>
                            )}.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setStudentAlphabetFilter('ALL');
                              setStudentNisFilter('');
                              setStudentSearch('');
                            }}
                            className="text-xs text-emerald-600 dark:text-emerald-400 underline font-semibold cursor-pointer"
                          >
                            Reset semua filter dan tampilkan seluruh data
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return classStudents.map((st, idx) => {
                  const isEditingSt = editingStudentId === st.id && draftStudent;
                  return (
                    <tr
                      key={st.id ? `${st.id}_${idx}` : `st_${idx}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-2.5 px-2.5 text-center font-mono text-slate-400 whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white min-w-[165px] max-w-[230px] break-words">
                        {isEditingSt ? (
                          <input
                            type="text"
                            value={draftStudent.name}
                            onChange={(e) =>
                              setDraftStudent({ ...draftStudent, name: e.target.value })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        ) : (
                          st.name
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {isEditingSt ? (
                          <input
                            type="text"
                            value={draftStudent.username}
                            onChange={(e) =>
                              setDraftStudent({ ...draftStudent, username: e.target.value })
                            }
                            className="w-24 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          st.username
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono whitespace-nowrap">
                        {isEditingSt ? (
                          <input
                            type="text"
                            value={draftStudent.nis}
                            onChange={(e) =>
                              setDraftStudent({ ...draftStudent, nis: e.target.value })
                            }
                            className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          st.nis
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono whitespace-nowrap">
                        {isEditingSt ? (
                          <input
                            type="text"
                            value={draftStudent.nisn}
                            onChange={(e) =>
                              setDraftStudent({ ...draftStudent, nisn: e.target.value })
                            }
                            className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          st.nisn
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        {isEditingSt ? (
                          <select
                            value={draftStudent.kelas}
                            onChange={(e) =>
                              setDraftStudent({ ...draftStudent, kelas: e.target.value })
                            }
                            className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-bold"
                          >
                            {ALL_CLASSES.map((k) => (
                              <option key={k} value={k}>
                                {k}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            {st.kelas}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        {isEditingSt ? (
                          <input
                            type="text"
                            value={draftStudent.term}
                            onChange={(e) =>
                              setDraftStudent({ ...draftStudent, term: e.target.value })
                            }
                            className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        ) : (
                          st.term || schoolSettings.defaultTerm
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 min-w-[130px] max-w-[190px] break-words">
                        {isEditingSt ? (
                          <input
                            type="text"
                            value={draftStudent.parentName}
                            onChange={(e) =>
                              setDraftStudent({ ...draftStudent, parentName: e.target.value })
                            }
                            className="w-36 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        ) : (
                          st.parentName
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono whitespace-nowrap">
                        {isEditingSt ? (
                          <input
                            type="text"
                            value={draftStudent.parentPhone}
                            onChange={(e) =>
                              setDraftStudent({ ...draftStudent, parentPhone: e.target.value })
                            }
                            className="w-32 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          st.parentPhone
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {isEditingSt ? (
                            <>
                              <button
                                type="button"
                                onClick={handleSaveStudentInline}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 cursor-pointer shadow-2xs"
                              >
                                <Check className="w-3 h-3" />
                                <span>Simpan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudentId(null);
                                  setDraftStudent(null);
                                  setOriginalStudentUsername('');
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <X className="w-3 h-3" />
                                <span>Batal</span>
                              </button>
                            </>
                          ) : (
                            <>
                              {/* Kartu PDF & WA Akun */}
                              <button
                                type="button"
                                onClick={() => {
                                  setShareCredentialClass(st.kelas);
                                  setShareCredentialStudentId(st.id);
                                  setIsShareCredentialModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-600/70 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 cursor-pointer"
                                title="Lihat & Unduh Kartu PDF Akun Siswa (Bisa dibagikan ke WA wali murid)"
                              >
                                <FileText className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                                <span>PDF Akun</span>
                              </button>

                              {/* Quick Set NIS */}
                              <button
                                type="button"
                                onClick={() => handleSetSingleStudentNis(st)}
                                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 cursor-pointer"
                                title="Atur Username & Password murid ini sama dengan NIS"
                              >
                                <Key className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                                <span>Set = NIS</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudentModal({ ...st });
                                  setOriginalStudentUsername(st.username);
                                  setEditStudentPassword('');
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title="Ubah Data Lengkap Siswa"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Ubah</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setDeletingStudent(st)}
                                className="inline-flex items-center gap-1 rounded-md border border-rose-200 dark:border-rose-900/50 px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                title="Hapus Siswa & Akun Login"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Hapus</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const linkedAcc = accounts.find(
                                    (a) =>
                                      a.studentId === st.id ||
                                      a.id === `usr-${st.id}` ||
                                      (a.username &&
                                        st.username &&
                                        a.username.toLowerCase() === st.username.toLowerCase())
                                  );
                                  if (linkedAcc) {
                                    loginWithAccount(linkedAcc.id);
                                    triggerNotice(`Beralih ke akun murid ${st.name} (${st.kelas}).`);
                                  } else {
                                    syncUsersWithMasterData();
                                    triggerNotice(`Akun murid ${st.name} sedang disinkronkan. Klik Masuk sekali lagi.`);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-600 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                                title="Masuk / Simulasi sebagai murid ini"
                              >
                                <UserCheck className="w-3 h-3" />
                                <span>Masuk</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )}

  {/* TAMPILAN KHUSUS AKUN TENAGA PENDIDIK / ADMIN (NON-MURID, MENGHINDARI DUPLIKASI DATA) */}
  {masterViewMode !== 'SISWA' && (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            {masterViewMode === 'GURU' ? (
              <>
                <GraduationCap className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  Daftar Akun Guru, Wali Kelas &amp; Tim Budaya (
                  {accounts.filter((a) => a.role === UserRole.GURU || a.role === UserRole.TIM_BUDAYA).length} Akun)
                </span>
              </>
            ) : (
              <>
                <Shield className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Daftar Akun Administrator ({accounts.filter((a) => a.role === UserRole.ADMIN).length} Akun)</span>
              </>
            )}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {masterViewMode === 'GURU'
              ? 'Data akun dan kredensial login guru, wali kelas & tim budaya sekolah (data murid dikelola terpisah tanpa duplikasi pada tab Data Siswa Per Kelas).'
              : 'Data akun pengelola dengan hak akses Administrator sistem Adab & Budaya Sekolah.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const { totalAccounts, newlySynced } = syncUsersWithMasterData();
              triggerNotice(
                newlySynced > 0
                  ? `Berhasil menyinkronkan ${newlySynced} akun baru (Total ${totalAccounts} akun aktif).`
                  : `Seluruh ${totalAccounts} akun sudah sinkron dengan Daftar Siswa & Wali Kelas.`
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Samakan Otomatis dari Siswa &amp; Wali Kelas</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNewAccRole(masterViewMode === 'GURU' ? UserRole.GURU : UserRole.ADMIN);
              setIsAddAccOpen(!isAddAccOpen);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isAddAccOpen ? 'Tutup Form' : masterViewMode === 'GURU' ? 'Tambah Akun Guru' : 'Tambah Akun Admin'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsShareModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer shadow-xs"
            title="Bagikan Akun Login via WhatsApp atau Kartu Kredensial"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Bagikan Akun (WA / QR)</span>
          </button>
        </div>
      </div>

        {/* Add User Inline Drawer */}
        {isAddAccOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newAccName.trim() || !newAccUsername.trim()) return;
              const unameClean = newAccUsername.trim();
              const nameClean = newAccName.trim();
              addUserAccount(
                {
                  name: nameClean,
                  username: unameClean,
                  role: newAccRole,
                  nis: newAccNis.trim() || undefined,
                  nisn: newAccNisn.trim() || undefined,
                  kelas: newAccKelas,
                  kelasDiampu: newAccKelas,
                  term: newAccTerm.trim() || schoolSettings.defaultTerm || 'II (Dua)',
                  parentName: newAccParentName.trim() || undefined,
                  parentPhone: newAccPassword.trim() || undefined,
                  phone: newAccPassword.trim() || undefined,
                  jabatan:
                    newAccRole === UserRole.ADMIN
                      ? 'Administrator Sistem'
                      : newAccRole === UserRole.TIM_BUDAYA
                        ? 'Tim Budaya Sekolah'
                        : newAccRole === UserRole.GURU
                          ? `Wali Kelas / Guru Kelas ${newAccKelas}`
                          : `Murid Kelas ${newAccKelas} & Orang Tua (${newAccParentName.trim() || 'Wali Murid'})`,
                },
                (syncRes) => {
                  if (syncRes.ok) {
                    triggerNotice(
                      `✓ User @${unameClean} (${nameClean}) berhasil ditambahkan dan tersinkron ke Firebase Firestore!`,
                      'success'
                    );
                  } else {
                    triggerNotice(
                      `⚠ User @${unameClean} tersimpan LOKAL, tetapi GAGAL masuk ke Firebase Firestore: ${syncRes.error || 'Koneksi Firebase tidak tersedia.'}`,
                      'warning'
                    );
                  }
                }
              );
              setAccountClassFilter(newAccKelas);
              setStudentClassFilter(newAccKelas);
              triggerNotice(
                `Menyimpan user @${unameClean} (${nameClean}) ke Firebase Firestore...`,
                'success'
              );
              setNewAccName('');
              setNewAccUsername('');
              setNewAccNis('');
              setNewAccNisn('');
              setNewAccParentName('');
              setNewAccPassword('');
              setIsAddAccOpen(false);
            }}
            className="p-4 bg-emerald-50/50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 space-y-3 text-xs"
          >
            <div className="font-bold text-slate-900 dark:text-white">
              Tambah Akun Baru (Otomatis Sinkron ke Database &amp; Firebase Firestore)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-9 gap-2.5">
              <div className="lg:col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  nama
                </label>
                <input
                  type="text"
                  required
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  placeholder="Nama Lengkap"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  username
                </label>
                <input
                  type="text"
                  required
                  value={newAccUsername}
                  onChange={(e) => setNewAccUsername(e.target.value)}
                  placeholder="username"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  role
                </label>
                <select
                  value={newAccRole}
                  onChange={(e) => setNewAccRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5"
                >
                  <option value={UserRole.GURU}>guru</option>
                  <option value={UserRole.TIM_BUDAYA}>tim_budaya</option>
                  <option value={UserRole.ADMIN}>admin</option>
                  <option value={UserRole.MURID}>murid</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  nis
                </label>
                <input
                  type="text"
                  value={newAccNis}
                  onChange={(e) => setNewAccNis(e.target.value)}
                  placeholder="4321-xxxx"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  nisn
                </label>
                <input
                  type="text"
                  value={newAccNisn}
                  onChange={(e) => setNewAccNisn(e.target.value)}
                  placeholder="01044xxxx"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  kelas
                </label>
                <select
                  value={newAccKelas}
                  onChange={(e) => setNewAccKelas(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 font-bold"
                >
                  {ALL_CLASSES.map((kls) => (
                    <option key={kls} value={kls}>
                      {kls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  term
                </label>
                <input
                  type="text"
                  value={newAccTerm}
                  onChange={(e) => setNewAccTerm(e.target.value)}
                  placeholder="II (Dua)"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  nama_ortu
                </label>
                <input
                  type="text"
                  value={newAccParentName}
                  onChange={(e) => setNewAccParentName(e.target.value)}
                  placeholder="Bpk/Ibu..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
                />
              </div>
              <div className="sm:col-span-3 lg:col-span-9">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  no_hp (Nomor WhatsApp Orang Tua / Guru)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newAccPassword}
                    onChange={(e) => setNewAccPassword(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full sm:w-64 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-mono"
                  />
                  <div className="ml-auto flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddAccOpen(false)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-4 py-1.5 font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan & Sinkronkan User</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Filter & Search Bar khusus Guru / Admin */}
        <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-800/30 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300">
                {masterViewMode === 'GURU' ? (
                  <>
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>
                      Akun Guru &amp; Tim Budaya (
                      {accounts.filter((a) => a.role === UserRole.GURU || a.role === UserRole.TIM_BUDAYA).length} Akun)
                    </span>
                  </>
                ) : (
                  <>
                    <Shield className="w-3.5 h-3.5" />
                    <span>Akun Administrator ({accounts.filter((a) => a.role === UserRole.ADMIN).length} Akun)</span>
                  </>
                )}
              </span>
              <span className="text-xs text-slate-400">
                (Data siswa dikelola terpusat pada menu Data Siswa Per Kelas)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {masterViewMode === 'GURU' && (
                <select
                  value={accountClassFilter}
                  onChange={(e) => setAccountClassFilter(e.target.value)}
                  className="rounded-lg border border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 cursor-pointer"
                >
                  <option value="ALL" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">
                    Semua Kelas (7A–9E)
                  </option>
                  {ALL_CLASSES.map((kls) => (
                    <option
                      key={kls}
                      value={kls}
                      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      Tampilkan Kelas {kls}
                    </option>
                  ))}
                </select>
              )}

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  placeholder="Cari nama, username, NIM, NISN..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Filter Kelas Bar pada Daftar Akun Guru */}
          {masterViewMode === 'GURU' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                Filter Kelas Guru:
              </span>
              <button
                type="button"
                onClick={() => setAccountClassFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                  accountClassFilter === 'ALL'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                }`}
              >
                <span>Semua Rombel</span>
                <span
                  className={`text-[10px] px-1 rounded ${
                    accountClassFilter === 'ALL'
                      ? 'bg-emerald-900/60 text-emerald-100'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {accounts.filter((a) => a.role === UserRole.GURU || a.role === UserRole.TIM_BUDAYA).length}
                </span>
              </button>
              {ALL_CLASSES.map((kls) => {
                const isSelected = accountClassFilter === kls;
                const countInClass = accounts.filter((acc) => {
                  if (acc.role !== UserRole.GURU && acc.role !== UserRole.TIM_BUDAYA) return false;
                  const resolvedKelas = normalizeClassName(
                    acc.kelas || acc.kelasDiampu || ''
                  );
                  return resolvedKelas === normalizeClassName(kls);
                }).length;
                return (
                  <button
                    key={kls}
                    type="button"
                    onClick={() => {
                      setAccountClassFilter(kls);
                      setStudentClassFilter(kls);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                      isSelected
                        ? 'bg-emerald-700 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                    }`}
                  >
                    <span>{kls}</span>
                    <span
                      className={`text-[10px] px-1 rounded ${
                        isSelected
                          ? 'bg-emerald-900/60 text-emerald-100'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {countInClass}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 font-semibold select-none whitespace-nowrap">
                <th
                  onClick={() =>
                    setAccountSortBy((prev) => (prev === 'NAME_ASC' ? 'NAME_DESC' : 'NAME_ASC'))
                  }
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-w-[165px]"
                  title="Klik untuk mengurutkan Nama (A–Z / Z–A)"
                >
                  <div className="flex items-center gap-1.5">
                    <span>nama</span>
                    {accountSortBy === 'NAME_ASC' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
                    ) : accountSortBy === 'NAME_DESC' ? (
                      <ArrowDown className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    )}
                  </div>
                </th>
                <th className="py-3 px-2.5">username</th>
                <th className="py-3 px-2.5">role</th>
                <th
                  onClick={() =>
                    setAccountSortBy((prev) => (prev === 'NIS_ASC' ? 'NIS_DESC' : 'NIS_ASC'))
                  }
                  className="py-3 px-2.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Klik untuk mengurutkan NIS / NIM (0-9 / 9-0)"
                >
                  <div className="flex items-center gap-1.5">
                    <span>nis (nim)</span>
                    {accountSortBy === 'NIS_ASC' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
                    ) : accountSortBy === 'NIS_DESC' ? (
                      <ArrowDown className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    )}
                  </div>
                </th>
                <th className="py-3 px-2.5">nisn</th>
                <th className="py-3 px-2.5">kelas</th>
                <th className="py-3 px-2.5">term</th>
                <th className="py-3 px-2.5 min-w-[130px]">nama_ortu</th>
                <th className="py-3 px-2.5">no_hp</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {accounts
                .filter((acc) =>
                  masterViewMode === 'GURU'
                    ? acc.role === UserRole.GURU || acc.role === UserRole.TIM_BUDAYA
                    : acc.role === UserRole.ADMIN
                )
                .filter((acc) => {
                  if (masterViewMode === 'ADMIN') return true;
                  if (accountClassFilter === 'ALL') return true;
                  const resolvedKelas = normalizeClassName(
                    acc.kelas || acc.kelasDiampu || ''
                  );
                  return resolvedKelas === normalizeClassName(accountClassFilter);
                })
                .filter((acc) => {
                  const q = accountSearch.trim().toLowerCase();
                  if (!q) return true;
                  const linkedStd = students.find((s) => s.id === acc.studentId);
                  return (
                    acc.name.toLowerCase().includes(q) ||
                    acc.username.toLowerCase().includes(q) ||
                    (acc.kelas || acc.kelasDiampu || linkedStd?.kelas || '').toLowerCase().includes(q) ||
                    (acc.nis || linkedStd?.nis || '').toLowerCase().includes(q) ||
                    (acc.nisn || linkedStd?.nisn || '').toLowerCase().includes(q) ||
                    (acc.parentName || linkedStd?.parentName || '').toLowerCase().includes(q)
                  );
                })
                .sort((a, b) => {
                  if (accountSortBy === 'NAME_ASC') {
                    return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
                  }
                  if (accountSortBy === 'NAME_DESC') {
                    return b.name.localeCompare(a.name, 'id', { sensitivity: 'base' });
                  }
                  if (accountSortBy === 'NIS_ASC') {
                    return (a.nis || '').localeCompare(b.nis || '', undefined, { numeric: true });
                  }
                  if (accountSortBy === 'NIS_DESC') {
                    return (b.nis || '').localeCompare(a.nis || '', undefined, { numeric: true });
                  }
                  return 0;
                })
                .map((acc, accIdx) => {
                  const isActive = currentUser?.id === acc.id;
                  const isEditing = editingAccId === acc.id && draftAcc;
                  const linkedStd = students.find((s) => s.id === acc.studentId);
                  const cleanDisplayName = linkedStd
                    ? linkedStd.name
                    : acc.name.replace(/\s*\(Murid\s*\/\s*Wali\)/i, '').trim();
                  const resolvedNis = acc.nis || linkedStd?.nis || acc.nik || '-';
                  const resolvedNisn = acc.nisn || linkedStd?.nisn || '-';
                  const resolvedKelas = acc.kelas || acc.kelasDiampu || linkedStd?.kelas || '-';
                  const resolvedTerm = acc.term || linkedStd?.term || schoolSettings.defaultTerm;
                  const resolvedParentName = acc.parentName || linkedStd?.parentName || '-';
                  const resolvedPhone = acc.parentPhone || acc.phone || linkedStd?.parentPhone || '-';

                  return (
                    <tr key={acc.id ? `${acc.id}_${acc.username || accIdx}` : `acc_${accIdx}`}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white min-w-[165px] max-w-[230px] break-words">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftAcc.name}
                            onChange={(e) =>
                              setDraftAcc({ ...draftAcc, name: e.target.value })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        ) : (
                          cleanDisplayName
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftAcc.username}
                            onChange={(e) =>
                              setDraftAcc({ ...draftAcc, username: e.target.value })
                            }
                            className="w-24 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          acc.username
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono uppercase font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {isEditing ? (
                          <select
                            value={draftAcc.role}
                            onChange={(e) =>
                              setDraftAcc({
                                ...draftAcc,
                                role: e.target.value as UserRole,
                              })
                            }
                            className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          >
                            <option value={UserRole.GURU}>guru</option>
                            <option value={UserRole.TIM_BUDAYA}>tim_budaya</option>
                            <option value={UserRole.ADMIN}>admin</option>
                            <option value={UserRole.MURID}>murid</option>
                          </select>
                        ) : (
                          acc.role
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftAcc.nis || ''}
                            onChange={(e) =>
                              setDraftAcc({ ...draftAcc, nis: e.target.value })
                            }
                            className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          resolvedNis
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftAcc.nisn || ''}
                            onChange={(e) =>
                              setDraftAcc({ ...draftAcc, nisn: e.target.value })
                            }
                            className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          resolvedNisn
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {isEditing ? (
                          <select
                            value={normalizeClassName(
                              draftAcc.kelas || draftAcc.kelasDiampu || '7A Tahfizh'
                            )}
                            onChange={(e) =>
                              setDraftAcc({
                                ...draftAcc,
                                kelas: e.target.value,
                                kelasDiampu: e.target.value,
                              })
                            }
                            className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-bold"
                          >
                            {ALL_CLASSES.map((k) => (
                              <option key={k} value={k}>
                                {k}
                              </option>
                            ))}
                          </select>
                        ) : (
                          resolvedKelas
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftAcc.term || ''}
                            onChange={(e) =>
                              setDraftAcc({ ...draftAcc, term: e.target.value })
                            }
                            className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        ) : (
                          resolvedTerm
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-600 dark:text-slate-300 min-w-[130px] max-w-[190px] break-words">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftAcc.parentName || ''}
                            onChange={(e) =>
                              setDraftAcc({ ...draftAcc, parentName: e.target.value })
                            }
                            className="w-36 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        ) : (
                          resolvedParentName
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draftAcc.parentPhone || draftAcc.phone || ''}
                            onChange={(e) =>
                              setDraftAcc({
                                ...draftAcc,
                                parentPhone: e.target.value,
                                phone: e.target.value,
                              })
                            }
                            className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          resolvedPhone
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  const targetUsername = draftAcc.username;
                                  const res = await updateUserAccount(draftAcc);
                                  setEditingAccId(null);
                                  setDraftAcc(null);
                                  if (res?.error) {
                                    triggerNotice(`Catatan: ${res.error}`);
                                  } else {
                                    triggerNotice(
                                      `Akun @${targetUsername} berhasil diperbarui & disinkronkan ke Firebase Firestore.`
                                    );
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Simpan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAccId(null);
                                  setDraftAcc(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs text-slate-600 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAccId(acc.id);
                                  setDraftAcc({
                                    ...acc,
                                    name: cleanDisplayName,
                                    nis: acc.nis || linkedStd?.nis || acc.nik || '',
                                    nisn: acc.nisn || linkedStd?.nisn || '',
                                    kelas: normalizeClassName(
                                      acc.kelas || acc.kelasDiampu || linkedStd?.kelas || '7A Tahfizh'
                                    ),
                                    kelasDiampu: normalizeClassName(
                                      acc.kelasDiampu || acc.kelas || linkedStd?.kelas || '7A Tahfizh'
                                    ),
                                    term:
                                      acc.term || linkedStd?.term || schoolSettings.defaultTerm,
                                    parentName: acc.parentName || linkedStd?.parentName || '',
                                    parentPhone:
                                      acc.parentPhone || acc.phone || linkedStd?.parentPhone || '',
                                    phone:
                                      acc.phone || acc.parentPhone || linkedStd?.parentPhone || '',
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Ubah</span>
                              </button>

                              {accounts.length > 1 && !isActive && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const uname = acc.username;
                                    deleteUserAccount(acc.id, (syncRes) => {
                                      if (syncRes.ok) {
                                        triggerNotice(`✓ Akun @${uname} berhasil dihapus di sistem & Firebase Firestore.`, 'success');
                                      } else {
                                        triggerNotice(
                                          `⚠ Akun @${uname} dihapus di LOKAL, tetapi GAGAL terhapus di Firebase Firestore: ${syncRes.error || 'Koneksi Firebase tidak tersedia.'}`,
                                          'warning'
                                        );
                                      }
                                    });
                                    triggerNotice(`Menghapus akun @${uname} dari Firebase Firestore...`, 'success');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-rose-200 dark:border-rose-900/50 px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Hapus Akun"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  loginWithAccount(acc.id);
                                  triggerNotice(
                                    `Beralih ke akun ${acc.name} (${acc.role.toUpperCase()}).`
                                  );
                                }}
                                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                                  isActive
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                    : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{isActive ? 'Aktif' : 'Gunakan'}</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    )}
  </div>

      {/* Share Account Modal to Students & Teachers (Khusus Admin pada Menu Data Master) */}
      <ShareAccountModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        accounts={accounts}
      />

      {/* Modal Paket Hosting Hostinger (dist.zip) */}
      {isHostingModalOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Paket Hosting Hostinger (dist.zip)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Kompilasi produksi siap pakai untuk cPanel File Manager Hostinger
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsHostingModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Direct Download Button */}
            <div className="rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 p-4 text-white shadow-md mb-4 text-center space-y-2">
              <div className="text-sm font-extrabold flex items-center justify-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>File Kompilasi Siap Pakai Sudah Tersedia</span>
              </div>
              <p className="text-xs text-indigo-100 max-w-md mx-auto">
                File ini berisi bundle HTML, CSS, JavaScript, PWA, dan file <code>.htaccess</code> terbaru siap diekstrak ke hosting Hostinger.
              </p>
              <button
                type="button"
                disabled={isDownloadingZip}
                onClick={async () => {
                  setIsDownloadingZip(true);
                  try {
                    const res = await fetch('/dist.zip');
                    if (!res.ok) throw new Error('Gagal mengambil file zip');
                    const blob = await res.blob();
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'dist.zip';
                    document.body.appendChild(a);
                    a.click();
                    window.URL.revokeObjectURL(url);
                    document.body.removeChild(a);
                    triggerNotice('✓ File dist.zip berhasil diunduh ke folder Downloads Anda!');
                  } catch {
                    window.open('/dist.zip', '_blank');
                    triggerNotice('Mengunduh file dist.zip...');
                  } finally {
                    setIsDownloadingZip(false);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-indigo-700 px-5 py-2.5 text-xs font-black shadow-lg cursor-pointer transition-all disabled:opacity-60"
              >
                <Download className={`w-4 h-4 ${isDownloadingZip ? 'animate-bounce' : ''}`} />
                <span>
                  {isDownloadingZip
                    ? 'Sedang Mengunduh dist.zip...'
                    : 'Unduh dist.zip Terbaru (Siap Upload)'}
                </span>
              </button>
            </div>

            {/* Step-by-Step Instructions */}
            <div className="space-y-3 text-xs">
              <div className="font-bold text-slate-800 dark:text-slate-200">
                Langkah Cepat Upload ke Hostinger File Manager:
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 bg-slate-50/50 dark:bg-slate-800/30">
                <div className="flex items-start gap-2.5">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[11px] shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <strong>Unduh file paket</strong> dengan mengklik tombol putih <em>&quot;Unduh dist.zip Terbaru&quot;</em> di atas.
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[11px] shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    Buka <strong>File Manager</strong> di dashboard Hostinger Anda. Masuk ke folder subdomain:
                    <div className="mt-1 font-mono text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                      public_html/adab.smpialazhar21.sch.id/
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[11px] shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    Klik tombol <strong>Upload</strong>, unggah file <code>dist.zip</code>, lalu klik kanan &rarr; <strong>Extract</strong> langsung di dalam folder <code>adab.smpialazhar21.sch.id</code>.
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[11px] shrink-0 mt-0.5">
                    4
                  </span>
                  <div>
                    Pastikan file <code>index.html</code>, folder <code>assets/</code>, dan <code>.htaccess</code> berada di root folder domain tersebut.
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-3 text-emerald-900 dark:text-emerald-300 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-xs">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Koneksi Cloud Firebase Firestore pada Hosting Statis / Vercel:</span>
                </div>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-400 leading-relaxed">
                  Hasil build statis (<code>dist.zip</code> / Vercel) langsung terhubung ke <strong>Cloud Firebase Firestore</strong> (<code>ai-studio-pantauanadabibad-86fab5d8-9ae3-4258-9dbe-40042ba9fb19</code>) melalui konfigurasi <code>firebase-applet-config.json</code> tanpa memerlukan server Node.js tambahan maupun Supabase.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end pt-4 mt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsHostingModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL KONFIRMASI PENGOSONGAN DATA OPERASIONAL */}
      {isResetModalOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print overflow-y-auto">
          <div
            className="w-full max-w-lg rounded-2xl border-2 border-rose-500 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4 my-auto max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-rose-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Konfirmasi Pengosongan Data
                  </h3>
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                    Aplikasi Siap Digunakan Mulai dari 0 (Nol)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isResettingOperational && setIsResetModalOpen(false)}
                disabled={isResettingOperational}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Jaminan Hijau */}
            <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/90 dark:bg-emerald-950/40 p-3 flex items-start gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-emerald-900 dark:text-emerald-200 space-y-0.5">
                <span className="font-bold">DATA USER &amp; SISWA 100% AMAN:</span>
                <p className="text-emerald-800 dark:text-emerald-300 text-[11px]">
                  Semua <strong>{accounts.length} Akun Login</strong>, <strong>{students.length} Siswa Pokok</strong>, serta data Wali Kelas &amp; Sekolah <strong>TIDAK AKAN DIHAPUS</strong>.
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">
                Rincian data operasional yang AKAN DIHAPUS secara permanen:
              </p>
              <ul className="space-y-1.5 pl-1">
                {resetOptions.dailyLogs && (
                  <li className="flex items-center justify-between text-rose-700 dark:text-rose-400 font-medium bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40">
                    <span>• Checklist Harian (Sholat &amp; Adab)</span>
                    <span className="font-mono font-bold">{dailyLogs.length} data</span>
                  </li>
                )}
                {resetOptions.exams && (
                  <li className="flex items-center justify-between text-rose-700 dark:text-rose-400 font-medium bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40">
                    <span>• Evaluasi Ujian Praktik Sholat</span>
                    <span className="font-mono font-bold">{examRecords.length} data</span>
                  </li>
                )}
                {resetOptions.attendance && (
                  <li className="flex items-center justify-between text-rose-700 dark:text-rose-400 font-medium bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40">
                    <span>• Scan Absensi &amp; Log Notifikasi WA</span>
                    <span className="font-mono font-bold">{attendanceRecords.length} data</span>
                  </li>
                )}
                {resetOptions.violations && (
                  <li className="flex items-center justify-between text-rose-700 dark:text-rose-400 font-medium bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40">
                    <span>• Catatan Pelanggaran Budaya Sekolah</span>
                    <span className="font-mono font-bold">{budayaViolations.length} data</span>
                  </li>
                )}
                {resetOptions.awards && (
                  <li className="flex items-center justify-between text-rose-700 dark:text-rose-400 font-medium bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40">
                    <span>• Riwayat Penghargaan &amp; Prestasi</span>
                    <span className="font-mono font-bold">{budayaAwards.length} data</span>
                  </li>
                )}
              </ul>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Ketik kata <span className="text-rose-600 font-mono">KOSONGKAN</span> untuk konfirmasi:
              </label>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Ketik KOSONGKAN"
                disabled={isResettingOperational}
                className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white uppercase focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isResettingOperational}
                onClick={() => setIsResetModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  isResettingOperational ||
                  resetConfirmText.trim().toUpperCase() !== 'KOSONGKAN'
                }
                onClick={handleExecuteResetOperational}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-xs font-extrabold text-white shadow-sm shadow-rose-600/30 cursor-pointer transition-all"
              >
                {isResettingOperational ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Mengosongkan Data &amp; Sinkron Cloud...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Kosongkan Data Sekarang</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL: RESET TOTAL DATA MASTER & OPERASIONAL (KE 0, HANYA SISAKAN ADMIN) */}
      {isFullResetModalOpen && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 no-print overflow-y-auto"
          onClick={() => !isResettingFullMaster && setIsFullResetModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border-2 border-rose-600 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4 my-auto max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 border-b border-rose-100 dark:border-slate-800 pb-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-rose-600 text-white shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Hapus Semua Data Master &amp; Operasional (Reset Total)?
                </h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  Membersihkan seluruh database Firebase Firestore &amp; semua perangkat agar mulai bersih dari 0 (hanya akun Admin &amp; Logo Sekolah yang dipertahankan).
                </p>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 bg-rose-50/70 dark:bg-rose-950/30 rounded-xl p-3 border border-rose-200 dark:border-rose-900/50">
              <p className="font-bold text-rose-800 dark:text-rose-300">
                Data berikut akan dihapus permanen di Cloud Firebase Firestore:
              </p>
              <p>• Seluruh {students.length} Data Siswa &amp; {homeroomTeachers.length} Wali Kelas (Rombel)</p>
              <p>• Seluruh {accounts.filter((a) => a.role !== UserRole.ADMIN).length} Akun User non-Admin (Murid, Guru, Tim Budaya)</p>
              <p>• Seluruh {dailyLogs.length} Checklist, {examRecords.length} Evaluasi, {attendanceRecords.length} Absen, {budayaViolations.length} Pelanggaran, &amp; {budayaAwards.length} Penghargaan</p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Ketik <span className="text-rose-600 font-mono">HAPUS SEMUA</span> untuk konfirmasi:
              </label>
              <input
                type="text"
                value={fullResetConfirmText}
                onChange={(e) => setFullResetConfirmText(e.target.value)}
                placeholder="Ketik HAPUS SEMUA"
                disabled={isResettingFullMaster}
                className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white uppercase focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isResettingFullMaster}
                onClick={() => setIsFullResetModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  isResettingFullMaster ||
                  fullResetConfirmText.trim().toUpperCase() !== 'HAPUS SEMUA'
                }
                onClick={handleExecuteFullMasterReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-xs font-extrabold text-white shadow-sm shadow-rose-600/30 cursor-pointer transition-all"
              >
                {isResettingFullMaster ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Menghapus Semua Data di Firebase...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Reset Total ke 0 Sekarang</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* MODAL: CETAK & BAGIKAN KARTU AKUN SISWA (PDF & WA) */}
      <StudentCredentialShareModal
        isOpen={isShareCredentialModalOpen}
        onClose={() => setIsShareCredentialModalOpen(false)}
        initialStudentId={shareCredentialStudentId}
        initialClass={shareCredentialClass}
      />

      {/* MODAL: STANDARISASI USERNAME & PASSWORD SISWA DENGAN NIS */}
      {isNisBulkModalOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print overflow-y-auto">
          <div
            className="w-full max-w-lg rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4 my-auto max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-indigo-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 shrink-0">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Standarisasi User &amp; Password Siswa = NIS
                  </h3>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
                    Memudahkan Siswa &amp; Orang Tua Login Menggunakan NIS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isExecutingNisBulk && setIsNisBulkModalOpen(false)}
                disabled={isExecutingNisBulk}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
              {/* Target Kelas */}
              <div>
                <label className="block text-xs font-bold text-slate-900 dark:text-white mb-1.5">
                  Terapkan Untuk:
                </label>
                <select
                  value={nisBulkClass}
                  onChange={(e) => setNisBulkClass(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="ALL">
                    Semua Siswa Terdaftar ({students.length} Siswa di Seluruh Rombel)
                  </option>
                  {ALL_CLASSES.map((kls) => {
                    const cnt = students.filter((s) => normalizeClassName(s.kelas) === kls).length;
                    return (
                      <option key={kls} value={kls}>
                        Khusus Kelas {kls} ({cnt} Siswa)
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Format Username */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-900 dark:text-white">
                  Format Username NIS:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNisBulkFormat('with-hyphen')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      nisBulkFormat === 'with-hyphen'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between">
                      <span>Dengan Strip (-)</span>
                      {nisBulkFormat === 'with-hyphen' && <Check className="w-4 h-4 text-indigo-600" />}
                    </div>
                    <code className="text-[11px] font-mono text-indigo-700 dark:text-indigo-400 font-bold block mt-1">
                      Contoh: 4321-2627298
                    </code>
                    <p className="text-[10px] text-slate-500 mt-0.5">Sesuai format resmi rapor/buku induk</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNisBulkFormat('digits-only')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      nisBulkFormat === 'digits-only'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between">
                      <span>Hanya Angka</span>
                      {nisBulkFormat === 'digits-only' && <Check className="w-4 h-4 text-indigo-600" />}
                    </div>
                    <code className="text-[11px] font-mono text-indigo-700 dark:text-indigo-400 font-bold block mt-1">
                      Contoh: 43212627298
                    </code>
                    <p className="text-[10px] text-slate-500 mt-0.5">Tanpa tanda minus/strip</p>
                  </button>
                </div>
              </div>

              {/* Password Setting */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-900 dark:text-white">
                  Pengaturan Password Siswa:
                </label>
                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer">
                    <input
                      type="radio"
                      name="nisBulkPasswordMode"
                      checked={nisBulkPasswordMode === 'same-as-nis'}
                      onChange={() => setNisBulkPasswordMode('same-as-nis')}
                      className="mt-0.5 text-indigo-600"
                    />
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">
                        Sama Persis dengan NIS Siswa (Sangat Direkomendasikan)
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Username &amp; Password siswa akan identik dengan NIS masing-masing. Siswa dan wali murid tidak perlu mengingat password berbeda!
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer">
                    <input
                      type="radio"
                      name="nisBulkPasswordMode"
                      checked={nisBulkPasswordMode === 'custom'}
                      onChange={() => setNisBulkPasswordMode('custom')}
                      className="mt-0.5 text-indigo-600"
                    />
                    <div className="flex-1">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Gunakan Password Seragam Tertentu
                      </span>
                      {nisBulkPasswordMode === 'custom' && (
                        <input
                          type="text"
                          value={nisBulkCustomPassword}
                          onChange={(e) => setNisBulkCustomPassword(e.target.value)}
                          placeholder="Masukkan password baru (contoh: alazhar21)"
                          className="w-full mt-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      )}
                    </div>
                  </label>
                </div>
              </div>

              {/* Catatan Pintar */}
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 p-3 text-emerald-900 dark:text-emerald-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Dukungan Login Fleksibel &amp; Aman</span>
                </div>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  Sistem login siswa otomatis mendukung pengetikan NIS baik dengan tanda strip (<code className="font-mono font-bold">4321-2627298</code>) maupun angka saja (<code className="font-mono font-bold">43212627298</code>). Perubahan ini otomatis tersimpan ke Cloud Firebase Firestore.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={isExecutingNisBulk}
                onClick={() => setIsNisBulkModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isExecutingNisBulk || (nisBulkPasswordMode === 'custom' && !nisBulkCustomPassword.trim())}
                onClick={handleExecuteBulkNisCredentials}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-xs font-extrabold text-white shadow-sm shadow-indigo-600/30 cursor-pointer transition-all"
              >
                {isExecutingNisBulk ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Menyimpan ke Cloud...</span>
                  </>
                ) : (
                  <>
                    <Key className="w-3.5 h-3.5" />
                    <span>Terapkan &amp; Sinkronkan ke Firebase</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
};
