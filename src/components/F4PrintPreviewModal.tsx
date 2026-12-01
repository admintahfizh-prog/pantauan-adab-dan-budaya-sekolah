import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Maximize2,
  Printer,
  RefreshCw,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  exportReportElementToPdf,
  extractCleanReportHtml,
  printReportElementOnly,
} from '../utils/printAndPdf';

export interface PreviewNavigableStudent {
  id: string;
  name: string;
  kelas: string;
  nis?: string;
}

interface F4PrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  elementId: 'alazhar-report-sheet' | 'alazhar-budaya-report-sheet';
  reportType: 'adab' | 'budaya';
  documentTitle: string;
  pdfFileName: string;
  studentName: string;
  studentKelas: string;
  studentId: string;
  semester: string;
  studentsList?: PreviewNavigableStudent[];
  onSelectStudent?: (studentId: string) => void;
  onPrintTriggered?: (result: 'printed' | 'print_tab_opened' | 'pdf_fallback') => void;
}

export const F4PrintPreviewModal: React.FC<F4PrintPreviewModalProps> = ({
  isOpen,
  onClose,
  elementId,
  reportType,
  documentTitle,
  pdfFileName,
  studentName,
  studentKelas,
  studentId,
  semester,
  studentsList = [],
  onSelectStudent,
  onPrintTriggered,
}) => {
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [zoomPercent, setZoomPercent] = useState<number>(75);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isTransitioningStudent, setIsTransitioningStudent] = useState<boolean>(false);

  const refreshPreviewHtml = useCallback(() => {
    const html = extractCleanReportHtml(elementId);
    if (html) {
      setPreviewHtml(html);
      setIsTransitioningStudent(false);
    }
  }, [elementId]);

  useEffect(() => {
    if (!isOpen) return;
    if (typeof window !== 'undefined') {
      if (window.innerWidth < 640) {
        setZoomPercent(45);
      } else if (window.innerWidth < 1024) {
        setZoomPercent(65);
      } else {
        setZoomPercent(75);
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      refreshPreviewHtml();
    });
    const timer1 = setTimeout(refreshPreviewHtml, 60);
    const timer2 = setTimeout(refreshPreviewHtml, 180);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [isOpen, elementId, studentId, semester, studentName, studentKelas, refreshPreviewHtml]);

  const canNavigateStudents = Boolean(onSelectStudent && studentsList.length > 1);
  const currentStudentIndex = studentsList.findIndex((s) => s.id === studentId);
  const resolvedIndex = currentStudentIndex >= 0 ? currentStudentIndex : 0;

  const prevStudent =
    canNavigateStudents && studentsList.length > 1
      ? studentsList[(resolvedIndex - 1 + studentsList.length) % studentsList.length]
      : null;

  const nextStudent =
    canNavigateStudents && studentsList.length > 1
      ? studentsList[(resolvedIndex + 1) % studentsList.length]
      : null;

  const handleGoToStudent = useCallback(
    (targetId: string, label?: string) => {
      if (!onSelectStudent || targetId === studentId) return;
      setIsTransitioningStudent(true);
      onSelectStudent(targetId);
      if (label) {
        setStatusNote(`Menampilkan pratinjau raport: ${label}`);
        setTimeout(() => setStatusNote(null), 2200);
      }
    },
    [onSelectStudent, studentId]
  );

  const handlePrevStudent = useCallback(() => {
    if (!prevStudent) return;
    handleGoToStudent(prevStudent.id, `${prevStudent.name} (${prevStudent.kelas})`);
  }, [prevStudent, handleGoToStudent]);

  const handleNextStudent = useCallback(() => {
    if (!nextStudent) return;
    handleGoToStudent(nextStudent.id, `${nextStudent.name} (${nextStudent.kelas})`);
  }, [nextStudent, handleGoToStudent]);

  // Keyboard navigation (Left / Right arrows) for quick teacher browsing
  useEffect(() => {
    if (!isOpen || !canNavigateStudents) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevStudent();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextStudent();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, canNavigateStudents, handlePrevStudent, handleNextStudent, onClose]);

  if (!isOpen) return null;

  // F4 dimensions at 96 DPI: 215mm = 812.6px, 330mm = 1247.2px
  const f4WidthPx = 813;
  const f4HeightPx = 1247;
  const scale = zoomPercent / 100;

  const handleConfirmPrint = async () => {
    setStatusNote('Membuka dialog print komputer untuk halaman raport ukuran F4...');
    const res = await printReportElementOnly(elementId, documentTitle, pdfFileName, {
      reportType,
      studentId,
      semester,
    });
    if (onPrintTriggered) {
      onPrintTriggered(res);
    }
    setTimeout(() => setStatusNote(null), 4000);
  };

  const handlePrintAndNext = async () => {
    await handleConfirmPrint();
    if (nextStudent) {
      setTimeout(() => {
        handleGoToStudent(nextStudent.id, `${nextStudent.name} (${nextStudent.kelas})`);
      }, 450);
    }
  };

  const handleDownloadF4Pdf = async () => {
    setIsDownloadingPdf(true);
    setStatusNote('Menyiapkan file PDF Ukuran F4 (215 × 330 mm)...');
    await exportReportElementToPdf(elementId, pdfFileName);
    setIsDownloadingPdf(false);
    setStatusNote(`File PDF F4 (${pdfFileName}) berhasil diunduh.`);
    setTimeout(() => setStatusNote(null), 3500);
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex flex-col bg-slate-950/85 backdrop-blur-xs">
      {/* Top Action & Print Configuration Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2.5 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-400">
            <Printer className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                Pratinjau Cetak Raport — Kertas F4 (215 × 330 mm)
              </h3>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                <CheckCircle2 className="w-3 h-3" />1 Halaman Utuh
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {reportType === 'adab'
                ? 'Laporan Adab & Ibadah Harian'
                : 'Raport Budaya Sekolah'}{' '}
              · <span className="font-bold text-white">{studentName}</span> (Kelas{' '}
              {studentKelas}) · Semester {semester}
            </p>
          </div>
        </div>

        {/* Center Zoom Controls */}
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-2.5 py-1.5">
          <button
            type="button"
            onClick={() => setZoomPercent((z) => Math.max(40, z - 10))}
            className="rounded-lg p-1 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
            title="Perkecil Pratinjau"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          {([55, 75, 90, 100] as const).map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => setZoomPercent(pct)}
              className={`rounded-md px-2 py-0.5 text-xs font-bold transition-colors cursor-pointer ${
                zoomPercent === pct
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {pct}%
            </button>
          ))}
          <button
            type="button"
            onClick={() => setZoomPercent((z) => Math.min(125, z + 10))}
            className="rounded-lg p-1 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
            title="Perbesar Pratinjau"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={refreshPreviewHtml}
            className="ml-1 rounded-lg p-1 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
            title="Muat Ulang Pratinjau"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Primary Confirmation Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isDownloadingPdf}
            onClick={handleDownloadF4Pdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 px-3 py-2 text-xs font-bold text-slate-100 transition-colors cursor-pointer"
            title="Unduh File PDF Ukuran F4 (215 x 330 mm)"
          >
            <FileDown className="w-4 h-4 text-emerald-400" />
            <span>{isDownloadingPdf ? 'Membuat PDF...' : 'Unduh PDF (F4)'}</span>
          </button>

          <button
            type="button"
            onClick={handleConfirmPrint}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-md shadow-emerald-950/50 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Konfirmasi & Cetak Print (F4)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-rose-600 hover:border-rose-500 px-3 py-2 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
            title="Tutup Pratinjau"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Tutup</span>
          </button>
        </div>
      </div>

      {/* Teacher Quick Student Navigation Bar (Prev / Dropdown / Next) */}
      {canNavigateStudents && (
        <div className="border-b border-slate-800 bg-slate-900/90 px-4 py-2 text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            {/* Prev Student Button */}
            <button
              type="button"
              onClick={handlePrevStudent}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 hover:border-emerald-500/50 px-3 py-1.5 text-xs font-bold text-slate-100 transition-all cursor-pointer"
              title={
                prevStudent
                  ? `Sebelumnya: ${prevStudent.name} (${prevStudent.kelas}) [Tombol Panah Kiri ←]`
                  : 'Murid Sebelumnya'
              }
            >
              <ChevronLeft className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="flex flex-col items-start text-left">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold leading-none">
                  Sebelumnya (Prev)
                </span>
                {prevStudent && (
                  <span className="text-xs font-extrabold text-white truncate max-w-[140px] sm:max-w-[200px]">
                    {prevStudent.name} ({prevStudent.kelas})
                  </span>
                )}
              </div>
            </button>

            {/* Center Student Selector & Counter */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-950/80 border border-emerald-700/60 px-3 py-1.5 text-xs font-extrabold text-emerald-300">
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Murid {resolvedIndex + 1} dari {studentsList.length}
                </span>
              </div>

              <select
                value={studentId}
                onChange={(e) => {
                  const chosen = studentsList.find((s) => s.id === e.target.value);
                  handleGoToStudent(
                    e.target.value,
                    chosen ? `${chosen.name} (${chosen.kelas})` : undefined
                  );
                }}
                aria-label="Pilih Murid pada Pratinjau Cetak"
                className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-white focus:border-emerald-500 focus:outline-none cursor-pointer max-w-[240px] sm:max-w-[320px]"
              >
                {studentsList.map((stu, idx) => (
                  <option key={stu.id} value={stu.id}>
                    {idx + 1}. {stu.name} — Kelas {stu.kelas}
                    {stu.nis ? ` (NIS: ${stu.nis})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Next Student Button */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleNextStudent}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 hover:border-emerald-500/50 px-3 py-1.5 text-xs font-bold text-slate-100 transition-all cursor-pointer"
                title={
                  nextStudent
                    ? `Berikutnya: ${nextStudent.name} (${nextStudent.kelas}) [Tombol Panah Kanan →]`
                    : 'Murid Berikutnya'
                }
              >
                <div className="flex flex-col items-end text-right">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold leading-none">
                    Berikutnya (Next)
                  </span>
                  {nextStudent && (
                    <span className="text-xs font-extrabold text-white truncate max-w-[140px] sm:max-w-[200px]">
                      {nextStudent.name} ({nextStudent.kelas})
                    </span>
                  )}
                </div>
                <ChevronRight className="w-4 h-4 text-emerald-400 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Notification Strip */}
      {statusNote && (
        <div className="bg-emerald-900/90 border-b border-emerald-700 px-4 py-1.5 text-center text-xs font-bold text-emerald-100">
          {statusNote}
        </div>
      )}

      {/* Main Visual F4 Paper Stage with Floating Prev/Next Paddles */}
      <div className="relative flex-1 overflow-auto p-4 sm:p-6 flex flex-col items-center">
        {/* Floating Left/Right Quick Navigation Paddles on Desktop */}
        {canNavigateStudents && prevStudent && (
          <button
            type="button"
            onClick={handlePrevStudent}
            className="hidden lg:flex fixed left-5 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-1 rounded-2xl border border-slate-700/90 bg-slate-900/90 hover:bg-emerald-900/90 hover:border-emerald-500 p-3 text-white shadow-2xl transition-all cursor-pointer group"
            title={`Sebelumnya: ${prevStudent.name} (${prevStudent.kelas})`}
          >
            <ChevronLeft className="w-6 h-6 text-emerald-400 group-hover:-translate-x-0.5 transition-transform" />
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
              Prev
            </span>
            <span className="max-w-[96px] truncate text-[11px] font-bold text-emerald-300">
              {prevStudent.name}
            </span>
          </button>
        )}

        {canNavigateStudents && nextStudent && (
          <button
            type="button"
            onClick={handleNextStudent}
            className="hidden lg:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-1 rounded-2xl border border-slate-700/90 bg-slate-900/90 hover:bg-emerald-900/90 hover:border-emerald-500 p-3 text-white shadow-2xl transition-all cursor-pointer group"
            title={`Berikutnya: ${nextStudent.name} (${nextStudent.kelas})`}
          >
            <ChevronRight className="w-6 h-6 text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
              Next
            </span>
            <span className="max-w-[96px] truncate text-[11px] font-bold text-emerald-300">
              {nextStudent.name}
            </span>
          </button>
        )}

        {/* Paper Spec Badge */}
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2.5 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800/90 border border-slate-700 px-3 py-1 font-semibold">
            <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
            Ukuran Kertas: <strong className="text-white">F4 / Folio (215 mm × 330 mm)</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800/90 border border-slate-700 px-3 py-1 font-semibold">
            Halaman: <strong className="text-emerald-400">Halaman 1 dari 1 (Halaman Raport Saja)</strong>
          </span>
          {canNavigateStudents && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800/90 border border-slate-700 px-3 py-1 font-semibold text-slate-300">
              Tips Guru: Gunakan tombol <strong className="text-white">← Prev / Next →</strong> untuk berpindah murid
            </span>
          )}
        </div>

        {/* Scaled F4 Sheet Container */}
        <div
          style={{
            width: `${Math.round(f4WidthPx * scale)}px`,
            height: `${Math.round(f4HeightPx * scale)}px`,
          }}
          className="relative transition-all duration-150 ease-out select-text"
        >
          <div
            style={{
              width: '215mm',
              height: '330mm',
              minHeight: '330mm',
              maxHeight: '330mm',
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className={`bg-white text-black shadow-[0_20px_60px_rgba(0,0,0,0.65)] ring-1 ring-slate-400/40 overflow-hidden box-border transition-opacity duration-150 ${
              isTransitioningStudent ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {previewHtml ? (
              <div
                className="w-[215mm] h-[330mm]"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <div className="flex h-full min-h-[1247px] flex-col items-center justify-center gap-3 p-12 text-slate-500">
                <RefreshCw className="h-8 w-8 animate-spin text-emerald-600" />
                <p className="text-sm font-bold">Memuat Pratinjau Lembar Raport F4...</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Confirmation & Next/Prev Footer */}
      <div className="border-t border-slate-800 bg-slate-900/95 px-4 py-3 text-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3">
          {canNavigateStudents ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevStudent}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-extrabold text-slate-200 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 text-emerald-400" />
                <span>Murid Sebelumnya</span>
              </button>
              <span className="text-xs font-bold text-slate-400 px-1">
                {resolvedIndex + 1} / {studentsList.length}
              </span>
              <button
                type="button"
                onClick={handleNextStudent}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-extrabold text-slate-200 transition-colors cursor-pointer"
              >
                <span>Murid Berikutnya</span>
                <ChevronRight className="w-4 h-4 text-emerald-400" />
              </button>
            </div>
          ) : (
            <div className="text-xs text-slate-300 text-center sm:text-left">
              Pastikan tampilan raport di atas sudah sesuai sebelum mencetak lembar F4.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700 cursor-pointer"
            >
              Kembali ke Editor
            </button>

            <button
              type="button"
              onClick={handleConfirmPrint}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Print (F4)</span>
            </button>

            {canNavigateStudents && nextStudent && (
              <button
                type="button"
                onClick={handlePrintAndNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 shadow-lg transition-colors cursor-pointer"
                title={`Cetak raport ${studentName} lalu otomatis pindah ke ${nextStudent.name}`}
              >
                <Printer className="w-4 h-4" />
                <span>Cetak & Lanjut Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
