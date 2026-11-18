import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Share2,
  Printer,
  Copy,
  Check,
  Send,
  Key,
  ShieldCheck,
  User,
  GraduationCap,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  FileText,
  Smartphone,
} from 'lucide-react';
import QRCode from 'qrcode';
import { StudentProfile, UserAccount, SchoolSettings } from '../types';
import { useApp } from '../context/AppContext';
import { ALL_CLASSES, normalizeClassName } from '../data/initialData';
import {
  downloadSingleStudentCredentialPdf,
  downloadBulkStudentCredentialPdf,
  formatStudentCredentialWaMessage,
  getAppPortalUrl,
} from '../utils/generateStudentCredentialPdf';
import { ModalPortal } from './ModalPortal';

interface StudentCredentialShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentsList?: StudentProfile[];
  accountsList?: UserAccount[];
  initialStudentId?: string;
  initialClass?: string;
  initialClassFilter?: string;
  schoolSettings?: SchoolSettings;
  onApplyNisCredentials?: (studentId: string) => Promise<void>;
}

export const StudentCredentialShareModal: React.FC<StudentCredentialShareModalProps> = ({
  isOpen,
  onClose,
  studentsList: propsStudents,
  accountsList: propsAccounts,
  initialStudentId,
  initialClass,
  initialClassFilter = 'ALL',
  schoolSettings: propsSchoolSettings,
  onApplyNisCredentials: propsOnApplyNis,
}) => {
  const context = useApp();
  const studentsList = propsStudents || context.students || [];
  const accountsList = propsAccounts || context.accounts || [];
  const schoolSettings = propsSchoolSettings || context.schoolSettings;
  const onApplyNisCredentials = propsOnApplyNis || (async (studentId: string) => {
    const st = studentsList.find((s) => s.id === studentId);
    if (!st || !st.nis) return;
    await context.setSingleStudentCredentialsToNis(st.id, { format: 'with-hyphen' });
  });

  const effectiveInitialClass = initialClass || initialClassFilter || 'ALL';
  const [selectedClass, setSelectedClass] = useState<string>(effectiveInitialClass);
  const [currentStudentId, setCurrentStudentId] = useState<string>(initialStudentId || '');
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);
  const [isBulkDownloading, setIsBulkDownloading] = useState<boolean>(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [isApplyingNis, setIsApplyingNis] = useState<boolean>(false);

  // Filter students based on class selection
  const filteredStudents = React.useMemo(() => {
    if (!selectedClass || selectedClass === 'ALL') {
      return studentsList;
    }
    const normSelected = normalizeClassName(selectedClass);
    return studentsList.filter((s) => normalizeClassName(s.kelas) === normSelected);
  }, [studentsList, selectedClass]);

  // Keep selected student valid
  useEffect(() => {
    if (initialStudentId && studentsList.some((s) => s.id === initialStudentId)) {
      setCurrentStudentId(initialStudentId);
      const matched = studentsList.find((s) => s.id === initialStudentId);
      if (matched && initialClassFilter === 'ALL') {
        setSelectedClass(matched.kelas);
      }
    } else if (filteredStudents.length > 0) {
      if (!filteredStudents.some((s) => s.id === currentStudentId)) {
        setCurrentStudentId(filteredStudents[0].id);
      }
    }
  }, [initialStudentId, filteredStudents, studentsList]);

  // Active student object
  const activeStudent = React.useMemo(() => {
    return studentsList.find((s) => s.id === currentStudentId) || filteredStudents[0] || studentsList[0];
  }, [studentsList, filteredStudents, currentStudentId]);

  // Active account
  const activeAccount = React.useMemo(() => {
    if (!activeStudent) return undefined;
    return (
      accountsList.find((a) => a.studentId === activeStudent.id) ||
      accountsList.find((a) => a.username.toLowerCase() === activeStudent.username.toLowerCase()) ||
      (activeStudent.nis ? accountsList.find((a) => a.nis === activeStudent.nis) : undefined)
    );
  }, [accountsList, activeStudent]);

  const appUrl = getAppPortalUrl();
  const username = activeStudent?.username || activeStudent?.nis || '4321-2627001';
  const password = activeAccount?.password || activeStudent?.nis || username;
  const isUsernameNis = activeStudent && activeStudent.nis && activeStudent.username === activeStudent.nis;

  // Generate QR Code for interactive preview
  useEffect(() => {
    QRCode.toDataURL(appUrl, {
      width: 140,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
    })
      .then((url) => setQrCodeDataUrl(url))
      .catch(() => setQrCodeDataUrl(''));
  }, [appUrl]);

  if (!isOpen || !activeStudent) return null;

  // Navigation indices
  const currentIdx = filteredStudents.findIndex((s) => s.id === activeStudent.id);
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx >= 0 && currentIdx < filteredStudents.length - 1;

  const handlePrev = () => {
    if (hasPrev) {
      setCurrentStudentId(filteredStudents[currentIdx - 1].id);
    }
  };

  const handleNext = () => {
    if (hasNext) {
      setCurrentStudentId(filteredStudents[currentIdx + 1].id);
    }
  };

  const handleCopyMessage = () => {
    const text = formatStudentCredentialWaMessage(activeStudent, activeAccount, appUrl);
    navigator.clipboard.writeText(text);
    setCopiedNotice('✓ Teks info login & link berhasil disalin ke clipboard!');
    setTimeout(() => setCopiedNotice(null), 3000);
  };

  const handleCopyCredentialsOnly = () => {
    const text = `Username: ${username}\nPassword: ${password}\nPortal: ${appUrl}`;
    navigator.clipboard.writeText(text);
    setCopiedNotice('✓ Username & Password berhasil disalin!');
    setTimeout(() => setCopiedNotice(null), 3000);
  };

  const handleShareToWhatsApp = () => {
    const text = formatStudentCredentialWaMessage(activeStudent, activeAccount, appUrl);
    const rawPhone = (activeStudent.parentPhone || '').replace(/[^0-9]/g, '');
    let waPhone = rawPhone;
    if (waPhone.startsWith('0')) {
      waPhone = '62' + waPhone.slice(1);
    } else if (waPhone.startsWith('8')) {
      waPhone = '62' + waPhone;
    }
    const targetUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    const link = document.createElement('a');
    link.href = targetUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSinglePdf = async () => {
    setIsDownloadingPdf(true);
    try {
      await downloadSingleStudentCredentialPdf(activeStudent, activeAccount, schoolSettings);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleDownloadBulkPdf = async () => {
    setIsBulkDownloading(true);
    try {
      const classNameClean = selectedClass === 'ALL' ? 'Semua_Rombel' : `Kelas_${selectedClass.replace(/\s+/g, '_')}`;
      const fileName = `Kartu_Login_Siswa_${classNameClean}_AlAzhar21.pdf`;
      await downloadBulkStudentCredentialPdf(filteredStudents, accountsList, schoolSettings, fileName);
    } finally {
      setIsBulkDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleMakeNis = async () => {
    if (!onApplyNisCredentials) return;
    setIsApplyingNis(true);
    try {
      await onApplyNisCredentials(activeStudent.id);
      setCopiedNotice(`✓ Username & Password ${activeStudent.name} berhasil diubah ke NIS (${activeStudent.nis})!`);
      setTimeout(() => setCopiedNotice(null), 3500);
    } finally {
      setIsApplyingNis(false);
    }
  };

  // Distinct class list for filter
  const classOptions = Array.from(new Set(studentsList.map((s) => s.kelas))).sort();

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col my-auto max-h-[95vh] overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-700 flex items-center justify-center text-white shadow-md shadow-emerald-700/20">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Bagikan User & Password Siswa (PDF / WA)</span>
                <span className="hidden sm:inline-flex text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  Resmi Al Azhar 21
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Unduh kartu login PDF per siswa atau kirim langsung ke WhatsApp Wali Murid
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Tutup dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notice alert */}
        {copiedNotice && (
          <div className="px-6 py-2.5 bg-emerald-600 text-white text-xs font-bold flex items-center justify-between shadow-inner animate-fade-in shrink-0">
            <span>{copiedNotice}</span>
            <button
              type="button"
              onClick={() => setCopiedNotice(null)}
              className="text-emerald-200 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Filter & Student Picker Bar */}
        <div className="px-5 sm:px-7 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Filter Kelas:
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="ALL">Semua Rombel ({studentsList.length} Siswa)</option>
              {classOptions.map((cls) => {
                const count = studentsList.filter((s) => s.kelas === cls).length;
                return (
                  <option key={cls} value={cls}>
                    Kelas {cls} ({count} Siswa)
                  </option>
                );
              })}
            </select>

            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 ml-2">
              Pilih Siswa:
            </label>
            <select
              value={activeStudent.id}
              onChange={(e) => setCurrentStudentId(e.target.value)}
              className="rounded-xl border border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-extrabold text-emerald-950 dark:text-emerald-200 cursor-pointer max-w-[200px] sm:max-w-[260px] truncate"
            >
              {filteredStudents.map((st, idx) => (
                <option key={`${st.id}_${idx}`} value={st.id}>
                  {idx + 1}. {st.name} ({st.nis || 'Tanpa NIS'})
                </option>
              ))}
            </select>
          </div>

          {/* Navigation Prev / Next */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 mr-1">
              {currentIdx + 1} dari {filteredStudents.length}
            </span>
            <button
              type="button"
              disabled={!hasPrev}
              onClick={handlePrev}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              title="Siswa Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={handleNext}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              title="Siswa Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body: Left Preview, Right Action Panel */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-100/70 dark:bg-slate-950">
          {/* Card Preview (Left Col - 7 cols) */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 self-start flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-emerald-600" />
              <span>Pratinjau Kartu Akses Akun Resmi (Sesuai PDF)</span>
            </div>

            {/* Official Card DOM Preview */}
            <div
              id="student-credential-printable-card"
              className="w-full bg-white text-slate-900 rounded-2xl shadow-xl border-2 border-emerald-700 p-5 sm:p-6 space-y-4 relative overflow-hidden"
            >
              {/* Decorative corner accent */}
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-emerald-600/15 via-emerald-500/5 to-transparent pointer-events-none rounded-tr-2xl" />

              {/* School Header */}
              <div className="text-center border-b-2 border-emerald-700 pb-3 relative">
                <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase block">
                  Yayasan Pesantren Islam Al Azhar
                </span>
                <h4 className="text-sm sm:text-base font-extrabold text-emerald-800 tracking-tight leading-tight">
                  {schoolSettings?.schoolName || 'SMP ISLAM AL AZHAR 21 SUKOHARJO'}
                </h4>
                <p className="text-[9px] text-slate-500 mt-0.5">
                  Kompleks Masjid Raya Al Azhar Solo Baru · Telp: (0271) 620021
                </p>
              </div>

              {/* Card Title Banner */}
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl px-3 py-2 text-center">
                <span className="text-xs sm:text-sm font-extrabold text-emerald-900 uppercase block tracking-wide">
                  KARTU INFORMASI AKUN LOGIN SISWA & ORANG TUA
                </span>
                <span className="text-[10px] text-emerald-700 font-medium">
                  Sistem Pantauan Adab, Pembiasaan Ibadah Harian & Budaya Sekolah
                </span>
              </div>

              {/* Student Identity Grid */}
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs space-y-1.5">
                <div className="grid grid-cols-12 gap-1">
                  <span className="col-span-4 text-slate-500 font-medium">Nama Siswa</span>
                  <span className="col-span-1 text-slate-400">:</span>
                  <span className="col-span-7 font-bold text-slate-900">{activeStudent.name}</span>
                </div>
                <div className="grid grid-cols-12 gap-1">
                  <span className="col-span-4 text-slate-500 font-medium">Nomor Induk Siswa (NIS)</span>
                  <span className="col-span-1 text-slate-400">:</span>
                  <span className="col-span-7 font-mono font-bold text-emerald-700">
                    {activeStudent.nis || '-'}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-1">
                  <span className="col-span-4 text-slate-500 font-medium">Kelas / Rombel</span>
                  <span className="col-span-1 text-slate-400">:</span>
                  <span className="col-span-7 font-bold text-slate-900">{activeStudent.kelas}</span>
                </div>
                <div className="grid grid-cols-12 gap-1">
                  <span className="col-span-4 text-slate-500 font-medium">Nama Orang Tua</span>
                  <span className="col-span-1 text-slate-400">:</span>
                  <span className="col-span-7 text-slate-800">{activeStudent.parentName || '-'}</span>
                </div>
                <div className="grid grid-cols-12 gap-1">
                  <span className="col-span-4 text-slate-500 font-medium">No. WA Terdaftar</span>
                  <span className="col-span-1 text-slate-400">:</span>
                  <span className="col-span-7 font-mono text-emerald-700 font-semibold">
                    {activeStudent.parentPhone || '-'}
                  </span>
                </div>
              </div>

              {/* HIGHLIGHTED CREDENTIALS BOX */}
              <div className="bg-emerald-50/80 border-2 border-emerald-600 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-emerald-900 tracking-wider uppercase flex items-center gap-1">
                    <Key className="w-3.5 h-3.5 text-emerald-700" />
                    <span>KREDENSIAL LOGIN RESMI (GUNAKAN NOMOR NIS)</span>
                  </span>
                  {isUsernameNis ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white flex items-center gap-1">
                      <Check className="w-3 h-3" /> Akun = NIS
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      Format Khusus
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="bg-white border border-emerald-200 rounded-xl p-2.5 shadow-2xs">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase block">
                      Username / ID Login:
                    </span>
                    <span className="text-base sm:text-lg font-mono font-extrabold text-slate-900 block tracking-tight">
                      {username}
                    </span>
                    <span className="text-[9px] text-slate-500 italic block mt-0.5">
                      (Ketikkan nomor NIS di atas)
                    </span>
                  </div>

                  <div className="bg-white border border-emerald-200 rounded-xl p-2.5 shadow-2xs">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase block">
                      Kata Sandi / Password:
                    </span>
                    <span className="text-base sm:text-lg font-mono font-extrabold text-slate-900 block tracking-tight">
                      {password}
                    </span>
                    <span className="text-[9px] text-slate-500 italic block mt-0.5">
                      (Sama dengan nomor NIS siswa)
                    </span>
                  </div>
                </div>

                {/* Portal Web Address */}
                <div className="bg-white/80 border border-emerald-200/80 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs">
                  <span className="text-[10px] font-bold text-slate-600">Alamat Website:</span>
                  <span className="font-mono font-bold text-emerald-800 text-[11px] truncate max-w-[240px]">
                    {appUrl}
                  </span>
                </div>
              </div>

              {/* Login Instructions & QR */}
              <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="space-y-1 text-[10px] text-slate-600 flex-1">
                  <span className="font-bold text-slate-800 block text-[11px]">
                    Langkah Masuk Aplikasi:
                  </span>
                  <p>1. Buka browser Chrome / Safari di smartphone atau laptop Anda.</p>
                  <p>2. Akses alamat website di atas atau scan QR Code di samping.</p>
                  <p>3. Masukkan <strong>Username ({username})</strong> & <strong>Password ({password})</strong>.</p>
                  <p>4. Tekan tombol <strong>"Masuk Sekarang"</strong>.</p>
                </div>

                {qrCodeDataUrl ? (
                  <div className="text-center shrink-0">
                    <img
                      src={qrCodeDataUrl}
                      alt="QR Code Login"
                      className="w-16 h-16 rounded border border-emerald-600 bg-white p-0.5 shadow-2xs"
                    />
                    <span className="text-[8px] font-bold text-emerald-700 block mt-0.5">
                      Scan QR Login
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Signature Footer */}
              <div className="pt-2 flex justify-between text-[9px] text-slate-600 border-t border-slate-200">
                <div>
                  <p>Mengetahui,</p>
                  <p className="font-bold text-slate-800 mt-5">
                    {schoolSettings?.coordinatorName || 'Nurhadi, S.Pd'}
                  </p>
                  <p className="text-[8px] text-slate-500">Koordinator Program Adab & Ibadah</p>
                </div>
                <div className="text-right">
                  <p>Sukoharjo, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  <p className="font-bold text-slate-800 mt-5">
                    {schoolSettings?.principalName || 'Muh. Saifuddin, S.Si.'}
                  </p>
                  <p className="text-[8px] text-slate-500">Kepala SMP Islam Al Azhar 21</p>
                </div>
              </div>
            </div>
          </div>

          {/* Action & Sharing Panel (Right Col - 5 cols) */}
          <div className="lg:col-span-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              {/* Quick Status Box */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Status Akun Login Siswa
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Aktif & Sinkron</span>
                  </span>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <p>
                    • Siswa: <strong>{activeStudent.name}</strong> ({activeStudent.kelas})
                  </p>
                  <p>
                    • Username: <code className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{username}</code>
                  </p>
                  <p>
                    • Password: <code className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{password}</code>
                  </p>
                </div>

                {!isUsernameNis && (
                  <button
                    type="button"
                    disabled={isApplyingNis}
                    onClick={handleMakeNis}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <Key className="w-3.5 h-3.5" />
                    <span>{isApplyingNis ? 'Menyetel...' : 'Samakan Username & Password = NIS'}</span>
                  </button>
                )}
              </div>

              {/* Action Buttons: WhatsApp, Copy, Single PDF */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Aksi Berbagi untuk {activeStudent.name.split(' ')[0]}:
                </span>

                {/* 1. Share via WhatsApp */}
                <button
                  type="button"
                  onClick={handleShareToWhatsApp}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 cursor-pointer transition-all active:scale-[0.99]"
                >
                  <Send className="w-4 h-4" />
                  <span>Kirim ke WhatsApp Wali Murid</span>
                </button>

                {/* 2. Download Single PDF */}
                <button
                  type="button"
                  disabled={isDownloadingPdf}
                  onClick={handleDownloadSinglePdf}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs shadow-md cursor-pointer transition-all active:scale-[0.99] disabled:opacity-50"
                >
                  <Download className={`w-4 h-4 ${isDownloadingPdf ? 'animate-bounce' : ''}`} />
                  <span>{isDownloadingPdf ? 'Membuat File PDF...' : 'Unduh Kartu PDF (1 Siswa)'}</span>
                </button>

                {/* 3. Copy Credential Message */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
                    title="Salin pesan WA lengkap"
                  >
                    <Copy className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Salin Pesan WA</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyCredentialsOnly}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
                    title="Salin kredensial singkat"
                  >
                    <Key className="w-3.5 h-3.5 text-amber-600" />
                    <span>Salin User/Pass</span>
                  </button>
                </div>
              </div>

              {/* Bulk / Collective Sharing Box */}
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                    Cetak / Unduh Kolektif (Rombel)
                  </span>
                  <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400">
                    {filteredStudents.length} Siswa
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Unduh seluruh kartu login siswa pada{' '}
                  <strong>
                    {selectedClass === 'ALL' ? 'Semua Rombel (7A–9E)' : `Kelas ${selectedClass}`}
                  </strong>{' '}
                  dalam 1 file PDF gabungan untuk dicetak atau dibagikan ke orang tua.
                </p>

                <button
                  type="button"
                  disabled={isBulkDownloading}
                  onClick={handleDownloadBulkPdf}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border-2 border-emerald-700 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs shadow-md shadow-emerald-700/20 cursor-pointer transition-all active:scale-[0.99] disabled:opacity-50"
                >
                  <Download className={`w-4 h-4 ${isBulkDownloading ? 'animate-spin' : ''}`} />
                  <span>
                    {isBulkDownloading
                      ? 'Sedang Memproses PDF Kolektif...'
                      : `Unduh PDF Kolektif (${filteredStudents.length} Siswa)`}
                  </span>
                </button>
              </div>
            </div>

            {/* Bottom Close Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
              >
                Tutup Jendela
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
