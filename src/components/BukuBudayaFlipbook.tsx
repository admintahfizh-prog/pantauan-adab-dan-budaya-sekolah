import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Layers,
  List,
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BUILTIN_BUKU_BUDAYA_PAGES,
  BukuBudayaBuiltinPage,
} from '../data/budayaSekolahData';

declare global {
  interface Window {
    pdfjsLib?: {
      GlobalWorkerOptions: { workerSrc: string };
      getDocument: (src: { data: ArrayBuffer }) => {
        promise: Promise<{
          numPages: number;
          getPage: (num: number) => Promise<{
            getViewport: (opts: { scale: number }) => { width: number; height: number };
            render: (ctx: {
              canvasContext: CanvasRenderingContext2D;
              viewport: { width: number; height: number };
            }) => { promise: Promise<void> };
          }>;
        }>;
      };
    };
  }
}

async function ensurePdfJsLoaded(): Promise<boolean> {
  if (window.pdfjsLib) return true;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.crossOrigin = 'anonymous';
    script.async = true;
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve(true);
      } else {
        resolve(false);
      }
    };
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

function readImageCompressed(file: File, maxWidth = 1100): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const raw = ev.target?.result as string;
      if (!raw) {
        resolve('');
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
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } else {
          resolve(raw);
        }
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

export const BukuBudayaFlipbook: React.FC = () => {
  const {
    students,
    selectedStudentId,
    schoolSettings,
    updateSchoolSettings,
    violationCodes,
    uploadedFlipbooks,
    addUploadedFlipbook,
    deleteUploadedFlipbook,
  } = useApp();

  const activeStudent =
    students.find((s) => s.id === selectedStudentId) || students[0];

  // Mode: 'builtin' (Buku Budaya Sekolah SMPI Al Azhar 21 resmi) or uploaded flipbook ID
  const [activeBookSource, setActiveBookSource] = useState<string>('builtin');
  const [currentSpreadIndex, setCurrentSpreadIndex] = useState<number>(0);
  const [singlePageMode, setSinglePageMode] = useState<boolean>(false);
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showTocDrawer, setShowTocDrawer] = useState<boolean>(false);
  const [studentPhotoUrl, setStudentPhotoUrl] = useState<string>('');

  // Upload state
  const [isConvertingPdf, setIsConvertingPdf] = useState<boolean>(false);
  const [conversionProgress, setConversionProgress] = useState<string>('');
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string | null>(null);

  const activeUploadedBook = uploadedFlipbooks.find((b) => b.id === activeBookSource);

  // Filter builtin pages if searching
  const filteredBuiltinPages = searchQuery.trim()
    ? BUILTIN_BUKU_BUDAYA_PAGES.filter(
        (p) =>
          p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.chapter.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.content.some((c) => c.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : BUILTIN_BUKU_BUDAYA_PAGES;

  const totalItems = activeUploadedBook
    ? activeUploadedBook.pageImages.length
    : filteredBuiltinPages.length;

  const stepSize = singlePageMode ? 1 : 2;
  const maxIndex = Math.max(0, totalItems - 1);

  const triggerFlip = (targetIdx: number, dir: 'next' | 'prev') => {
    const clamped = Math.max(0, Math.min(maxIndex, targetIdx));
    if (clamped === currentSpreadIndex) return;
    setFlipDirection(dir);
    setTimeout(() => {
      setCurrentSpreadIndex(clamped);
    }, 140);
    setTimeout(() => {
      setFlipDirection(null);
    }, 340);
  };

  const handleNext = () => {
    if (currentSpreadIndex + stepSize <= maxIndex) {
      triggerFlip(currentSpreadIndex + stepSize, 'next');
    } else if (currentSpreadIndex < maxIndex) {
      triggerFlip(maxIndex, 'next');
    }
  };

  const handlePrev = () => {
    if (currentSpreadIndex - stepSize >= 0) {
      triggerFlip(currentSpreadIndex - stepSize, 'prev');
    } else if (currentSpreadIndex > 0) {
      triggerFlip(0, 'prev');
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Handle PDF or Multiple Images upload to create an interactive Flipbook
  const handleUploadBookFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const firstFile = files[0];

    // Case 1: PDF file uploaded
    if (firstFile.type === 'application/pdf' || firstFile.name.toLowerCase().endsWith('.pdf')) {
      setIsConvertingPdf(true);
      setConversionProgress('Memuat mesin pembaca PDF Flipbook...');
      try {
        const loaded = await ensurePdfJsLoaded();
        if (!loaded || !window.pdfjsLib) {
          setIsConvertingPdf(false);
          setUploadStatusMsg('Gagal memuat pembaca PDF. Pastikan koneksi internet aktif atau unggah file gambar.');
          return;
        }

        const arrayBuffer = await firstFile.arrayBuffer();
        const pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        const numPages = pdfDoc.numPages;
        const renderedPages: string[] = [];

        // Render up to 120 pages so the full Buku Budaya Sekolah PDF can be flipped!
        const limitPages = Math.min(numPages, 120);
        for (let pageNum = 1; pageNum <= limitPages; pageNum++) {
          setConversionProgress(`Merender halaman ${pageNum} dari ${limitPages} ke Flipbook...`);
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1.35 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport }).promise;
            renderedPages.push(canvas.toDataURL('image/jpeg', 0.82));
          }
        }

        if (renderedPages.length > 0) {
          const cleanTitle = firstFile.name.replace(/\.pdf$/i, '');
          addUploadedFlipbook({
            title: cleanTitle,
            fileName: firstFile.name,
            pageImages: renderedPages,
          });
          setUploadStatusMsg(
            `Berhasil mengunggah "${firstFile.name}" (${renderedPages.length} halaman siap di-flip!).`
          );
          setTimeout(() => setUploadStatusMsg(null), 4000);
        }
      } catch {
        setUploadStatusMsg('Terjadi kendala saat membaca file PDF. Silakan coba file PDF lain.');
      } finally {
        setIsConvertingPdf(false);
        setConversionProgress('');
      }
      return;
    }

    // Case 2: One or more Image files uploaded
    setIsConvertingPdf(true);
    setConversionProgress(`Memproses ${files.length} gambar halaman buku...`);
    const pageImages: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const dataUrl = await readImageCompressed(files[i], 1100);
      if (dataUrl) pageImages.push(dataUrl);
    }
    setIsConvertingPdf(false);
    setConversionProgress('');

    if (pageImages.length > 0) {
      const title =
        files.length === 1
          ? firstFile.name.replace(/\.[^.]+$/, '')
          : `Buku Budaya Upload (${files.length} Halaman)`;
      addUploadedFlipbook({
        title,
        fileName: firstFile.name,
        pageImages,
      });
      setUploadStatusMsg(
        `Berhasil mengunggah ${pageImages.length} halaman gambar ke Buku Flipbook!`
      );
      setTimeout(() => setUploadStatusMsg(null), 4000);
    }
  };

  // Switch automatically to newly uploaded book
  useEffect(() => {
    if (uploadedFlipbooks.length > 0 && activeBookSource === 'builtin' && uploadStatusMsg) {
      setActiveBookSource(uploadedFlipbooks[0].id);
      setCurrentSpreadIndex(0);
    }
  }, [uploadedFlipbooks, activeBookSource, uploadStatusMsg]);

  const renderBuiltinPage = (page: BukuBudayaBuiltinPage | undefined, side: 'left' | 'right') => {
    if (!page) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
          <BookOpen className="w-10 h-10 mb-2 opacity-40" />
          <p className="text-xs font-medium">Akhir Halaman Buku Budaya Sekolah</p>
        </div>
      );
    }

    return (
      <div className="h-full flex flex-col justify-between p-5 sm:p-7 bg-[#FFFEFA] text-slate-900 select-text relative">
        {/* Subtle Page Spine Shadow */}
        <div
          className={`pointer-events-none absolute top-0 bottom-0 w-6 ${
            side === 'left'
              ? 'right-0 bg-gradient-to-l from-black/[0.06] to-transparent'
              : 'left-0 bg-gradient-to-r from-black/[0.06] to-transparent'
          }`}
        />

        {/* Top Running Header */}
        <div>
          <div className="flex items-center justify-between border-b border-amber-900/15 pb-2 mb-4 text-[11px] text-slate-500">
            <span className="font-semibold text-emerald-800">{page.chapter}</span>
            <span className="font-mono">{page.badge || `Hlm. ${page.pageNumber}`}</span>
          </div>

          {/* COVER PAGE (Page 0) */}
          {page.type === 'cover' ? (
            <div className="flex flex-col items-center text-center py-2 space-y-4">
              {/* Top Logo: Interactive Upload Gambar Logo */}
              <div className="flex flex-col items-center gap-1.5">
                {schoolSettings.logoAlAzharUrl ? (
                  <div className="group relative flex flex-col items-center">
                    <img
                      src={schoolSettings.logoAlAzharUrl}
                      alt="Logo Sampul Buku Budaya"
                      className="w-20 h-20 object-contain"
                    />
                    <div className="mt-1 flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer">
                        <Upload className="w-2.5 h-2.5" />
                        <span>Ganti Logo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const url = await readImageCompressed(f, 600);
                            if (url) {
                              updateSchoolSettings({
                                ...schoolSettings,
                                logoAlAzharUrl: url,
                              });
                              setUploadStatusMsg('Logo Sampul Buku Budaya Sekolah berhasil diperbarui!');
                              setTimeout(() => setUploadStatusMsg(null), 3500);
                            }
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
                  <label className="w-24 h-24 rounded-xl border-2 border-dashed border-emerald-600 bg-emerald-50/50 hover:bg-emerald-50 flex flex-col items-center justify-center p-2 text-emerald-800 cursor-pointer transition-colors">
                    <Upload className="w-6 h-6 text-emerald-700 mb-1" />
                    <span className="text-[10px] font-bold leading-tight text-center">
                      Upload Gambar Logo
                    </span>
                    <span className="text-[8px] text-slate-500 mt-0.5">
                      Klik Pilih File
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await readImageCompressed(f, 600);
                        if (url) {
                          updateSchoolSettings({
                            ...schoolSettings,
                            logoAlAzharUrl: url,
                          });
                          setUploadStatusMsg('Gambar Logo Sampul Buku Budaya berhasil diunggah!');
                          setTimeout(() => setUploadStatusMsg(null), 3500);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <h2 className="text-lg sm:text-xl font-extrabold tracking-wide text-slate-900 uppercase">
                  BUKU BUDAYA SEKOLAH
                </h2>
                <h3 className="text-sm sm:text-base font-extrabold text-emerald-800 uppercase">
                  SMPI AL AZHAR 21 SUKOHARJO
                </h3>
              </div>

              {/* 3 x 4 Photo Frame (Interactive Upload) */}
              <div className="my-2">
                <label className="group relative w-28 h-36 border-2 border-slate-800 bg-white flex flex-col items-center justify-center cursor-pointer overflow-hidden shadow-xs hover:border-emerald-700 transition-colors">
                  {studentPhotoUrl ? (
                    <img
                      src={studentPhotoUrl}
                      alt="Foto 3x4"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <User className="w-7 h-7 text-slate-400 mb-1" />
                      <span className="text-sm font-serif font-bold text-slate-700">3 x 4</span>
                      <span className="text-[9px] text-emerald-700 font-semibold mt-1 opacity-80 group-hover:underline">
                        Klik Pasang Foto
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await readImageCompressed(f, 500);
                      if (url) setStudentPhotoUrl(url);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Student Identity Lines matching Page 1 of Buku Budaya PDF */}
              <div className="w-full max-w-xs text-left text-xs space-y-1.5 pt-2 border-t border-slate-200">
                <div className="grid grid-cols-12">
                  <span className="col-span-5 font-medium text-slate-700">Nama Lengkap</span>
                  <span className="col-span-1">:</span>
                  <span className="col-span-6 font-bold text-slate-900">{activeStudent?.name || '-'}</span>
                </div>
                <div className="grid grid-cols-12">
                  <span className="col-span-5 font-medium text-slate-700">Nama Panggilan</span>
                  <span className="col-span-1">:</span>
                  <span className="col-span-6 font-semibold text-slate-900">
                    {activeStudent?.name ? activeStudent.name.split(' ')[0] : '-'}
                  </span>
                </div>
                <div className="grid grid-cols-12">
                  <span className="col-span-5 font-medium text-slate-700">NIS / NISN</span>
                  <span className="col-span-1">:</span>
                  <span className="col-span-6 font-mono font-semibold text-slate-900">
                    {activeStudent?.nis || '-'} / {activeStudent?.nisn || '-'}
                  </span>
                </div>
                <div className="grid grid-cols-12">
                  <span className="col-span-5 font-medium text-slate-700">Kelas</span>
                  <span className="col-span-1">:</span>
                  <span className="col-span-6 font-bold text-slate-900">{activeStudent?.kelas || '-'}</span>
                </div>
                <div className="grid grid-cols-12">
                  <span className="col-span-5 font-medium text-slate-700">Wali Murid</span>
                  <span className="col-span-1">:</span>
                  <span className="col-span-6 font-medium text-slate-900">
                    {activeStudent?.parentName || '-'}
                  </span>
                </div>
                <div className="grid grid-cols-12">
                  <span className="col-span-5 font-medium text-slate-700">No. Telepon</span>
                  <span className="col-span-1">:</span>
                  <span className="col-span-6 font-mono text-slate-900">
                    {activeStudent?.parentPhone || '-'}
                  </span>
                </div>
              </div>
            </div>
          ) : page.type === 'awards-table' ? (
            <div className="space-y-2.5">
              <div className="text-center mb-2">
                <h3 className="text-sm font-extrabold uppercase text-slate-900">{page.title}</h3>
                <p className="text-[11px] text-slate-500">{page.subtitle}</p>
              </div>
              <div className="max-h-[360px] overflow-y-auto border border-slate-300 rounded">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-200 text-slate-900 font-bold">
                      <th className="border border-slate-300 py-1 px-2 w-10 text-center">No</th>
                      <th className="border border-slate-300 py-1 px-2.5 text-left">
                        Jenis Penghargaan
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.content.map((item, idx) => (
                      <tr key={idx} className="odd:bg-white even:bg-amber-50/30">
                        <td className="border border-slate-300 py-1 px-2 text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 py-1 px-2.5">{item}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : page.type === 'violations-table' ? (
            <div className="space-y-2.5">
              <div className="text-center mb-2">
                <h3 className="text-sm font-extrabold uppercase text-slate-900">{page.title}</h3>
                <p className="text-[11px] text-slate-500">{page.subtitle}</p>
              </div>
              <div className="max-h-[360px] overflow-y-auto border border-slate-300 rounded">
                <table className="w-full text-[10.5px] border-collapse">
                  <thead>
                    <tr className="bg-slate-200 text-slate-900 font-bold sticky top-0">
                      <th className="border border-slate-300 py-1 px-1.5 w-12 text-center">Kode</th>
                      <th className="border border-slate-300 py-1 px-2 text-left">
                        Jenis Pelanggaran
                      </th>
                      <th className="border border-slate-300 py-1 px-1.5 w-20 text-center">
                        Kategori
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {violationCodes.map((vc) => (
                      <tr key={vc.kode} className="odd:bg-white even:bg-slate-50">
                        <td className="border border-slate-300 py-1 px-1.5 text-center font-mono font-bold">
                          {vc.kode}
                        </td>
                        <td className="border border-slate-300 py-1 px-2">
                          {vc.jenisPelanggaran}
                        </td>
                        <td className="border border-slate-300 py-1 px-1.5 text-center font-semibold">
                          {vc.kategoriDetail}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-center border-b border-slate-200 pb-2.5">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 uppercase tracking-tight">
                  {page.title}
                </h3>
                {page.subtitle && (
                  <p className="text-[11px] font-medium text-emerald-800 mt-0.5">
                    {page.subtitle}
                  </p>
                )}
              </div>

              <div className="space-y-2.5 text-xs leading-relaxed text-slate-800">
                {page.content.map((paragraph, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-lg ${
                      page.type === 'toc'
                        ? 'font-mono text-[11px] py-1 px-2 bg-amber-50/40 border-b border-dashed border-slate-200 rounded-none'
                        : 'bg-amber-50/30 border border-amber-900/10'
                    }`}
                  >
                    {paragraph}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Running Footer Matching Original Book */}
        <div className="pt-3 mt-4 border-t border-amber-900/15 flex items-center justify-between text-[10px] text-slate-500 font-medium">
          <span>Buku Budaya Sekolah SMPI Al Azhar 21 Sukoharjo</span>
          <span className="font-mono font-bold text-slate-700">{page.pageNumber}</span>
        </div>
      </div>
    );
  };

  const renderUploadedImagePage = (imgUrl: string | undefined, pageNumber: number, side: 'left' | 'right') => {
    if (!imgUrl) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400 bg-[#FFFEFA]">
          <BookOpen className="w-10 h-10 mb-2 opacity-40" />
          <p className="text-xs font-medium">Halaman Akhir Buku</p>
        </div>
      );
    }

    return (
      <div className="h-full flex flex-col justify-between bg-[#FFFEFA] text-slate-900 relative overflow-hidden">
        <div
          className={`pointer-events-none absolute top-0 bottom-0 w-6 z-10 ${
            side === 'left'
              ? 'right-0 bg-gradient-to-l from-black/[0.08] to-transparent'
              : 'left-0 bg-gradient-to-r from-black/[0.08] to-transparent'
          }`}
        />
        <div className="flex-1 flex items-center justify-center p-2 sm:p-3 overflow-auto">
          <img
            src={imgUrl}
            alt={`Halaman ${pageNumber}`}
            className="max-h-[540px] w-auto object-contain mx-auto select-none"
          />
        </div>
        <div className="px-4 py-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 bg-white/90">
          <span className="truncate max-w-[220px]">{activeUploadedBook?.title}</span>
          <span className="font-mono font-bold">Halaman {pageNumber}</span>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-950/95 p-4 sm:p-6 overflow-y-auto flex flex-col justify-between'
          : 'space-y-5'
      }`}
    >
      {/* Top Flipbook Controls & Upload Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Buku Budaya Sekolah Interaktif (3D Flipbook)</span>
                <Sparkles className="w-4 h-4 text-amber-500" />
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Klik tepi halaman atau tombol panah untuk membalik halaman buku. Anda juga dapat mengunggah file PDF / gambar Buku Budaya Sekolah untuk di-flip.
              </p>
            </div>
          </div>

          {/* Right Controls: Upload Logo Sampul, Upload PDF/Images to Flip, Source Selector, View Mode */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Upload Logo Sampul Button */}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {schoolSettings.logoAlAzharUrl
                  ? 'Ganti Gambar Logo Sampul'
                  : 'Upload Gambar Logo Sampul'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await readImageCompressed(f, 600);
                  if (url) {
                    updateSchoolSettings({
                      ...schoolSettings,
                      logoAlAzharUrl: url,
                    });
                    setUploadStatusMsg('Gambar Logo Sampul Buku Budaya berhasil diunggah!');
                    setTimeout(() => setUploadStatusMsg(null), 3500);
                  }
                }}
                className="hidden"
              />
            </label>

            {/* Upload PDF / Images Button */}
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer shadow-2xs">
              <FileUp className="w-4 h-4" />
              <span>Upload Buku Budaya (PDF / Gambar)</span>
              <input
                type="file"
                accept="application/pdf,image/*"
                multiple
                onChange={handleUploadBookFiles}
                className="hidden"
              />
            </label>

            {/* Toggle TOC */}
            {!activeUploadedBook && (
              <button
                type="button"
                onClick={() => setShowTocDrawer(!showTocDrawer)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition-colors ${
                  showTocDrawer
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Daftar Isi Bab</span>
              </button>
            )}

            {/* Toggle 1-Page / 2-Page Spread */}
            <button
              type="button"
              onClick={() => {
                setSinglePageMode(!singlePageMode);
                setCurrentSpreadIndex(0);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>{singlePageMode ? 'Mode 1 Halaman' : 'Mode Buku 2 Halaman'}</span>
            </button>

            {/* Zoom Controls */}
            <div className="inline-flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.max(0.8, Number((z - 0.1).toFixed(2))))}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                title="Perkecil"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300">
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(1.35, Number((z + 0.1).toFixed(2))))}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                title="Perbesar"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Tutup Layar Penuh</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Layar Penuh</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Second Row: Book Source Switcher & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Pilih Dokumen Buku:
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveBookSource('builtin');
                setCurrentSpreadIndex(0);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                activeBookSource === 'builtin'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              📘 Buku Budaya Sekolah SMPI Al Azhar 21 (Edisi Lengkap)
            </button>

            {uploadedFlipbooks.map((doc) => (
              <div key={doc.id} className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveBookSource(doc.id);
                    setCurrentSpreadIndex(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    activeBookSource === doc.id
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  📄 {doc.title} ({doc.pageImages.length} Hlm)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteUploadedFlipbook(doc.id);
                    if (activeBookSource === doc.id) {
                      setActiveBookSource('builtin');
                      setCurrentSpreadIndex(0);
                    }
                  }}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                  title="Hapus file buku ini"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {!activeUploadedBook && (
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentSpreadIndex(0);
                }}
                placeholder="Cari pasal A1, B1, seragam, doa..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Conversion / Upload Progress Banner */}
        {isConvertingPdf && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <Upload className="w-4 h-4 animate-bounce text-amber-600" />
            <span>{conversionProgress}</span>
          </div>
        )}

        {uploadStatusMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            ✓ {uploadStatusMsg}
          </div>
        )}

        {/* Quick Chapter Jump Drawer */}
        {showTocDrawer && !activeUploadedBook && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {BUILTIN_BUKU_BUDAYA_PAGES.map((p, idx) => (
              <button
                key={p.pageNumber}
                type="button"
                onClick={() => {
                  const alignedIdx = singlePageMode ? idx : Math.floor(idx / 2) * 2;
                  setCurrentSpreadIndex(alignedIdx);
                  setShowTocDrawer(false);
                }}
                className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                  currentSpreadIndex === idx
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 font-bold text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="font-mono text-[10px] text-slate-400">{p.badge}</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {p.chapter}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* =====================================================================
          INTERACTIVE 3D FLIPBOOK STAGE
          ===================================================================== */}
      <div className="relative flex flex-col items-center justify-center py-4 px-2 sm:px-6 rounded-3xl bg-gradient-to-b from-slate-200/80 via-slate-100 to-slate-200/80 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 border border-slate-300/80 dark:border-slate-800 shadow-inner overflow-hidden">
        {/* Book Outer Wrapper with Zoom & 3D Flip Animation */}
        <div
          style={{
            transform: `scale(${zoomScale})`,
            transformOrigin: 'top center',
            perspective: '1800px',
          }}
          className="w-full max-w-[1040px] transition-transform duration-200 my-2"
        >
          <div
            className={`relative mx-auto rounded-2xl shadow-2xl border-[6px] border-amber-950/90 bg-amber-950 transition-all duration-300 ${
              flipDirection === 'next'
                ? '-rotate-y-3 scale-[0.985] opacity-90'
                : flipDirection === 'prev'
                ? 'rotate-y-3 scale-[0.985] opacity-90'
                : 'rotate-y-0 scale-100 opacity-100'
            }`}
          >
            {/* Book Pages Grid: 1 Page or 2-Page Spread */}
            <div
              className={`grid ${
                singlePageMode ? 'grid-cols-1 max-w-[540px] mx-auto' : 'grid-cols-1 lg:grid-cols-2'
              } min-h-[560px] bg-[#FFFEFA] rounded-xl overflow-hidden relative`}
            >
              {/* Center Book Binding Crease (Visible on 2-page desktop spread) */}
              {!singlePageMode && (
                <div className="hidden lg:block pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-1.5 bg-amber-950/30 z-20 shadow-md" />
              )}

              {/* LEFT PAGE */}
              <div
                onClick={handlePrev}
                title="Klik halaman kiri untuk kembali ke halaman sebelumnya"
                className="relative min-h-[540px] border-b lg:border-b-0 lg:border-r border-amber-900/20 cursor-pointer group"
              >
                {activeUploadedBook
                  ? renderUploadedImagePage(
                      activeUploadedBook.pageImages[currentSpreadIndex],
                      currentSpreadIndex + 1,
                      'left'
                    )
                  : renderBuiltinPage(filteredBuiltinPages[currentSpreadIndex], 'left')}

                {/* Bottom-Left Page Curl Indicator */}
                {currentSpreadIndex > 0 && (
                  <div className="pointer-events-none absolute bottom-0 left-0 w-10 h-10 bg-gradient-to-tr from-amber-200/80 via-amber-100/40 to-transparent rounded-tr-2xl opacity-70 group-hover:w-14 group-hover:h-14 transition-all" />
                )}
              </div>

              {/* RIGHT PAGE (Only in 2-Page Spread Mode) */}
              {!singlePageMode && (
                <div
                  onClick={handleNext}
                  title="Klik halaman kanan untuk membalik ke halaman berikutnya"
                  className="relative min-h-[540px] cursor-pointer group"
                >
                  {activeUploadedBook
                    ? renderUploadedImagePage(
                        activeUploadedBook.pageImages[currentSpreadIndex + 1],
                        currentSpreadIndex + 2,
                        'right'
                      )
                    : renderBuiltinPage(filteredBuiltinPages[currentSpreadIndex + 1], 'right')}

                  {/* Bottom-Right Page Curl Indicator */}
                  {currentSpreadIndex + stepSize <= maxIndex && (
                    <div className="pointer-events-none absolute bottom-0 right-0 w-10 h-10 bg-gradient-to-tl from-amber-200/80 via-amber-100/40 to-transparent rounded-tl-2xl opacity-70 group-hover:w-14 group-hover:h-14 transition-all" />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Flipbook Navigation Bar */}
        <div className="mt-4 w-full max-w-[820px] rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 px-4 py-3 shadow-md flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => triggerFlip(0, 'prev')}
              disabled={currentSpreadIndex === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100 cursor-pointer"
              title="Ke Sampul Depan"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sampul</span>
            </button>

            <button
              type="button"
              onClick={handlePrev}
              disabled={currentSpreadIndex === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40 hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Halaman Sebelumnya</span>
            </button>
          </div>

          {/* Page Slider & Counter */}
          <div className="flex items-center gap-3 flex-1 max-w-xs mx-auto">
            <input
              type="range"
              min={0}
              max={maxIndex}
              step={stepSize}
              value={currentSpreadIndex}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                triggerFlip(val, val > currentSpreadIndex ? 'next' : 'prev');
              }}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
              {singlePageMode
                ? `${currentSpreadIndex + 1} / ${totalItems}`
                : `${currentSpreadIndex + 1}–${Math.min(
                    currentSpreadIndex + 2,
                    totalItems
                  )} / ${totalItems}`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleNext}
            disabled={currentSpreadIndex + stepSize > maxIndex}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-40 hover:bg-emerald-800 cursor-pointer"
          >
            <span>Balik Halaman</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
