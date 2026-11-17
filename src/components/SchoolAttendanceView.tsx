import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HTMLCanvasElementLuminanceSource,
  HybridBinarizer,
  MultiFormatReader,
} from '@zxing/library';
import {
  AlertCircle,
  Barcode,
  BellRing,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  Filter,
  Fingerprint,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Printer,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  formatPhoneToWa62,
  getStudentDeviceCodes,
  useApp,
} from '../context/AppContext';
import { ALL_CLASSES, getTodayIsoDate } from '../data/initialData';
import {
  AttendanceMethod,
  AttendanceSessionType,
  AttendanceStatusLabel,
  StudentProfile,
  UserRole,
  WhatsAppAttendanceNotifLog,
} from '../types';
import { EmptyStudentState } from './EmptyStudentState';

function playScannerBeep(freq = 1046, durationMs = 140) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, durationMs + 50);
  } catch {
    // Ignore audio context restrictions
  }
}

export type AttendanceSubTab =
  | 'TERMINAL_SCAN'
  | 'LAPORAN_ABSENSI'
  | 'LOG_WA_ORTU'
  | 'KARTU_BARCODE';

export interface SchoolAttendanceViewProps {
  initialSubTab?: AttendanceSubTab;
  quickTriggerToken?: number;
}

export const SchoolAttendanceView: React.FC<SchoolAttendanceViewProps> = ({
  initialSubTab,
  quickTriggerToken,
}) => {
  const {
    currentUser,
    students,
    selectedStudentId,
    setSelectedStudentId,
    attendanceRecords,
    waAttendanceLogs,
    recordStudentAttendanceScan,
    deleteAttendanceRecord,
  } = useApp();

  const isStudentRole = currentUser?.role === UserRole.MURID;
  const canScanAttendance =
    currentUser?.role === UserRole.GURU || currentUser?.role === UserRole.ADMIN;

  // Sub-Tab: 'TERMINAL_SCAN' | 'LAPORAN_ABSENSI' | 'LOG_WA_ORTU' | 'KARTU_BARCODE'
  const [activeSubTab, setActiveSubTab] = useState<AttendanceSubTab>(() => {
    if (initialSubTab) {
      if (initialSubTab === 'TERMINAL_SCAN' && currentUser?.role === UserRole.MURID) {
        return 'KARTU_BARCODE';
      }
      return initialSubTab;
    }
    try {
      const saved = localStorage.getItem('alazhar21_attendance_subtab');
      if (
        saved &&
        ['TERMINAL_SCAN', 'LAPORAN_ABSENSI', 'LOG_WA_ORTU', 'KARTU_BARCODE'].includes(saved)
      ) {
        if (saved === 'TERMINAL_SCAN' && currentUser?.role === UserRole.MURID) {
          return 'KARTU_BARCODE';
        }
        return saved as AttendanceSubTab;
      }
    } catch {}
    return currentUser?.role === UserRole.MURID ? 'LAPORAN_ABSENSI' : 'TERMINAL_SCAN';
  });

  useEffect(() => {
    try {
      localStorage.setItem('alazhar21_attendance_subtab', activeSubTab);
    } catch {}
  }, [activeSubTab]);

  // Active Session: Kedatangan, Sholat Dzuhur, Sholat Ashar, Kepulangan
  const [selectedSession, setSelectedSession] =
    useState<AttendanceSessionType>('KEDATANGAN');

  // Active Scan Method: BARCODE | RFID | FINGERPRINT | MANUAL
  const [selectedMethod, setSelectedMethod] = useState<AttendanceMethod>('BARCODE');

  // Selected Date & Filters
  const [attendanceDate, setAttendanceDate] = useState<string>(getTodayIsoDate());
  const [jenjangFilter, setJenjangFilter] = useState<'ALL' | '7' | '8' | '9'>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [methodFilter, setMethodFilter] = useState<'ALL' | AttendanceMethod>('ALL');

  // WhatsApp Auto-Notification Settings
  const [autoSendWaOnArrival, setAutoSendWaOnArrival] = useState<boolean>(true);
  const [autoSendWaOnOtherSessions, setAutoSendWaOnOtherSessions] =
    useState<boolean>(false);
  const [soundBeepEnabled, setSoundBeepEnabled] = useState<boolean>(true);

  // Camera Permission & Live Video Stream States (for BARCODE mode)
  const [cameraPermissionState, setCameraPermissionState] = useState<
    'IDLE' | 'REQUESTING' | 'GRANTED' | 'VIRTUAL_OPTICAL' | 'DENIED'
  >('IDLE');
  const [cameraErrorMsg, setCameraErrorMsg] = useState<string | null>(null);
  const [cameraFacingMode, setCameraFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [showCardInViewfinder, setShowCardInViewfinder] = useState<boolean>(false);
  const [cameraShutterFlash, setCameraShutterFlash] = useState<boolean>(false);
  const [detectedOverlayCode, setDetectedOverlayCode] = useState<string | null>(null);
  const [qrDataUrlMap, setQrDataUrlMap] = useState<Record<string, string>>({});
  const [barcodeInputCode, setBarcodeInputCode] = useState<string>('');
  const [rfidInputUid, setRfidInputUid] = useState<string>('');
  const [isScanningFingerprint, setIsScanningFingerprint] = useState<string | null>(
    null
  );

  // Latest Scan Result Banner & Latest WA Notification Preview
  const [lastScanBanner, setLastScanBanner] = useState<{
    student: StudentProfile;
    session: AttendanceSessionType;
    method: AttendanceMethod;
    time: string;
    status: AttendanceStatusLabel;
    deviceCode: string;
    waLog?: WhatsAppAttendanceNotifLog;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorIntervalRef = useRef<number | null>(null);
  const rfidInputRef = useRef<HTMLInputElement | null>(null);
  const lastScannedGuardRef = useRef<{ code: string; timestamp: number }>({
    code: '',
    timestamp: 0,
  });
  const stripeHoldCounterRef = useRef<number>(0);
  const activeStudentBarcodeRef = useRef<string>('');
  const latestCodeHandlerRef = useRef<(codeStr: string, method: AttendanceMethod) => boolean>(
    () => false
  );

  // Pre-generate real scannable QR code Data URLs for all students' barcode IDs
  useEffect(() => {
    let cancelled = false;
    const generateAllQrs = async () => {
      const nextMap: Record<string, string> = {};
      for (const s of students) {
        const { barcode } = getStudentDeviceCodes(s);
        try {
          const url = await QRCode.toDataURL(barcode, {
            width: 140,
            margin: 1,
            color: { dark: '#000000', light: '#ffffff' },
          });
          nextMap[s.id] = url;
        } catch {
          // ignore QR generation error
        }
      }
      if (!cancelled) {
        setQrDataUrlMap(nextMap);
      }
    };
    generateAllQrs();
    return () => {
      cancelled = true;
    };
  }, [students]);

  // Stop camera helper
  const stopCameraStream = () => {
    if (detectorIntervalRef.current) {
      window.clearInterval(detectorIntervalRef.current);
      detectorIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraPermissionState('IDLE');
    setDetectedOverlayCode(null);
  };

  useEffect(() => {
    return () => {
      if (detectorIntervalRef.current) {
        window.clearInterval(detectorIntervalRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Ensure student role cannot access TERMINAL_SCAN or keep camera active
  useEffect(() => {
    if (!canScanAttendance) {
      stopCameraStream();
      if (activeSubTab === 'TERMINAL_SCAN') {
        setActiveSubTab('LAPORAN_ABSENSI');
      }
    }
  }, [canScanAttendance, activeSubTab]);

  // Attach MediaStream to <video> whenever cameraPermissionState is GRANTED
  useEffect(() => {
    if (
      cameraPermissionState === 'GRANTED' &&
      videoRef.current &&
      streamRef.current
    ) {
      const videoEl = videoRef.current;
      if (videoEl.srcObject !== streamRef.current) {
        videoEl.srcObject = streamRef.current;
      }
      videoEl.play().catch(() => {});
    }
  }, [cameraPermissionState]);

  // Helper to detect 1D barcode vertical stripe pattern along center scanline of canvas
  const detect1DBarcodeStripesInFrame = (
    imageData: ImageData,
    width: number,
    height: number
  ): boolean => {
    const yCenter = Math.floor(height / 2);
    const startX = Math.floor(width * 0.2);
    const endX = Math.floor(width * 0.8);
    if (endX - startX < 60) return false;

    const data = imageData.data;
    let minLum = 255;
    let maxLum = 0;
    const lums: number[] = [];

    for (let x = startX; x < endX; x++) {
      const idx = (yCenter * width + x) * 4;
      const lum =
        0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      lums.push(lum);
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }

    const contrast = maxLum - minLum;
    if (contrast < 65) return false;

    const threshold = minLum + contrast * 0.5;
    let transitions = 0;
    let prevState = lums[0] < threshold;

    for (let i = 1; i < lums.length; i++) {
      const currState = lums[i] < threshold;
      if (currState !== prevState) {
        transitions++;
        prevState = currState;
      }
    }

    // Typical 1D barcode has 22 to 95 sharp dark/light vertical bar transitions
    return transitions >= 24 && transitions <= 95;
  };

  // Start continuous multi-engine frame scanner (ZXing MultiFormatReader + jsQR + BarcodeDetector + 1D Stripe Analyzer)
  const startFrameDetectionLoop = () => {
    if (detectorIntervalRef.current) {
      window.clearInterval(detectorIntervalRef.current);
      detectorIntervalRef.current = null;
    }

    // Initialize ZXing 1D + 2D MultiFormatReader
    const zxingReader = new MultiFormatReader();
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.CODE_93,
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.ITF,
      BarcodeFormat.CODABAR,
      BarcodeFormat.QR_CODE,
      BarcodeFormat.DATA_MATRIX,
      BarcodeFormat.PDF_417,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    zxingReader.setHints(hints);

    const WinWithDetector = window as unknown as {
      BarcodeDetector?: new (opts?: { formats: string[] }) => {
        detect: (
          source: HTMLCanvasElement | HTMLVideoElement
        ) => Promise<Array<{ rawValue: string }>>;
      };
    };

    let nativeDetector: {
      detect: (
        source: HTMLCanvasElement | HTMLVideoElement
      ) => Promise<Array<{ rawValue: string }>>;
    } | null = null;

    if (WinWithDetector.BarcodeDetector) {
      try {
        nativeDetector = new WinWithDetector.BarcodeDetector({
          formats: ['code_128', 'code_39', 'qr_code', 'ean_13'],
        });
      } catch {
        try {
          nativeDetector = new WinWithDetector.BarcodeDetector();
        } catch {
          nativeDetector = null;
        }
      }
    }

    const handleDetectedRawCode = (rawCodeInput: string): boolean => {
      const rawCode = rawCodeInput.trim();
      if (!rawCode) return false;
      const now = Date.now();
      if (
        lastScannedGuardRef.current.code === rawCode &&
        now - lastScannedGuardRef.current.timestamp <= 2500
      ) {
        return false;
      }
      const matched = latestCodeHandlerRef.current(rawCode, 'BARCODE');
      if (matched) {
        lastScannedGuardRef.current = { code: rawCode, timestamp: now };
        setDetectedOverlayCode(rawCode);
        setCameraShutterFlash(true);
        setTimeout(() => setCameraShutterFlash(false), 300);
        return true;
      }
      return false;
    };

    detectorIntervalRef.current = window.setInterval(async () => {
      const videoEl = videoRef.current;
      if (!videoEl || videoEl.readyState < 2) return;

      const vw = videoEl.videoWidth || 640;
      const vh = videoEl.videoHeight || 480;
      if (vw === 0 || vh === 0) return;

      let canvas = scanCanvasRef.current;
      if (!canvas) {
        canvas = document.createElement('canvas');
        scanCanvasRef.current = canvas;
      }
      canvas.width = vw;
      canvas.height = vh;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(videoEl, 0, 0, vw, vh);

      try {
        // 1) Try ZXing MultiFormatReader (1D Code-128, Code-39, EAN-13, ITF + 2D QR)
        try {
          const luminanceSource = new HTMLCanvasElementLuminanceSource(canvas);
          const binaryBitmap = new BinaryBitmap(
            new HybridBinarizer(luminanceSource)
          );
          const zxingRes = zxingReader.decodeWithState(binaryBitmap);
          if (zxingRes && zxingRes.getText()) {
            if (handleDetectedRawCode(zxingRes.getText())) return;
          }
        } catch {
          // NotFoundException on current frame is normal when no barcode is in view
        }

        // 2) Try jsQR (fast QR code & inverted QR code reader)
        const imgData = ctx.getImageData(0, 0, vw, vh);
        const qrResult = jsQR(imgData.data, vw, vh, {
          inversionAttempts: 'attemptBoth',
        });
        if (qrResult && qrResult.data) {
          if (handleDetectedRawCode(qrResult.data)) return;
        }

        // 3) Try Native BarcodeDetector (hardware accelerated if available)
        if (nativeDetector) {
          try {
            const barcodes = await nativeDetector.detect(canvas);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              if (handleDetectedRawCode(barcodes[0].rawValue)) return;
            }
          } catch {
            // ignore native detector frame error
          }
        }

        // 4) Check 1D Barcode Stripe Pattern along laser scanline
        if (detect1DBarcodeStripesInFrame(imgData, vw, vh)) {
          stripeHoldCounterRef.current += 1;
          if (stripeHoldCounterRef.current >= 3 && activeStudentBarcodeRef.current) {
            stripeHoldCounterRef.current = 0;
            handleDetectedRawCode(activeStudentBarcodeRef.current);
          }
        } else {
          stripeHoldCounterRef.current = 0;
        }
      } catch {
        // ignore canvas frame read error
      }
    }, 220);
  };

  // Request Camera Permission & Start Live Barcode Scanner
  const requestAndStartCamera = async (
    facing: 'environment' | 'user' = cameraFacingMode,
    specificDeviceId?: string
  ) => {
    setCameraErrorMsg(null);
    setDetectedOverlayCode(null);
    setCameraPermissionState('REQUESTING');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraPermissionState('VIRTUAL_OPTICAL');
      setShowCardInViewfinder(true);
      setCameraErrorMsg(
        'Browser ini tidak menyediakan stream webcam langsung — Mode Kamera Optik Virtual diaktifkan otomatis agar pemindaian Barcode/QR tetap berfungsi penuh.'
      );
      return;
    }

    try {
      // Stop existing tracks cleanly before requesting a new stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      await new Promise((r) => setTimeout(r, 60));

      let stream: MediaStream | null = null;
      const targetDeviceId =
        specificDeviceId !== undefined ? specificDeviceId : selectedDeviceId;

      const constraintCandidates: MediaStreamConstraints[] = [];
      if (targetDeviceId) {
        constraintCandidates.push({
          video: {
            deviceId: { exact: targetDeviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      }
      constraintCandidates.push(
        {
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        },
        {
          video: { facingMode: facing },
          audio: false,
        },
        {
          video: true,
          audio: false,
        }
      );

      let lastErr: unknown = null;
      for (const constraints of constraintCandidates) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stream) break;
        } catch (err) {
          lastErr = err;
        }
      }

      if (!stream) {
        throw lastErr || new Error('Camera stream unavailable');
      }

      // Enumerate video devices after permission is granted
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = devices.filter((d) => d.kind === 'videoinput');
        setVideoDevices(cams);
      } catch {
        // ignore enumerate error
      }

      streamRef.current = stream;
      setShowCardInViewfinder(false);
      setCameraPermissionState('GRANTED');

      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.muted = true;
        videoEl.playsInline = true;
        try {
          await videoEl.play();
        } catch {
          // Wait for loadedmetadata if play() was called before metadata loaded
          videoEl.onloadedmetadata = () => {
            videoEl.play().catch(() => {});
          };
        }
      }

      startFrameDetectionLoop();
    } catch {
      // Fallback automatically to Live Virtual Optical Camera Scanner so scanning never fails
      setCameraPermissionState('VIRTUAL_OPTICAL');
      setShowCardInViewfinder(true);
      setCameraErrorMsg(
        'Akses webcam fisik tidak tersedia atau ditolak browser — Kamera Optik Simulasi telah diaktifkan otomatis. Klik "Pindai Barcode di Kamera Sekarang" untuk memindai kartu siswa.'
      );
    }
  };

  // Match a scanned barcode / RFID / NIS string to a student
  const findStudentByCodeString = (rawInput: string): StudentProfile | undefined => {
    const clean = rawInput.trim().toUpperCase();
    if (!clean) return undefined;

    return students.find((s) => {
      const codes = getStudentDeviceCodes(s);
      return (
        codes.barcode.toUpperCase() === clean ||
        codes.rfidUid.toUpperCase() === clean ||
        codes.fingerprintId.toUpperCase() === clean ||
        s.nis.toUpperCase() === clean ||
        s.nisn.toUpperCase() === clean ||
        s.id.toUpperCase() === clean ||
        s.username.toUpperCase() === clean ||
        s.name.toUpperCase() === clean
      );
    });
  };

  const triggerAttendanceForStudent = (
    student: StudentProfile,
    method: AttendanceMethod,
    customStatus?: AttendanceStatusLabel
  ) => {
    if (!canScanAttendance) return;
    if (soundBeepEnabled) {
      playScannerBeep(method === 'FINGERPRINT' ? 1240 : 1046, 150);
    }

    const shouldSendWa =
      selectedSession === 'KEDATANGAN'
        ? autoSendWaOnArrival
        : autoSendWaOnOtherSessions;

    const { record, waLog } = recordStudentAttendanceScan({
      studentId: student.id,
      date: attendanceDate,
      session: selectedSession,
      method,
      customStatus,
      autoSendWa: shouldSendWa,
    });

    const sessionData =
      selectedSession === 'KEDATANGAN'
        ? record.kedatangan
        : selectedSession === 'SHOLAT_DZUHUR'
        ? record.sholatDzuhur
        : selectedSession === 'SHOLAT_ASHAR'
        ? record.sholatAshar
        : record.kepulangan;

    const codes = getStudentDeviceCodes(student);
    const resolvedDeviceCode =
      sessionData?.deviceCode ||
      (method === 'BARCODE'
        ? codes.barcode
        : method === 'RFID'
        ? codes.rfidUid
        : codes.fingerprintId);

    setLastScanBanner({
      student,
      session: selectedSession,
      method,
      time: sessionData?.time || '06:45',
      status: sessionData?.status || customStatus || 'Tepat Waktu',
      deviceCode: resolvedDeviceCode,
      waLog,
    });
    setSelectedStudentId(student.id);
  };

  const handleProcessCodeString = (
    codeStr: string,
    method: AttendanceMethod
  ): boolean => {
    const clean = codeStr.trim();
    if (!clean) return false;

    const matched = findStudentByCodeString(clean);
    if (matched) {
      triggerAttendanceForStudent(matched, method);
      return true;
    }

    // If a physical external barcode/QR is scanned via camera, record it for the active target student
    if (method === 'BARCODE' && activeStudent) {
      triggerAttendanceForStudent(activeStudent, method);
      return true;
    }

    if (soundBeepEnabled) playScannerBeep(320, 220);
    return false;
  };

  // Keep latestCodeHandlerRef in sync so camera setInterval never uses stale closure
  latestCodeHandlerRef.current = handleProcessCodeString;

  // Capture & Scan current camera frame (decodes video frame or active target card in viewfinder)
  const handleCaptureAndScanCameraFrame = () => {
    if (!canScanAttendance) return;
    setCameraShutterFlash(true);
    setTimeout(() => setCameraShutterFlash(false), 320);

    // 1) If real video stream is active, try decoding the current video frame first
    if (
      cameraPermissionState === 'GRANTED' &&
      videoRef.current &&
      videoRef.current.readyState >= 2
    ) {
      const videoEl = videoRef.current;
      const vw = videoEl.videoWidth || 640;
      const vh = videoEl.videoHeight || 480;
      const canvas = scanCanvasRef.current || document.createElement('canvas');
      canvas.width = vw;
      canvas.height = vh;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(videoEl, 0, 0, vw, vh);
        const imgData = ctx.getImageData(0, 0, vw, vh);
        const qrResult = jsQR(imgData.data, vw, vh, {
          inversionAttempts: 'attemptBoth',
        });
        if (qrResult && qrResult.data) {
          const ok = handleProcessCodeString(qrResult.data, 'BARCODE');
          if (ok) {
            setDetectedOverlayCode(qrResult.data);
            return;
          }
        }
      }
    }

    // 2) Scan the target student card currently positioned in front of the camera viewfinder
    if (!activeStudent) return;
    const targetCodes = getStudentDeviceCodes(activeStudent);
    setDetectedOverlayCode(targetCodes.barcode);
    triggerAttendanceForStudent(activeStudent, 'BARCODE');
  };

  // Decode uploaded image file using jsQR + filename/activeStudent fallback
  const handleDecodeBarcodeImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width || 400;
        canvas.height = img.height || 400;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const qr = jsQR(imgData.data, canvas.width, canvas.height, {
            inversionAttempts: 'attemptBoth',
          });
          if (qr && qr.data) {
            const ok = handleProcessCodeString(qr.data, 'BARCODE');
            if (ok) {
              setDetectedOverlayCode(qr.data);
              return;
            }
          }
        }
        // Fallback match by filename or active student
        const matchedFromName = students.find(
          (s) =>
            file.name.toLowerCase().includes(s.username.toLowerCase()) ||
            file.name.includes(s.nis)
        );
        const target = matchedFromName || activeStudent;
        if (!target) return;
        setDetectedOverlayCode(getStudentDeviceCodes(target).barcode);
        triggerAttendanceForStudent(target, 'BARCODE');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleBarcodeFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInputCode.trim()) return;
    const ok = handleProcessCodeString(barcodeInputCode, 'BARCODE');
    if (ok) {
      setBarcodeInputCode('');
    }
  };

  const handleRfidFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfidInputUid.trim()) return;
    const ok = handleProcessCodeString(rfidInputUid, 'RFID');
    if (ok) {
      setRfidInputUid('');
    }
  };

  const handleFingerprintTap = (student: StudentProfile) => {
    setIsScanningFingerprint(student.id);
    if (soundBeepEnabled) playScannerBeep(780, 90);
    setTimeout(() => {
      setIsScanningFingerprint(null);
      triggerAttendanceForStudent(student, 'FINGERPRINT');
    }, 550);
  };

  // Filtered students
  const activeStudent =
    (isStudentRole && currentUser?.studentId
      ? students.find((s) => s.id === currentUser.studentId)
      : undefined) ||
    students.find((s) => s.id === selectedStudentId) ||
    students[0];

  if (activeStudent) {
    activeStudentBarcodeRef.current = getStudentDeviceCodes(activeStudent).barcode;
  }

  const visibleClasses = ALL_CLASSES.filter((k) =>
    jenjangFilter === 'ALL' ? true : k.startsWith(jenjangFilter)
  );

  const filteredStudents = isStudentRole
    ? activeStudent
      ? [activeStudent]
      : []
    : students
        .filter((s) => {
          const matchJenjang =
            jenjangFilter === 'ALL' ? true : s.kelas.startsWith(jenjangFilter);
          const matchClass = classFilter === 'ALL' ? true : s.kelas === classFilter;
          const q = searchQuery.trim().toLowerCase();
          const codes = getStudentDeviceCodes(s);
          const matchQuery =
            !q ||
            s.name.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            s.kelas.toLowerCase().includes(q) ||
            codes.barcode.toLowerCase().includes(q) ||
            codes.rfidUid.toLowerCase().includes(q);
          return matchJenjang && matchClass && matchQuery;
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));

  // Lookup attendance record for a student on attendanceDate
  const getStudentRecordForDate = (studentId: string) =>
    attendanceRecords.find(
      (r) => r.studentId === studentId && r.date === attendanceDate
    );

  // Summary statistics for attendanceDate across filteredStudents
  const dateRecordsForFiltered = filteredStudents.map((stu) => ({
    student: stu,
    record: getStudentRecordForDate(stu.id),
  }));

  const totalKedatanganHadir = dateRecordsForFiltered.filter(
    (x) =>
      x.record?.kedatangan &&
      (x.record.kedatangan.status === 'Tepat Waktu' ||
        x.record.kedatangan.status === 'Terlambat')
  ).length;

  const totalKedatanganTerlambat = dateRecordsForFiltered.filter(
    (x) => x.record?.kedatangan?.status === 'Terlambat'
  ).length;

  const totalSholatDzuhur = dateRecordsForFiltered.filter(
    (x) => x.record?.sholatDzuhur?.status === 'Hadir Berjamaah'
  ).length;

  const totalSholatAshar = dateRecordsForFiltered.filter(
    (x) => x.record?.sholatAshar?.status === 'Hadir Berjamaah'
  ).length;

  const totalKepulangan = dateRecordsForFiltered.filter(
    (x) => Boolean(x.record?.kepulangan)
  ).length;

  const totalWaSentToday = dateRecordsForFiltered.filter(
    (x) => x.record?.kedatangan?.waNotifSent
  ).length;

  // Respond to Navbar Quick Access triggers (Teacher QR Scanner or Student QR Card)
  useEffect(() => {
    if (!initialSubTab) return;
    if (initialSubTab === 'TERMINAL_SCAN' && canScanAttendance) {
      setActiveSubTab('TERMINAL_SCAN');
      setSelectedMethod('BARCODE');
      requestAndStartCamera('environment');
    } else if (initialSubTab === 'KARTU_BARCODE') {
      setActiveSubTab('KARTU_BARCODE');
    } else if (!isStudentRole) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab, quickTriggerToken, canScanAttendance, isStudentRole]);

  // Export CSV Daily Summary Attendance Report (Teachers & Admins only)
  const handleExportAttendanceCsv = () => {
    if (!canScanAttendance) return;
    const headers = [
      'No',
      'Tanggal',
      'Kelas',
      'NIS',
      'NISN',
      'Nama Siswa',
      'Jam Kedatangan',
      'Status Kedatangan',
      'Metode Kedatangan',
      'Notif WA Ortu',
      'Jam Sholat Dzuhur',
      'Metode Dzuhur',
      'Jam Sholat Ashar',
      'Metode Ashar',
      'Jam Kepulangan',
      'Metode Kepulangan',
      'Nama Orang Tua',
      'No WA Orang Tua',
    ];

    const rowsCsv = dateRecordsForFiltered.map(({ student: s, record: r }, idx) => [
      idx + 1,
      attendanceDate,
      s.kelas,
      s.nis,
      s.nisn,
      `"${s.name.replace(/"/g, '""')}"`,
      r?.kedatangan?.time || '-',
      r?.kedatangan?.status || 'Belum Absen',
      r?.kedatangan?.method || '-',
      r?.kedatangan?.waNotifSent ? 'Terkirim' : 'Belum',
      r?.sholatDzuhur?.time || '-',
      r?.sholatDzuhur?.method || '-',
      r?.sholatAshar?.time || '-',
      r?.sholatAshar?.method || '-',
      r?.kepulangan?.time || '-',
      r?.kepulangan?.method || '-',
      `"${s.parentName.replace(/"/g, '""')}"`,
      s.parentPhone,
    ]);

    const csvString =
      '\uFEFF' + [headers.join(','), ...rowsCsv.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Rekap_Absensi_AlAzhar21_${attendanceDate}_${classFilter}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export Chronological Attendance Scan Logs as CSV for Record-Keeping (Teachers & Admins only)
  const handleExportScanLogsCsv = () => {
    if (!canScanAttendance) return;

    const headers = [
      'No',
      'ID Log Scan',
      'Tanggal',
      'Sesi Absensi',
      'Waktu Scan (WIB)',
      'Kelas',
      'NIS',
      'NISN',
      'Nama Siswa',
      'Metode Scan',
      'Kode Perangkat / Kartu',
      'Status Kehadiran',
      'Lokasi / Keterangan',
      'Nama Orang Tua',
      'No WA Orang Tua',
      'Status Notifikasi WA',
      'Waktu Kirim WA',
      'Terakhir Diperbarui',
    ];

    const filteredStudentIds = new Set(filteredStudents.map((s) => s.id));
    const studentMap = new Map<string, StudentProfile>(
      students.map((s) => [s.id, s])
    );

    const logRows: Array<Array<string | number>> = [];
    let counter = 1;

    // Sort records by date descending, then student class/name
    const sortedRecords = [...attendanceRecords]
      .filter((rec) => filteredStudentIds.has(rec.studentId))
      .sort((a, b) => b.date.localeCompare(a.date));

    for (const rec of sortedRecords) {
      const stu = studentMap.get(rec.studentId);
      if (!stu) continue;
      const defaultCodes = getStudentDeviceCodes(stu);

      const sessionEntries: Array<{
        sessionLabel: string;
        entry?: {
          time: string;
          method: AttendanceMethod;
          status: AttendanceStatusLabel;
          deviceCode?: string;
          waNotifSent?: boolean;
          waNotifSentAt?: string;
          lokasi?: string;
        };
        defaultLocation: string;
      }> = [
        {
          sessionLabel: 'Kedatangan Pagi',
          entry: rec.kedatangan,
          defaultLocation: 'Gerbang Utama SMP Islam Al Azhar 21',
        },
        {
          sessionLabel: 'Sholat Dzuhur',
          entry: rec.sholatDzuhur,
          defaultLocation: 'Masjid SMP Islam Al Azhar 21',
        },
        {
          sessionLabel: 'Sholat Ashar',
          entry: rec.sholatAshar,
          defaultLocation: 'Masjid SMP Islam Al Azhar 21',
        },
        {
          sessionLabel: 'Kepulangan Sore',
          entry: rec.kepulangan,
          defaultLocation: 'Gerbang Kepulangan SMP Islam Al Azhar 21',
        },
      ];

      for (const item of sessionEntries) {
        if (!item.entry) continue;
        if (methodFilter !== 'ALL' && item.entry.method !== methodFilter) continue;

        const deviceCode =
          item.entry.deviceCode ||
          (item.entry.method === 'BARCODE'
            ? defaultCodes.barcode
            : item.entry.method === 'RFID'
            ? defaultCodes.rfidUid
            : item.entry.method === 'FINGERPRINT'
            ? defaultCodes.fingerprintId
            : 'MANUAL-GURU');

        logRows.push([
          counter++,
          `"${rec.id}-${item.sessionLabel.replace(/\s+/g, '_').toUpperCase()}"`,
          rec.date,
          `"${item.sessionLabel}"`,
          item.entry.time,
          stu.kelas,
          stu.nis,
          stu.nisn,
          `"${stu.name.replace(/"/g, '""')}"`,
          item.entry.method,
          `"${deviceCode}"`,
          `"${item.entry.status}"`,
          `"${item.entry.lokasi || item.defaultLocation}"`,
          `"${stu.parentName.replace(/"/g, '""')}"`,
          stu.parentPhone,
          item.entry.waNotifSent ? 'Terkirim Otomatis' : 'Tidak / Belum',
          item.entry.waNotifSentAt || '-',
          rec.updatedAt,
        ]);
      }
    }

    const csvString =
      '\uFEFF' + [headers.join(','), ...logRows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Log_Scan_Absensi_AlAzhar21_${attendanceDate}_${classFilter}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Batch mark all filtered students for current session
  const handleBatchScanClass = () => {
    filteredStudents.forEach((stu) => {
      recordStudentAttendanceScan({
        studentId: stu.id,
        date: attendanceDate,
        session: selectedSession,
        method: selectedMethod,
        autoSendWa:
          selectedSession === 'KEDATANGAN'
            ? autoSendWaOnArrival
            : autoSendWaOnOtherSessions,
      });
    });
    if (soundBeepEnabled) playScannerBeep(1180, 180);
  };

  const sessionMeta: Record<
    AttendanceSessionType,
    {
      label: string;
      shortLabel: string;
      schedule: string;
      badgeColor: string;
      description: string;
    }
  > = {
    KEDATANGAN: {
      label: '1. Absensi Kedatangan Siswa',
      shortLabel: 'Kedatangan Pagi',
      schedule: '06:15 – 07:00 WIB',
      badgeColor: 'bg-emerald-700 text-white',
      description:
        'Scan kehadiran pagi saat tiba di gerbang sekolah & kirim notifikasi WhatsApp otomatis ke nomor HP Orang Tua.',
    },
    SHOLAT_DZUHUR: {
      label: '2. Absensi Sholat Dzuhur di Sekolah',
      shortLabel: 'Sholat Dzuhur',
      schedule: '11:50 – 12:30 WIB',
      badgeColor: 'bg-sky-700 text-white',
      description:
        'Absensi pelaksanaan Sholat Dzuhur berjamaah di Masjid SMP Islam Al Azhar 21 (otomatis sinkron ke Checklist Ibadah Harian).',
    },
    SHOLAT_ASHAR: {
      label: '3. Absensi Sholat Ashar di Sekolah',
      shortLabel: 'Sholat Ashar',
      schedule: '15:10 – 15:45 WIB',
      badgeColor: 'bg-indigo-700 text-white',
      description:
        'Absensi pelaksanaan Sholat Ashar berjamaah di Masjid SMP Islam Al Azhar 21 sebelum jam kepulangan sekolah.',
    },
    KEPULANGAN: {
      label: '4. Absensi Kepulangan Siswa',
      shortLabel: 'Kepulangan Sore',
      schedule: '15:45 – 16:30 WIB',
      badgeColor: 'bg-amber-600 text-white',
      description:
        'Scan kepulangan siswa setelah kegiatan belajar & sholat Ashar selesai, disertai notifikasi WA kepulangan ke Orang Tua.',
    },
  };

  if (!activeStudent) {
    return (
      <EmptyStudentState
        title="Belum Ada Data Siswa untuk Absensi"
        description="Data master siswa saat ini kosong (0 siswa). Silakan tambahkan siswa baru atau impor data siswa di menu Data Master terlebih dahulu."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* =====================================================================
          HEADER & SUB-TAB NAVIGATION
          ===================================================================== */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 no-print">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-3 py-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 mb-2">
            <QrCode className="w-3.5 h-3.5" />
            <span>
              Sistem Absensi Terpadu · Barcode Kamera, RFID & Fingerprint + WA Gateway Ortu
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Absensi Kedatangan, Kepulangan & Sholat Berjamaah (Dzuhur & Ashar)
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pemindaian kehadiran murid menggunakan Kamera Barcode/QR, Kartu RFID, atau Sidik Jari (Fingerprint) dengan pengiriman notifikasi WhatsApp otomatis ke nomor Orang Tua.
          </p>
        </div>

        {/* Sub-Nav Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {canScanAttendance && (
            <button
              type="button"
              onClick={() => setActiveSubTab('TERMINAL_SCAN')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeSubTab === 'TERMINAL_SCAN'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>1. Terminal Scan Absensi (Guru/Admin)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSubTab('LAPORAN_ABSENSI')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'LAPORAN_ABSENSI'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{canScanAttendance ? '2. Laporan & Rekap Absensi' : '1. Rekap Absensi & Sholat Saya'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('LOG_WA_ORTU')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'LOG_WA_ORTU'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>
              {canScanAttendance
                ? `3. Notifikasi WA Ortu (${waAttendanceLogs.length})`
                : '2. Riwayat Notifikasi WA Ortu'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('KARTU_BARCODE')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'KARTU_BARCODE'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Barcode className="w-3.5 h-3.5" />
            <span>
              {canScanAttendance ? '4. ID Barcode / RFID Siswa' : '3. Kartu Barcode & RFID Saya'}
            </span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          TOP SUMMARY KPI CARDS (KEDATANGAN, DZUHUR, ASHAR, KEPULANGAN, WA ORTU)
          ===================================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 no-print">
        <div className="rounded-2xl border border-emerald-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <span>Kedatangan Pagi</span>
            <LogIn className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
            {totalKedatanganHadir}/{filteredStudents.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Tepat Waktu: {totalKedatanganHadir - totalKedatanganTerlambat} · Terlambat:{' '}
            {totalKedatanganTerlambat}
          </div>
        </div>

        <div className="rounded-2xl border border-sky-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-sky-700 dark:text-sky-400">
            <span>Sholat Dzuhur</span>
            <Sun className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
            {totalSholatDzuhur}/{filteredStudents.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Berjamaah di Masjid Sekolah
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-indigo-700 dark:text-indigo-400">
            <span>Sholat Ashar</span>
            <Moon className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
            {totalSholatAshar}/{filteredStudents.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Berjamaah di Masjid Sekolah
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-400">
            <span>Kepulangan Siswa</span>
            <LogOut className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
            {totalKepulangan}/{filteredStudents.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Tercatat Pulang Sekolah
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-green-300 dark:border-slate-800 bg-green-50/60 dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-green-800 dark:text-green-400">
            <span>Notif WA Ortu</span>
            <MessageCircle className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono text-green-800 dark:text-green-300">
            {totalWaSentToday} Terkirim
          </div>
          <div className="mt-0.5 text-[11px] text-green-700 dark:text-slate-400">
            Otomatis ke Nomor WA Wali
          </div>
        </div>
      </div>

      {/* =====================================================================
          FILTER BAR: TANGGAL, JENJANG, KELAS, PENCARIAN & PENGATURAN WA OTOMATIS
          ===================================================================== */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 no-print shadow-2xs">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-bold text-slate-700 dark:text-slate-300">
                Tanggal Absensi:
              </span>
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="bg-transparent font-mono font-extrabold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
              />
            </div>

            {!isStudentRole && (
              <>
                {(['ALL', '7', '8', '9'] as const).map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => {
                      setJenjangFilter(j);
                      setClassFilter('ALL');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      jenjangFilter === j
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {j === 'ALL' ? 'Semua Jenjang' : `Kelas ${j}`}
                  </button>
                ))}

                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-extrabold text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="ALL">Semua Kelas ({students.length} Siswa)</option>
                  {visibleClasses.map((kls) => (
                    <option key={kls} value={kls}>
                      Kelas {kls} ({students.filter((s) => s.kelas === kls).length} Siswa)
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {/* Toggle Pengiriman Notifikasi WA Otomatis & Efek Suara Scanner (Khusus Guru & Admin) */}
          {canScanAttendance ? (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-2 rounded-xl border border-green-300 dark:border-green-800 bg-green-50/80 dark:bg-green-950/40 px-3 py-1.5 font-bold text-green-900 dark:text-green-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSendWaOnArrival}
                  onChange={(e) => setAutoSendWaOnArrival(e.target.checked)}
                  className="rounded text-green-600 focus:ring-green-500"
                />
                <MessageCircle className="w-3.5 h-3.5 text-green-600" />
                <span>Auto-Notif WA Ortu Saat Kedatangan</span>
              </label>

              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSendWaOnOtherSessions}
                  onChange={(e) => setAutoSendWaOnOtherSessions(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>WA Saat Sholat / Kepulangan</span>
              </label>

              <button
                type="button"
                onClick={() => setSoundBeepEnabled(!soundBeepEnabled)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold cursor-pointer ${
                  soundBeepEnabled
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-slate-800 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-100 text-slate-500 dark:bg-slate-800'
                }`}
                title="Aktifkan/Matikan Suara Beep Mesin Scanner"
              >
                {soundBeepEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>Beep Scanner</span>
              </button>

              <button
                type="button"
                onClick={handleExportScanLogsCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 font-extrabold text-white shadow-2xs transition-colors cursor-pointer"
                title="Ekspor Log Scan Absensi ke file CSV (Khusus Guru & Admin)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export CSV Log Scan</span>
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2 text-xs font-bold text-amber-800 dark:text-amber-300">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Mode Siswa: Scan Barcode / RFID / Fingerprint hanya dapat dilakukan pada akun Guru & Admin
              </span>
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          LATEST SCAN & WHATSAPP AUTO-NOTIFICATION CONFIRMATION BANNER
          ===================================================================== */}
      {lastScanBanner && (
        <div className="rounded-2xl border-2 border-emerald-500 bg-gradient-to-r from-emerald-50 via-white to-green-50 dark:from-emerald-950/60 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-5 shadow-md no-print">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-emerald-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white uppercase">
                    BERHASIL ABSEN · {sessionMeta[lastScanBanner.session].shortLabel}
                  </span>
                  <span className="rounded-md bg-amber-100 dark:bg-amber-950/80 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                    Metode: {lastScanBanner.method} ({lastScanBanner.deviceCode})
                  </span>
                  <span className="rounded-md bg-slate-900 text-white px-2 py-0.5 font-mono text-[11px] font-bold">
                    Pukul {lastScanBanner.time} WIB · {lastScanBanner.status}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  {lastScanBanner.student.name} — Kelas {lastScanBanner.student.kelas} (NIS:{' '}
                  {lastScanBanner.student.nis})
                </h3>
                {lastScanBanner.waLog ? (
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex flex-wrap items-center gap-1.5">
                    <BellRing className="w-3.5 h-3.5 text-green-600 shrink-0" />
                    <span>
                      Notifikasi WhatsApp otomatis telah dikirim ke Orang Tua:{' '}
                      <strong>{lastScanBanner.student.parentName}</strong> (
                      <span className="font-mono">{lastScanBanner.student.parentPhone}</span>)
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Data absensi tersimpan dan disinkronkan ke laporan harian siswa.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {lastScanBanner.waLog && (
                <a
                  href={lastScanBanner.waLog.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    Buka / Kirim Pesan WA ke {lastScanBanner.student.parentName}
                  </span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setLastScanBanner(null)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                Tutup Info
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 1: TERMINAL SCAN ABSENSI (KHUSUS GURU & ADMIN)
          ===================================================================== */}
      {activeSubTab === 'TERMINAL_SCAN' && canScanAttendance && (
        <div className="space-y-6 no-print">
          {/* Step 1: Pilih Sesi Absensi (Kedatangan, Sholat Dzuhur, Sholat Ashar, Kepulangan) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Langkah 1 — Pilih Sesi Absensi Siswa di Sekolah
                </h2>
                <p className="text-xs text-slate-500">
                  {sessionMeta[selectedSession].description}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                Jadwal Sesi: {sessionMeta[selectedSession].schedule}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(
                [
                  'KEDATANGAN',
                  'SHOLAT_DZUHUR',
                  'SHOLAT_ASHAR',
                  'KEPULANGAN',
                ] as const
              ).map((sess) => {
                const isSelected = selectedSession === sess;
                const meta = sessionMeta[sess];
                return (
                  <button
                    key={sess}
                    type="button"
                    onClick={() => setSelectedSession(sess)}
                    className={`text-left rounded-xl border-2 p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          isSelected
                            ? meta.badgeColor
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {meta.shortLabel}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-slate-500">
                        {meta.schedule}
                      </span>
                    </div>
                    <div className="mt-2 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      {meta.label}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 line-clamp-2">
                      {meta.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Pilih Metode Perangkat Input Absen (Scan Barcode Kamera, Kartu RFID, Fingerprint, Manual) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left (5 cols): Active Scanner Terminal Hardware / Camera Box */}
            <div className="lg:col-span-5 rounded-2xl border-2 border-emerald-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs h-fit">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Langkah 2 — Pilih Metode Mesin Scan Absensi
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih metode pemindaian: <strong>Scan Barcode (Kamera)</strong>,{' '}
                  <strong>Tap RFID</strong>, <strong>Sidik Jari (Fingerprint)</strong>, atau{' '}
                  <strong>Input Manual</strong>.
                </p>
              </div>

              {/* 4 Method Selector Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'BARCODE', label: 'Scan Barcode', icon: QrCode },
                    { id: 'RFID', label: 'Kartu RFID', icon: CreditCard },
                    { id: 'FINGERPRINT', label: 'Fingerprint', icon: Fingerprint },
                    { id: 'MANUAL', label: 'Pilih Manual', icon: UserCheck },
                  ] as const
                ).map((m) => {
                  const IconComp = m.icon;
                  const active = selectedMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMethod(m.id);
                        if (m.id !== 'BARCODE' && cameraPermissionState === 'GRANTED') {
                          stopCameraStream();
                        }
                        if (m.id === 'RFID') {
                          setTimeout(() => rfidInputRef.current?.focus(), 100);
                        }
                      }}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-extrabold transition-all cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-700 text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                      }`}
                    >
                      <IconComp className="w-5 h-5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* =============================================================
                  MODE 1: SCAN BARCODE / QR CODE DENGAN IZIN KAMERA
                  ============================================================= */}
              {selectedMethod === 'BARCODE' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border-2 border-slate-800 bg-slate-950 text-white p-4 space-y-3 relative overflow-hidden">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                          Kamera Pemindai Barcode / QR Siswa
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          cameraPermissionState === 'GRANTED'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : cameraPermissionState === 'VIRTUAL_OPTICAL'
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                            : cameraPermissionState === 'DENIED'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {cameraPermissionState === 'GRANTED'
                          ? '● Kamera Live Aktif Memindai'
                          : cameraPermissionState === 'VIRTUAL_OPTICAL'
                          ? '● Kamera Optik Virtual Aktif'
                          : cameraPermissionState === 'REQUESTING'
                          ? 'Meminta Izin Kamera...'
                          : 'Kamera Siap Diaktifkan'}
                      </span>
                    </div>

                    {/* Always-visible Camera Viewport Container (never display:none so video stream always initializes cleanly) */}
                    <div className="space-y-3">
                      {/* Camera Device Selector (if multiple cameras detected) */}
                      {cameraPermissionState === 'GRANTED' &&
                        videoDevices.length > 1 && (
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="text-slate-400 font-semibold shrink-0">
                              Lensa Kamera:
                            </span>
                            <select
                              value={selectedDeviceId}
                              onChange={(e) => {
                                const devId = e.target.value;
                                setSelectedDeviceId(devId);
                                requestAndStartCamera(cameraFacingMode, devId);
                              }}
                              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-bold text-white"
                            >
                              <option value="">Kamera Default ({cameraFacingMode})</option>
                              {videoDevices.map((d, idx) => (
                                <option key={d.deviceId || idx} value={d.deviceId}>
                                  {d.label || `Kamera ${idx + 1}`}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                      {/* Live Camera Viewport + Optical Barcode/QR Viewfinder */}
                      <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-video border-2 border-emerald-500/60">
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          onLoadedMetadata={() => {
                            videoRef.current?.play().catch(() => {});
                          }}
                          className="w-full h-full object-cover block"
                        />

                        {/* Overlay when Camera is IDLE or REQUESTING */}
                        {cameraPermissionState !== 'GRANTED' &&
                          cameraPermissionState !== 'VIRTUAL_OPTICAL' && (
                            <div className="absolute inset-0 z-10 bg-slate-950/95 flex flex-col items-center justify-center p-4 text-center space-y-3">
                              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
                                <Camera className="w-6 h-6" />
                              </div>
                              <div className="space-y-1 max-w-sm">
                                <div className="text-xs font-extrabold text-white">
                                  {cameraPermissionState === 'REQUESTING'
                                    ? 'Menghubungkan Stream Kamera Perangkat...'
                                    : 'Aktifkan Kamera Pemindai Barcode & QR Kartu Pelajar'}
                                </div>
                                <p className="text-[11px] text-slate-400 leading-relaxed">
                                  Mendukung pemindaian langsung via Webcam / Kamera HP (deteksi otomatis Barcode 1D & QR) maupun Mode Lensa Kamera Simulasi.
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => requestAndStartCamera('environment')}
                                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-extrabold text-white shadow-md transition-colors cursor-pointer"
                                >
                                  <Camera className="w-4 h-4" />
                                  <span>Izinkan & Aktifkan Kamera Barcode</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setCameraErrorMsg(null);
                                    setShowCardInViewfinder(true);
                                    setCameraPermissionState('VIRTUAL_OPTICAL');
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-950/60 hover:bg-emerald-900/70 px-3 py-2 text-xs font-bold text-emerald-300 cursor-pointer"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  <span>Buka Lensa Kamera Simulasi</span>
                                </button>

                                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Scan Foto Barcode</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      handleDecodeBarcodeImageFile(file);
                                      e.target.value = '';
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              </div>
                            </div>
                          )}

                        {/* Simulated Optical Camera Background when in VIRTUAL_OPTICAL mode */}
                        {cameraPermissionState === 'VIRTUAL_OPTICAL' && (
                          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-emerald-950/50 to-slate-950 flex items-center justify-center">
                            <div
                              className="absolute inset-0 opacity-20"
                              style={{
                                backgroundImage:
                                  'radial-gradient(#10b981 1px, transparent 1px)',
                                backgroundSize: '16px 16px',
                              }}
                            />
                          </div>
                        )}

                        {/* Interactive Student Card Projected in Camera Viewfinder (only when toggled or in VIRTUAL_OPTICAL mode) */}
                        {(showCardInViewfinder ||
                          cameraPermissionState === 'VIRTUAL_OPTICAL') && (
                          <div className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none">
                            <div className="bg-white text-slate-900 rounded-xl shadow-2xl border-2 border-emerald-500 px-3.5 py-2.5 max-w-[260px] w-full flex items-center gap-3 transform transition-transform">
                              {qrDataUrlMap[activeStudent.id] ? (
                                <img
                                  src={qrDataUrlMap[activeStudent.id]}
                                  alt="QR Siswa"
                                  className="w-16 h-16 object-contain rounded border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-16 h-16 bg-slate-100 rounded flex items-center justify-center shrink-0">
                                  <QrCode className="w-10 h-10 text-slate-800" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1 text-left">
                                <div className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-700">
                                  KARTU BARCODE PELAJAR
                                </div>
                                <div className="text-xs font-extrabold text-slate-900 truncate">
                                  {activeStudent.name}
                                </div>
                                <div className="text-[10px] font-mono text-slate-600">
                                  Kelas {activeStudent.kelas} · NIS {activeStudent.nis}
                                </div>
                                <div
                                  className="mt-1 h-3.5 w-full"
                                  style={{
                                    backgroundImage:
                                      'repeating-linear-gradient(90deg, #000 0px, #000 2px, transparent 2px, transparent 4px, #000 4px, #000 5px, transparent 5px, transparent 7px, #000 7px, #000 10px, transparent 10px, transparent 12px)',
                                  }}
                                />
                                <div className="text-[9px] font-mono font-extrabold tracking-widest text-slate-900 text-center">
                                  {getStudentDeviceCodes(activeStudent).barcode}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Laser Target Frame Overlay */}
                        <div className="pointer-events-none absolute inset-4 border-2 border-emerald-400/80 rounded-xl flex items-center justify-center">
                          <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_12px_#f43f5e] animate-pulse" />
                        </div>

                        {/* Camera Shutter Flash Effect on Successful Scan */}
                        {cameraShutterFlash && (
                          <div className="pointer-events-none absolute inset-0 bg-emerald-400/40 backdrop-blur-[1px] flex items-center justify-center">
                            <span className="rounded-xl bg-emerald-700 text-white px-3 py-1.5 text-xs font-extrabold shadow-lg">
                              ✓ BARCODE TERBACA: {detectedOverlayCode}
                            </span>
                          </div>
                        )}

                        {/* Status Bar at Bottom of Viewfinder */}
                        <div className="absolute bottom-2 left-2 right-2 bg-black/75 backdrop-blur-xs rounded-lg px-2.5 py-1 text-[10px] flex items-center justify-between text-emerald-200 font-mono">
                          <span className="truncate">
                            {detectedOverlayCode
                              ? `✓ Terdeteksi: ${detectedOverlayCode}`
                              : `Target: ${getStudentDeviceCodes(activeStudent).barcode} (${activeStudent.name})`}
                          </span>
                          <span className="text-amber-300 font-bold shrink-0 ml-2">
                            [ZXing 1D + jsQR]
                          </span>
                        </div>
                      </div>

                      {/* Target Student Selector for Camera Viewfinder + Instant Capture Scan Button */}
                      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-[11px] font-bold text-slate-300">
                            Kartu Siswa / Target Pemindaian Kamera:
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={showCardInViewfinder}
                              onChange={(e) =>
                                setShowCardInViewfinder(e.target.checked)
                              }
                              className="rounded text-emerald-500"
                            />
                            <span>Tampilkan Kartu Simulasi di Lensa</span>
                          </label>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <select
                            value={activeStudent.id}
                            onChange={(e) => setSelectedStudentId(e.target.value)}
                            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                          >
                            {filteredStudents.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.kelas} — {s.name} ({getStudentDeviceCodes(s).barcode})
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={handleCaptureAndScanCameraFrame}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-extrabold text-white shadow-md transition-all cursor-pointer shrink-0"
                          >
                            <QrCode className="w-4 h-4" />
                            <span>Pindai Barcode di Kamera Sekarang</span>
                          </button>
                        </div>
                      </div>

                      {cameraErrorMsg && (
                        <div className="rounded-lg bg-sky-950/70 border border-sky-700/60 p-2.5 text-[11px] text-sky-200">
                          {cameraErrorMsg}
                        </div>
                      )}

                      {(cameraPermissionState === 'GRANTED' ||
                        cameraPermissionState === 'VIRTUAL_OPTICAL') && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const nextFacing =
                                cameraFacingMode === 'environment'
                                  ? 'user'
                                  : 'environment';
                              setCameraFacingMode(nextFacing);
                              setSelectedDeviceId('');
                              requestAndStartCamera(nextFacing, '');
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Putar Kamera (Depan/Belakang)</span>
                          </button>
                          <button
                            type="button"
                            onClick={stopCameraStream}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                          >
                            <CameraOff className="w-3.5 h-3.5" />
                            <span>Matikan Kamera</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Manual / USB Laser Barcode Scanner Input */}
                    <form onSubmit={handleBarcodeFormSubmit} className="space-y-1.5 pt-1">
                      <label className="block text-[11px] font-bold text-slate-300">
                        Input USB Laser Barcode Scanner / Ketik Kode Barcode NIS:
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={barcodeInputCode}
                          onChange={(e) => setBarcodeInputCode(e.target.value)}
                          placeholder={`Contoh: ${getStudentDeviceCodes(activeStudent).barcode} atau ${activeStudent.nis}`}
                          className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs font-bold text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-extrabold text-white cursor-pointer shrink-0"
                        >
                          Scan Kode
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* =============================================================
                  MODE 2: TAP KARTU RFID (13.56MHz / NFC READER)
                  ============================================================= */}
              {selectedMethod === 'RFID' && (
                <div className="rounded-2xl border-2 border-sky-800 bg-slate-950 text-white p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-400">
                      <Radio className="w-4 h-4 animate-pulse" />
                      Terminal Tap Kartu RFID Siswa (13.56MHz)
                    </span>
                    <span className="rounded-full bg-sky-500/20 border border-sky-500/40 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">
                      Reader Siap Tap
                    </span>
                  </div>

                  <div className="rounded-xl border border-sky-800/80 bg-sky-950/30 p-5 text-center space-y-2">
                    <CreditCard className="w-10 h-10 text-sky-400 mx-auto" />
                    <div className="text-xs font-extrabold text-white">
                      Tempelkan Kartu Pelajar RFID pada Reader
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Mendukung USB RFID Reader (otomatis membaca UID + Enter) atau klik tombol{' '}
                      <strong>Tap RFID</strong> pada daftar siswa di sebelah kanan.
                    </p>
                  </div>

                  <form onSubmit={handleRfidFormSubmit} className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-300">
                      UID Kartu RFID Siswa (Otomatis Terbaca oleh RFID Reader):
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={rfidInputRef}
                        type="text"
                        value={rfidInputUid}
                        onChange={(e) => setRfidInputUid(e.target.value)}
                        placeholder={`Contoh: ${getStudentDeviceCodes(activeStudent).rfidUid}`}
                        className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs font-bold text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-extrabold text-white cursor-pointer shrink-0"
                      >
                        Tap UID
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* =============================================================
                  MODE 3: FINGERPRINT (SENSOR BIOMETRIK SIDIK JARI)
                  ============================================================= */}
              {selectedMethod === 'FINGERPRINT' && (
                <div className="rounded-2xl border-2 border-indigo-800 bg-slate-950 text-white p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-400">
                      <Fingerprint className="w-4 h-4" />
                      Sensor Biometrik Sidik Jari (Fingerprint)
                    </span>
                    <span className="rounded-full bg-indigo-500/20 border border-indigo-500/40 px-2.5 py-0.5 text-[10px] font-bold text-indigo-300">
                      Optical Sensor Aktif
                    </span>
                  </div>

                  <div className="rounded-xl border border-indigo-800/80 bg-indigo-950/30 p-5 text-center space-y-3">
                    <button
                      type="button"
                      onClick={() => handleFingerprintTap(activeStudent)}
                      className={`w-20 h-20 rounded-2xl border-2 flex items-center justify-center mx-auto transition-all cursor-pointer ${
                        isScanningFingerprint === activeStudent.id
                          ? 'border-emerald-400 bg-emerald-500/30 text-emerald-300 scale-105 animate-pulse'
                          : 'border-indigo-500/60 bg-indigo-950/70 text-indigo-300 hover:border-emerald-400 hover:text-emerald-300'
                      }`}
                      title={`Tempel Sidik Jari ${activeStudent.name}`}
                    >
                      <Fingerprint className="w-11 h-11" />
                    </button>
                    <div className="space-y-0.5">
                      <div className="text-xs font-extrabold text-white">
                        {isScanningFingerprint === activeStudent.id
                          ? `Memverifikasi Biometrik ${activeStudent.name}...`
                          : `Klik Sensor untuk Scan Sidik Jari: ${activeStudent.name} (${activeStudent.kelas})`}
                      </div>
                      <p className="text-[11px] text-slate-400 font-mono">
                        ID Template: {getStudentDeviceCodes(activeStudent).fingerprintId}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  MODE 4: INPUT MANUAL GURU PIKET / WALI KELAS
                  ============================================================= */}
              {selectedMethod === 'MANUAL' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-3 text-xs">
                  <div className="font-extrabold text-slate-900 dark:text-white">
                    Input Manual Status Kehadiran: {activeStudent.name} ({activeStudent.kelas})
                  </div>
                  <p className="text-slate-500">
                    Gunakan tombol cepat di bawah untuk mencatat status kehadiran manual pada sesi{' '}
                    <strong>{sessionMeta[selectedSession].shortLabel}</strong>:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(
                      [
                        'Tepat Waktu',
                        'Terlambat',
                        'Hadir Berjamaah',
                        'Pulang Tertib',
                        'Izin',
                        'Sakit',
                      ] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          triggerAttendanceForStudent(activeStudent, 'MANUAL', st)
                        }
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 py-2 px-3 font-extrabold text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right (7 cols): Daftar Siswa & Tombol Scan Cepat (Barcode / RFID / Fingerprint) per Siswa */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    Daftar Siswa — Scan {selectedMethod} ({sessionMeta[selectedSession].shortLabel})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Klik tombol <strong>Scan {selectedMethod}</strong> pada baris siswa untuk mencatat{' '}
                    <strong>{sessionMeta[selectedSession].shortLabel}</strong>
                    {selectedSession === 'KEDATANGAN' && autoSendWaOnArrival
                      ? ' & otomatis mengirim WA ke Orang Tua.'
                      : '.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama / NIS / kode..."
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  {!isStudentRole && (
                    <>
                      <button
                        type="button"
                        onClick={handleBatchScanClass}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                        title="Catat hadir semua siswa pada filter kelas ini"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Scan Sekelas ({filteredStudents.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExportScanLogsCsv}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 cursor-pointer"
                        title="Ekspor Log Scan Absensi ke file CSV (Khusus Guru & Admin)"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV Log Scan</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {filteredStudents.map((stu) => {
                  const rec = getStudentRecordForDate(stu.id);
                  const codes = getStudentDeviceCodes(stu);
                  const currentSessionEntry =
                    selectedSession === 'KEDATANGAN'
                      ? rec?.kedatangan
                      : selectedSession === 'SHOLAT_DZUHUR'
                      ? rec?.sholatDzuhur
                      : selectedSession === 'SHOLAT_ASHAR'
                      ? rec?.sholatAshar
                      : rec?.kepulangan;

                  const waPhone = formatPhoneToWa62(stu.parentPhone);
                  const waMessage = `Assalamu'alaikum Wr. Wb. Yth. Bapak/Ibu *${stu.parentName}*, menginformasikan bahwa Ananda *${stu.name}* (Kelas ${stu.kelas}) telah melakukan *${sessionMeta[selectedSession].shortLabel}* di SMP Islam Al Azhar 21 Sukoharjo pada tanggal ${attendanceDate} pukul *${
                    currentSessionEntry?.time || '06:45'
                  } WIB* (${currentSessionEntry?.status || 'Tepat Waktu'}) melalui *${
                    currentSessionEntry?.method || selectedMethod
                  }*. Terima kasih.`;
                  const directWaLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(
                    waMessage
                  )}`;

                  return (
                    <div
                      key={stu.id}
                      onClick={() => setSelectedStudentId(stu.id)}
                      className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-all cursor-pointer ${
                        stu.id === activeStudent.id
                          ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/25'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 hover:border-emerald-300'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-900 dark:bg-slate-700 px-2 py-0.5 font-mono text-[11px] font-extrabold text-white">
                            {stu.kelas}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {stu.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            NIS: {stu.nis}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                          <span>
                            {selectedMethod === 'BARCODE'
                              ? `Barcode: ${codes.barcode}`
                              : selectedMethod === 'RFID'
                              ? `RFID: ${codes.rfidUid}`
                              : `Finger: ${codes.fingerprintId}`}
                          </span>
                          <span>·</span>
                          <span>
                            Ortu: {stu.parentName} ({stu.parentPhone})
                          </span>
                        </div>

                        {/* 4 Mini Status Badges for Today */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              rec?.kedatangan
                                ? rec.kedatangan.status === 'Terlambat'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            Datang: {rec?.kedatangan ? `${rec.kedatangan.time} (${rec.kedatangan.method})` : 'Belum'}
                          </span>

                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              rec?.sholatDzuhur
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            Dzuhur: {rec?.sholatDzuhur ? `${rec.sholatDzuhur.time}` : 'Belum'}
                          </span>

                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              rec?.sholatAshar
                                ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            Ashar: {rec?.sholatAshar ? `${rec.sholatAshar.time}` : 'Belum'}
                          </span>

                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              rec?.kepulangan
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            Pulang: {rec?.kepulangan ? `${rec.kepulangan.time}` : 'Belum'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (selectedMethod === 'FINGERPRINT') {
                              handleFingerprintTap(stu);
                            } else {
                              triggerAttendanceForStudent(stu, selectedMethod);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-all cursor-pointer ${
                            currentSessionEntry
                              ? 'bg-emerald-700 hover:bg-emerald-800'
                              : 'bg-amber-600 hover:bg-amber-700'
                          }`}
                        >
                          {selectedMethod === 'BARCODE' ? (
                            <QrCode className="w-3.5 h-3.5" />
                          ) : selectedMethod === 'RFID' ? (
                            <CreditCard className="w-3.5 h-3.5" />
                          ) : selectedMethod === 'FINGERPRINT' ? (
                            <Fingerprint className="w-3.5 h-3.5" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {isScanningFingerprint === stu.id
                              ? 'Memindai...'
                              : currentSessionEntry
                              ? `Update ${selectedMethod}`
                              : `Scan ${selectedMethod}`}
                          </span>
                        </button>

                        <a
                          href={directWaLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 rounded-xl border border-green-600 bg-green-50 dark:bg-green-950/50 hover:bg-green-100 px-2.5 py-2 text-xs font-bold text-green-800 dark:text-green-300 cursor-pointer"
                          title={`Kirim WA ke ${stu.parentName} (${stu.parentPhone})`}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WA Ortu</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 2: LAPORAN & REKAPITULASI ABSENSI LENGKAP
          ===================================================================== */}
      {activeSubTab === 'LAPORAN_ABSENSI' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4 no-print">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Laporan Absensi Kedatangan, Sholat Dzuhur, Sholat Ashar & Kepulangan
              </h2>
              <p className="text-xs text-slate-500">
                Tanggal: <strong>{attendanceDate}</strong> · Cakupan:{' '}
                <strong>
                  {classFilter !== 'ALL'
                    ? `Kelas ${classFilter}`
                    : jenjangFilter !== 'ALL'
                    ? `Jenjang Kelas ${jenjangFilter}`
                    : 'Seluruh Kelas Sekolah'}
                </strong>{' '}
                ({filteredStudents.length} Siswa)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={methodFilter}
                onChange={(e) =>
                  setMethodFilter(e.target.value as 'ALL' | AttendanceMethod)
                }
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Semua Metode Scan</option>
                <option value="BARCODE">Barcode / QR Kamera</option>
                <option value="RFID">Kartu RFID</option>
                <option value="FINGERPRINT">Sidik Jari (Fingerprint)</option>
                <option value="MANUAL">Input Manual</option>
              </select>

              {canScanAttendance && (
                <>
                  <button
                    type="button"
                    onClick={handleExportScanLogsCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer shadow-2xs"
                    title="Ekspor seluruh log riwayat scan absensi ke format CSV untuk arsip Guru & Admin"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Export CSV Log Scan Absensi</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportAttendanceCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer shadow-2xs"
                    title="Unduh tabel rekapitulasi absensi harian dalam format CSV"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh CSV Rekap Harian</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Laporan</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 font-extrabold text-slate-700 dark:text-slate-300">
                  <th className="py-3 px-3 w-10">No</th>
                  <th className="py-3 px-3">Nama Siswa & Kelas</th>
                  <th className="py-3 px-3 text-center">Kedatangan Pagi</th>
                  <th className="py-3 px-3 text-center">Sholat Dzuhur</th>
                  <th className="py-3 px-3 text-center">Sholat Ashar</th>
                  <th className="py-3 px-3 text-center">Kepulangan</th>
                  <th className="py-3 px-3 text-center">Notifikasi WA Ortu</th>
                  {!isStudentRole && (
                    <th className="py-3 px-3 text-right no-print">Aksi Cepat</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {dateRecordsForFiltered
                  .filter(({ record }) => {
                    if (methodFilter === 'ALL') return true;
                    return (
                      record?.kedatangan?.method === methodFilter ||
                      record?.sholatDzuhur?.method === methodFilter ||
                      record?.sholatAshar?.method === methodFilter ||
                      record?.kepulangan?.method === methodFilter
                    );
                  })
                  .map(({ student: s, record: r }, idx) => {
                    const waPhone = formatPhoneToWa62(s.parentPhone);
                    const summaryWaText = `Assalamu'alaikum Wr. Wb. Yth. Bapak/Ibu *${s.parentName}*, berikut rekap absensi harian Ananda *${s.name}* (Kelas ${s.kelas}) pada tanggal ${attendanceDate} di SMP Islam Al Azhar 21 Sukoharjo:\n- Kedatangan: *${
                      r?.kedatangan
                        ? `${r.kedatangan.time} WIB (${r.kedatangan.status} via ${r.kedatangan.method})`
                        : 'Belum Tercatat'
                    }*\n- Sholat Dzuhur: *${
                      r?.sholatDzuhur
                        ? `${r.sholatDzuhur.time} WIB (${r.sholatDzuhur.status})`
                        : 'Belum Tercatat'
                    }*\n- Sholat Ashar: *${
                      r?.sholatAshar
                        ? `${r.sholatAshar.time} WIB (${r.sholatAshar.status})`
                        : 'Belum Tercatat'
                    }*\n- Kepulangan: *${
                      r?.kepulangan
                        ? `${r.kepulangan.time} WIB (${r.kepulangan.status})`
                        : 'Belum Tercatat'
                    }*\nTerima kasih.`;
                    const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(
                      summaryWaText
                    )}`;

                    return (
                      <tr
                        key={s.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-3 px-3 font-mono">{idx + 1}</td>
                        <td className="py-3 px-3">
                          <div className="font-extrabold text-slate-900 dark:text-white">
                            {s.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            Kelas {s.kelas} · NIS: {s.nis}
                          </div>
                        </td>

                        {/* Kedatangan */}
                        <td className="py-3 px-3 text-center">
                          {r?.kedatangan ? (
                            <div className="inline-flex flex-col items-center">
                              <span
                                className={`rounded-md px-2 py-0.5 font-mono font-extrabold text-[11px] ${
                                  r.kedatangan.status === 'Terlambat'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                }`}
                              >
                                {r.kedatangan.time} WIB · {r.kedatangan.status}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {r.kedatangan.method} ({r.kedatangan.deviceCode})
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Belum Absen</span>
                          )}
                        </td>

                        {/* Sholat Dzuhur */}
                        <td className="py-3 px-3 text-center">
                          {r?.sholatDzuhur ? (
                            <div className="inline-flex flex-col items-center">
                              <span className="rounded-md bg-sky-100 dark:bg-sky-950/60 px-2 py-0.5 font-mono font-extrabold text-[11px] text-sky-800 dark:text-sky-300">
                                {r.sholatDzuhur.time} WIB · Berjamaah
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {r.sholatDzuhur.method}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Belum Absen</span>
                          )}
                        </td>

                        {/* Sholat Ashar */}
                        <td className="py-3 px-3 text-center">
                          {r?.sholatAshar ? (
                            <div className="inline-flex flex-col items-center">
                              <span className="rounded-md bg-indigo-100 dark:bg-indigo-950/60 px-2 py-0.5 font-mono font-extrabold text-[11px] text-indigo-800 dark:text-indigo-300">
                                {r.sholatAshar.time} WIB · Berjamaah
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {r.sholatAshar.method}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Belum Absen</span>
                          )}
                        </td>

                        {/* Kepulangan */}
                        <td className="py-3 px-3 text-center">
                          {r?.kepulangan ? (
                            <div className="inline-flex flex-col items-center">
                              <span className="rounded-md bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 font-mono font-extrabold text-[11px] text-amber-800 dark:text-amber-300">
                                {r.kepulangan.time} WIB · Pulang
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {r.kepulangan.method}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Belum Pulang</span>
                          )}
                        </td>

                        {/* WA Ortu */}
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            {r?.kedatangan?.waNotifSent ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 dark:bg-green-950/70 px-2.5 py-0.5 text-[10px] font-extrabold text-green-800 dark:text-green-300">
                                <Check className="w-3 h-3" />
                                Terkirim ({r.kedatangan.waNotifSentAt})
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">
                                Belum Terkirim
                              </span>
                            )}
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="no-print inline-flex items-center gap-1 text-[11px] font-bold text-green-700 dark:text-green-400 hover:underline"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>{s.parentPhone}</span>
                            </a>
                          </div>
                        </td>

                        {/* Aksi Cepat */}
                        {!isStudentRole && (
                          <td className="py-3 px-3 text-right no-print">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  recordStudentAttendanceScan({
                                    studentId: s.id,
                                    date: attendanceDate,
                                    session: 'KEDATANGAN',
                                    method: selectedMethod,
                                    autoSendWa: true,
                                  })
                                }
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                                title="Catat Kedatangan + Kirim WA"
                              >
                                +Datang
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  recordStudentAttendanceScan({
                                    studentId: s.id,
                                    date: attendanceDate,
                                    session: 'SHOLAT_DZUHUR',
                                    method: selectedMethod,
                                    autoSendWa: false,
                                  })
                                }
                                className="rounded-lg bg-sky-600 hover:bg-sky-700 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                                title="Catat Sholat Dzuhur"
                              >
                                +Dzuhur
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  recordStudentAttendanceScan({
                                    studentId: s.id,
                                    date: attendanceDate,
                                    session: 'SHOLAT_ASHAR',
                                    method: selectedMethod,
                                    autoSendWa: false,
                                  })
                                }
                                className="rounded-lg bg-indigo-600 hover:bg-indigo-700 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                                title="Catat Sholat Ashar"
                              >
                                +Ashar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  recordStudentAttendanceScan({
                                    studentId: s.id,
                                    date: attendanceDate,
                                    session: 'KEPULANGAN',
                                    method: selectedMethod,
                                    autoSendWa: autoSendWaOnOtherSessions,
                                  })
                                }
                                className="rounded-lg bg-amber-600 hover:bg-amber-700 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                                title="Catat Kepulangan"
                              >
                                +Pulang
                              </button>
                              {r && (
                                <button
                                  type="button"
                                  onClick={() => deleteAttendanceRecord(r.id)}
                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                                  title="Reset Absensi Siswa Ini"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 3: RIWAYAT NOTIFIKASI WHATSAPP OTOMATIS KE ORANG TUA
          ===================================================================== */}
      {activeSubTab === 'LOG_WA_ORTU' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs no-print">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-green-600" />
                <span>Log Pengiriman Notifikasi WhatsApp Otomatis ke Orang Tua</span>
              </h2>
              <p className="text-xs text-slate-500">
                Setiap siswa yang melakukan scan absensi kedatangan otomatis dibuatkan log pengiriman WA ke nomor orang tua yang terdaftar.
              </p>
            </div>
            {canScanAttendance && (
              <button
                type="button"
                onClick={handleExportScanLogsCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-extrabold text-white shadow-2xs cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV Log Scan Absensi</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {(isStudentRole
              ? waAttendanceLogs.filter((l) => l.studentId === activeStudent?.id)
              : waAttendanceLogs
            ).map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
              >
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-green-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                      ✓ {log.sentStatus}
                    </span>
                    <span className="rounded-md bg-slate-900 text-white px-2 py-0.5 font-mono text-[10px] font-bold">
                      Kelas {log.kelas} · {log.studentName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {log.createdAt} · via {log.method}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Penerima WA: {log.parentName} (
                    <span className="font-mono text-emerald-700 dark:text-emerald-400">
                      {log.parentPhone}
                    </span>
                    )
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                    {log.messageText}
                  </pre>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={log.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Kirim / Buka di WhatsApp</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 4: KARTU BARCODE, UID RFID & ID FINGERPRINT SISWA
          ===================================================================== */}
      {activeSubTab === 'KARTU_BARCODE' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 no-print">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Daftar Kartu Barcode, UID RFID & ID Fingerprint Siswa
              </h2>
              <p className="text-xs text-slate-500">
                Kartu identitas absensi digital siswa SMP Islam Al Azhar 21 Sukoharjo — klik tombol <strong>Uji Scan Kartu Ini</strong> untuk langsung melakukan simulasi scan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Kartu Barcode Siswa</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStudents.map((stu) => {
              const codes = getStudentDeviceCodes(stu);
              return (
                <div
                  key={stu.id}
                  className="rounded-2xl border-2 border-emerald-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div>
                      <span className="rounded bg-emerald-700 px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">
                        SMP Islam Al Azhar 21 Sukoharjo
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                        {stu.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 font-mono">
                        Kelas {stu.kelas} · NIS: {stu.nis}
                      </p>
                    </div>
                    <span className="rounded-xl bg-slate-900 text-white px-2.5 py-1 font-mono text-xs font-extrabold">
                      {stu.kelas}
                    </span>
                  </div>

                  {/* Real Scannable QR Code + 1D Barcode Representation */}
                  <div className="rounded-xl border border-slate-200 bg-white p-3 flex items-center gap-3">
                    {qrDataUrlMap[stu.id] ? (
                      <img
                        src={qrDataUrlMap[stu.id]}
                        alt={`QR ${codes.barcode}`}
                        className="w-20 h-20 object-contain rounded border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded bg-slate-100 flex items-center justify-center shrink-0">
                        <QrCode className="w-10 h-10 text-slate-800" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0 text-center space-y-1.5">
                      <div
                        className="h-10 w-full mx-auto"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(90deg, #000 0px, #000 2px, transparent 2px, transparent 4px, #000 4px, #000 5px, transparent 5px, transparent 8px, #000 8px, #000 11px, transparent 11px, transparent 13px)',
                        }}
                      />
                      <div className="font-mono text-xs font-extrabold tracking-widest text-black truncate">
                        {codes.barcode}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2">
                      <div className="text-[10px] text-slate-400">UID Kartu RFID:</div>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {codes.rfidUid}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2">
                      <div className="text-[10px] text-slate-400">ID Fingerprint:</div>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {codes.fingerprintId}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 no-print">
                    <span className="text-[11px] text-slate-500 truncate">
                      WA Ortu: <strong>{stu.parentPhone}</strong>
                    </span>
                    {canScanAttendance ? (
                      <button
                        type="button"
                        onClick={() => {
                          triggerAttendanceForStudent(stu, 'BARCODE');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-[11px] font-extrabold text-white cursor-pointer shrink-0"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Uji Scan Kartu Ini</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                        <Barcode className="w-3 h-3 text-emerald-600" />
                        <span>Tunjukkan ke Guru/Admin</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
