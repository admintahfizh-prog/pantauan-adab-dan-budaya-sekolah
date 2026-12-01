import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Printer, RefreshCw, Users, X } from 'lucide-react';
import { AppProvider, useApp } from '../context/AppContext';
import {
  extractCleanReportHtml,
  F4_PRINT_CHANNEL_NAME,
  F4PrintPayload,
  getStoredF4PrintPayload,
} from '../utils/printAndPdf';
import { BudayaSekolahView } from './BudayaSekolahView';
import { ReportCardView } from './ReportCardView';

const F4PrintStandaloneInner: React.FC = () => {
  const { students, selectedStudentId, setSelectedStudentId, updateSchoolSettings, schoolSettings } =
    useApp();

  const [payload, setPayload] = useState<F4PrintPayload | null>(() =>
    getStoredF4PrintPayload()
  );
  const [isHydratingStudent, setIsHydratingStudent] = useState<boolean>(false);
  const hasAutoPrintedRef = useRef(false);

  const searchParams =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const initialReportType =
    payload?.reportType ||
    (searchParams.get('reportType') === 'budaya' ? 'budaya' : 'adab');
  const [reportType] = useState<'adab' | 'budaya'>(initialReportType);

  const initialStudentId =
    payload?.studentId || searchParams.get('studentId') || selectedStudentId || students[0]?.id;
  const [activeStudentId, setActiveStudentId] = useState<string>(initialStudentId);

  useEffect(() => {
    if (payload?.semester && payload.semester !== schoolSettings.semester) {
      updateSchoolSettings({
        ...schoolSettings,
        semester: payload.semester,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeStudentId && activeStudentId !== selectedStudentId) {
      setSelectedStudentId(activeStudentId);
    }
  }, [activeStudentId, selectedStudentId, setSelectedStudentId]);

  // Listen for BroadcastChannel payload if initial payload wasn't found in URL hash / storage
  useEffect(() => {
    document.body.classList.add('standalone-f4-print-page', 'printing-single-report');

    if (!payload && 'BroadcastChannel' in window) {
      try {
        const channel = new BroadcastChannel(F4_PRINT_CHANNEL_NAME);
        channel.onmessage = (event) => {
          if (event.data?.type === 'F4_PRINT_PAYLOAD_RESPONSE' && event.data.payload) {
            const received = event.data.payload as F4PrintPayload;
            setPayload(received);
            if (received.studentId) {
              setActiveStudentId(received.studentId);
            }
          }
        };
        channel.postMessage({ type: 'REQUEST_F4_PRINT_PAYLOAD' });
        return () => {
          channel.close();
        };
      } catch {
        // ignore
      }
    }
  }, [payload]);

  // Extract report HTML whenever student changes via Prev/Next or when initial payload is missing
  const extractCurrentStudentReport = useCallback(
    (targetStudentId: string) => {
      const targetElementId =
        reportType === 'budaya'
          ? 'alazhar-budaya-report-sheet'
          : 'alazhar-report-sheet';
      const html = extractCleanReportHtml(targetElementId);
      if (html) {
        const stu = students.find((s) => s.id === targetStudentId) || students[0];
        setPayload({
          title:
            reportType === 'budaya'
              ? `Raport Budaya Sekolah - ${stu?.name || ''} (${stu?.kelas || ''})`
              : `Raport Adab - ${stu?.name || ''} (${stu?.kelas || ''})`,
          html,
          reportType,
          studentId: targetStudentId,
          semester: schoolSettings.semester,
          createdAt: Date.now(),
        });
        setIsHydratingStudent(false);
      }
    },
    [reportType, students, schoolSettings.semester]
  );

  useEffect(() => {
    if (payload && payload.studentId === activeStudentId && !isHydratingStudent) {
      return;
    }
    const timer1 = setTimeout(() => extractCurrentStudentReport(activeStudentId), 120);
    const timer2 = setTimeout(() => extractCurrentStudentReport(activeStudentId), 280);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [activeStudentId, payload, isHydratingStudent, extractCurrentStudentReport]);

  // Sync #f4-print-isolation-root with current payload HTML
  useEffect(() => {
    if (!payload) return;

    document.title = payload.title || 'Cetak Raport F4';

    let printRoot = document.getElementById('f4-print-isolation-root');
    if (!printRoot) {
      printRoot = document.createElement('div');
      printRoot.id = 'f4-print-isolation-root';
      document.body.appendChild(printRoot);
    }

    printRoot.innerHTML = payload.html;
    printRoot.querySelectorAll('.no-print').forEach((n) => n.remove());

    if (hasAutoPrintedRef.current) return;
    hasAutoPrintedRef.current = true;

    const triggerNativePrint = () => {
      setTimeout(() => {
        try {
          window.focus();
          window.print();
        } catch (err) {
          console.error('Auto print error:', err);
        }
      }, 220);
    };

    const images = Array.from(printRoot.querySelectorAll('img'));
    const pendingImages = images.filter((img) => !img.complete);

    if (pendingImages.length === 0) {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(triggerNativePrint).catch(triggerNativePrint);
      } else {
        triggerNativePrint();
      }
    } else {
      let remaining = pendingImages.length;
      let fired = false;
      const checkDone = () => {
        remaining -= 1;
        if (remaining <= 0 && !fired) {
          fired = true;
          triggerNativePrint();
        }
      };
      pendingImages.forEach((img) => {
        img.addEventListener('load', checkDone, { once: true });
        img.addEventListener('error', checkDone, { once: true });
      });
      setTimeout(() => {
        if (!fired) {
          fired = true;
          triggerNativePrint();
        }
      }, 800);
    }
  }, [payload]);

  const currentIdx = Math.max(
    0,
    students.findIndex((s) => s.id === activeStudentId)
  );
  const prevStudent =
    students.length > 1
      ? students[(currentIdx - 1 + students.length) % students.length]
      : null;
  const nextStudent =
    students.length > 1 ? students[(currentIdx + 1) % students.length] : null;

  const handleSwitchStudent = useCallback(
    (newStudentId: string) => {
      if (!newStudentId || newStudentId === activeStudentId) return;
      setIsHydratingStudent(true);
      setActiveStudentId(newStudentId);
      setSelectedStudentId(newStudentId);
    },
    [activeStudentId, setSelectedStudentId]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft' && prevStudent) {
        e.preventDefault();
        handleSwitchStudent(prevStudent.id);
      } else if (e.key === 'ArrowRight' && nextStudent) {
        e.preventDefault();
        handleSwitchStudent(nextStudent.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prevStudent, nextStudent, handleSwitchStudent]);

  const handleManualPrint = () => {
    window.focus();
    window.print();
  };

  return (
    <div className="no-print min-h-screen bg-slate-200 pb-12">
      {/* Hidden Renderer to allow instant Prev/Next student report generation */}
      <div className="sr-only pointer-events-none opacity-0 h-0 overflow-hidden">
        {reportType === 'budaya' ? (
          <BudayaSekolahView activeSubTab="RAPORT_BUDAYA" onSelectSubTab={() => {}} />
        ) : (
          <ReportCardView />
        )}
      </div>

      {/* Top Print & Student Prev/Next Control Bar */}
      <div className="sticky top-0 z-50 w-full bg-emerald-900 text-white shadow-lg border-b border-emerald-700 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-xs font-extrabold tracking-wide uppercase text-emerald-200">
                Pratinjau & Cetak Langsung Raport Ukuran F4 (215 × 330 mm)
              </span>
              <span className="text-sm font-bold truncate">
                {payload?.title || 'Menyiapkan Halaman Raport...'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleManualPrint}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-extrabold text-emerald-900 shadow-sm hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Buka Dialog Print (F4)</span>
              </button>
              <button
                type="button"
                onClick={() => window.close()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-800/80 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Tutup</span>
              </button>
            </div>
          </div>

          {/* Quick Prev / Select / Next Student Bar */}
          {students.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-800/80">
              <button
                type="button"
                onClick={() => prevStudent && handleSwitchStudent(prevStudent.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>
                  Sebelumnya{prevStudent ? `: ${prevStudent.name} (${prevStudent.kelas})` : ''}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-950/70 px-2.5 py-1 text-xs font-extrabold text-emerald-200">
                  <Users className="w-3.5 h-3.5" />
                  {currentIdx + 1} / {students.length}
                </span>
                <select
                  value={activeStudentId}
                  onChange={(e) => handleSwitchStudent(e.target.value)}
                  aria-label="Pilih Murid"
                  className="rounded-lg border border-emerald-600 bg-emerald-950/90 px-3 py-1.5 text-xs font-bold text-white focus:outline-none cursor-pointer"
                >
                  {students.map((stu, idx) => (
                    <option key={stu.id} value={stu.id}>
                      {idx + 1}. {stu.name} — Kelas {stu.kelas}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => nextStudent && handleSwitchStudent(nextStudent.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                <span>
                  Berikutnya{nextStudent ? `: ${nextStudent.name} (${nextStudent.kelas})` : ''}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* On-Screen F4 Sheet Display */}
      <div className="mt-6 flex justify-center px-4">
        {payload ? (
          <div
            className={`w-[215mm] h-[330mm] min-h-[330mm] max-h-[330mm] bg-white text-black shadow-2xl overflow-hidden box-border transition-opacity duration-150 ${
              isHydratingStudent ? 'opacity-60' : 'opacity-100'
            }`}
            dangerouslySetInnerHTML={{ __html: payload.html }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white p-12 shadow-lg text-slate-600">
            <RefreshCw className="h-8 w-8 animate-spin text-emerald-600" />
            <p className="text-sm font-bold">Menyiapkan Lembar Raport Ukuran F4...</p>
          </div>
        )}
      </div>
    </div>
  );
};

export const F4PrintStandaloneView: React.FC = () => {
  return (
    <AppProvider>
      <F4PrintStandaloneInner />
    </AppProvider>
  );
};
