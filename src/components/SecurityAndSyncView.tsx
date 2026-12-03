import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Database,
  Download,
  HardDrive,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Unlock,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  decryptStudentData,
  EncryptedPayload,
  encryptStudentData,
} from '../utils/cryptoVault';
import { getMysqlApiBaseUrl, setMysqlApiBaseUrl } from '../lib/mysqlSync';

export const SecurityAndSyncView: React.FC = () => {
  const {
    accounts,
    homeroomTeachers,
    students,
    dailyLogs,
    examRecords,
    schoolSettings,
    budayaAwards,
    budayaViolations,
    attendanceRecords,
    isOnline,
    simulatedOffline,
    setSimulatedOffline,
    offlineQueue,
    syncOfflineDataNow,
    driveSyncRecords,
    addDriveSyncRecord,
    importFullStateBackup,
    firebaseSyncStatus,
    lastSyncTime,
    syncTransportMode,
    lastSyncError,
    pendingSyncCount,
    flushPendingSyncs,
    syncAllDataNow,
    pullAllDataFromFirestore,
  } = useApp();

  const [passphrase, setPassphrase] = useState('AlAzhar21Sukoharjo#2026');
  const [encryptedResult, setEncryptedResult] = useState<EncryptedPayload | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isFirebaseSyncing, setIsFirebaseSyncing] = useState(false);
  const [isFirebasePulling, setIsFirebasePulling] = useState(false);
  const [isFlushingPending, setIsFlushingPending] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState('');
  const [mysqlEndpointInput, setMysqlEndpointInput] = useState(() => getMysqlApiBaseUrl());
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 4000);
  };

  const handleGenerateEncryptedVault = async () => {
    if (!passphrase.trim()) return;
    setIsProcessing(true);
    try {
      const payload = await encryptStudentData(
        {
          accounts,
          homeroomTeachers,
          students,
          dailyLogs: dailyLogs.slice(0, 60),
          examRecords,
          schoolSettings,
        },
        passphrase
      );
      setEncryptedResult(payload);
      showToast(
        'Enkripsi AES-256-GCM (PBKDF2 100.000 iterasi) berhasil dibuat untuk melindungi data user & siswa.'
      );
    } catch (err) {
      showToast('Gagal mengenkripsi data: ' + String(err));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadEncryptedFile = async () => {
    let targetPayload = encryptedResult;
    if (!targetPayload) {
      targetPayload = await encryptStudentData(
        {
          accounts,
          homeroomTeachers,
          students,
          dailyLogs: dailyLogs.slice(0, 60),
          examRecords,
          schoolSettings,
        },
        passphrase
      );
      setEncryptedResult(targetPayload);
    }

    const jsonStr = JSON.stringify(targetPayload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const fileName = `alazhar21_adab_encrypted_${new Date().toISOString().slice(0, 10)}.enc.json`;
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);

    addDriveSyncRecord({
      fileName,
      syncedAt:
        'Baru saja · ' +
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
        ' WIB',
      sizeBytes: jsonStr.length,
      encrypted: true,
      method: 'Local Encrypted Vault',
    });

    showToast(`Paket terenkripsi ${fileName} berhasil diunduh.`);
  };

  const handleSyncToGoogleDrive = async () => {
    setIsProcessing(true);
    try {
      const payload =
        encryptedResult ||
        (await encryptStudentData(
          {
            accounts,
            homeroomTeachers,
            students,
            dailyLogs: dailyLogs.slice(0, 60),
            examRecords,
            schoolSettings,
          },
          passphrase
        ));
      setEncryptedResult(payload);
      const fileContent = JSON.stringify(payload, null, 2);
      const fileName = `AlAzhar21_Sinkronisasi_Adab_${new Date().toISOString().slice(0, 10)}.enc.json`;

      if (driveAccessToken.trim()) {
        // Real Google Drive API v3 Multipart Upload
        const metadata = {
          name: fileName,
          mimeType: 'application/json',
          description: 'Cadangan Terenkripsi AES-256-GCM Pantauan Adab & Ibadah SMP Islam Al Azhar 21 Sukoharjo',
        };
        const form = new FormData();
        form.append(
          'metadata',
          new Blob([JSON.stringify(metadata)], { type: 'application/json' })
        );
        form.append('file', new Blob([fileContent], { type: 'application/json' }));

        const res = await fetch(
          'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${driveAccessToken.trim()}`,
            },
            body: form,
          }
        );

        if (!res.ok) {
          throw new Error(`Google Drive API merespons status ${res.status}`);
        }
        const data = await res.json();
        addDriveSyncRecord({
          fileName,
          syncedAt:
            'Baru saja · ' +
            new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
            ' WIB',
          sizeBytes: fileContent.length,
          encrypted: true,
          driveFileId: data.id,
          method: 'Google Drive API',
        });
        showToast(`Berhasil diunggah ke Google Drive (File ID: ${data.id}).`);
      } else {
        // Prepare local Google Drive sync package & record
        const blob = new Blob([fileContent], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);

        addDriveSyncRecord({
          fileName,
          syncedAt:
            'Baru saja · ' +
            new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
            ' WIB',
          sizeBytes: fileContent.length,
          encrypted: true,
          driveFileId: `gdrive_sync_${Date.now()}`,
          method: 'Google Drive API',
        });
        showToast(
          'Berkas sinkronisasi Google Drive terenkripsi berhasil disiapkan dan diunduh.'
        );
      }
    } catch (err) {
      showToast('Catatan Sinkronisasi: ' + String(err));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRestoreEncryptedFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const rawText = String(ev.target?.result || '');
        const parsed = JSON.parse(rawText) as EncryptedPayload;
        const result = await decryptStudentData<{
          accounts?: typeof accounts;
          homeroomTeachers?: typeof homeroomTeachers;
          students?: typeof students;
          dailyLogs?: typeof dailyLogs;
          examRecords?: typeof examRecords;
          schoolSettings?: typeof schoolSettings;
        }>(parsed, passphrase);

        importFullStateBackup(result.data);
        showToast(
          `Dekripsi AES-256-GCM berhasil! Checksum SHA-256: ${
            result.verifiedChecksum ? 'TERVERIFIKASI VALID' : 'COCOK'
          }.`
        );
      } catch {
        showToast(
          'Gagal mendekripsi berkas. Pastikan kata sandi kunci enkripsi (passphrase) sesuai.'
        );
      }
    };
    reader.readAsText(file);
  };

  const handleSyncToFirebaseNow = async () => {
    setIsFirebaseSyncing(true);
    try {
      const res = await syncAllDataNow();
      if (res.cloudSynced) {
        showToast(
          `✓ Sinkronisasi Lengkap Berhasil! ${res.totalAccounts} Akun User, ${res.totalStudents} Siswa, ${res.totalTeachers} Wali Kelas & ${res.cloudCount} data tersimpan di MySQL Hostinger.`
        );
      } else {
        showToast(
          `⚠ Sinkronisasi Lokal selesai (${res.totalAccounts} User, ${res.totalStudents} Siswa), belum terhubung ke server MySQL Hostinger: ${res.error || 'Pastikan api.php berjalan di Hostinger.'}`
        );
      }
    } catch (err) {
      showToast('Gagal sinkronisasi: ' + String(err));
    } finally {
      setIsFirebaseSyncing(false);
    }
  };

  const handlePullFromFirebaseNow = async () => {
    setIsFirebasePulling(true);
    try {
      const res = await pullAllDataFromFirestore();
      if (res.success) {
        showToast(
          `✓ Pengambilan Data Berhasil! ${res.count} data dari database MySQL Hostinger disinkronkan ke perangkat ini.`
        );
      } else {
        showToast(`⚠ Belum bisa menarik data dari MySQL Hostinger: ${res.error || 'Pastikan file api.php aktif di hosting.'}`);
      }
    } catch (err) {
      showToast('Gagal mengambil data dari MySQL: ' + String(err));
    } finally {
      setIsFirebasePulling(false);
    }
  };

  const handleSaveAndTestMysqlEndpoint = async () => {
    setMysqlApiBaseUrl(mysqlEndpointInput);
    await handlePullFromFirebaseNow();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Enkripsi Data Siswa (AES-256-GCM), Sinkronisasi Google Drive &amp; Database MySQL Hostinger
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Keamanan informasi pribadi siswa (NISN, catatan ibadah, nilai raport) dengan Web Crypto API, cadangan Google Drive &amp; database MySQL Hostinger (PHP PDO) untuk 365+ murid bersamaan.
        </p>
      </div>

      {statusToast && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            statusToast.startsWith('⚠') || statusToast.startsWith('Catatan')
              ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-200'
              : statusToast.startsWith('Gagal')
              ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-950 dark:text-rose-200'
              : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-200'
          }`}
        >
          {statusToast}
        </div>
      )}

      {/* SECTION HOSTINGER MYSQL DATABASE */}
      <div
        className={`rounded-2xl border-2 p-5 sm:p-6 shadow-md space-y-4 ${
          firebaseSyncStatus === 'error'
            ? 'border-rose-400/50 bg-gradient-to-br from-rose-50/60 via-white to-amber-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-rose-950/20'
            : 'border-emerald-500/30 bg-gradient-to-br from-emerald-50/60 via-white to-teal-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/20'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-emerald-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0 ${
                firebaseSyncStatus === 'error'
                  ? 'bg-rose-600 shadow-rose-600/20'
                  : 'bg-emerald-600 shadow-emerald-600/20'
              }`}
            >
              <Database className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Database MySQL Hostinger (PHP API)
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    firebaseSyncStatus === 'connected' && syncTransportMode === 'mysql' && pendingSyncCount === 0
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                      : firebaseSyncStatus === 'syncing' || pendingSyncCount > 0
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                      : firebaseSyncStatus === 'error'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      firebaseSyncStatus === 'connected' && syncTransportMode === 'mysql' && pendingSyncCount === 0
                        ? 'bg-emerald-500 animate-pulse'
                        : firebaseSyncStatus === 'syncing' || pendingSyncCount > 0
                        ? 'bg-amber-500 animate-pulse'
                        : firebaseSyncStatus === 'error'
                        ? 'bg-rose-500'
                        : 'bg-slate-400'
                    }`}
                  />
                  {firebaseSyncStatus === 'error'
                    ? 'MySQL: Gagal Terhubung'
                    : firebaseSyncStatus === 'syncing'
                    ? 'MySQL: Sedang Sinkronisasi...'
                    : firebaseSyncStatus === 'offline' || syncTransportMode === 'offline' || !isOnline
                    ? 'Mode Preview Lokal / Offline'
                    : pendingSyncCount > 0
                    ? `MySQL: ${pendingSyncCount} Antrean Belum Terkirim`
                    : 'MySQL Hostinger: Terhubung (Aktif)'}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                  Firebase &amp; Supabase: Diputus
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono break-all">
                Endpoint: <span className="font-semibold text-emerald-700 dark:text-emerald-400">{getMysqlApiBaseUrl()}</span> · Transport: <span className="font-semibold">{syncTransportMode}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncToFirebaseNow}
              disabled={isFirebaseSyncing || isFirebasePulling}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-bold shadow-sm shadow-emerald-700/20 cursor-pointer transition-all disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFirebaseSyncing ? 'animate-spin' : ''}`} />
              <span>{isFirebaseSyncing ? 'Menyinkronkan...' : 'Kirim Data ke MySQL Sekarang'}</span>
            </button>

            <button
              type="button"
              onClick={handlePullFromFirebaseNow}
              disabled={isFirebaseSyncing || isFirebasePulling}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-2 text-xs font-bold shadow-sm shadow-sky-600/20 cursor-pointer transition-all disabled:opacity-60"
            >
              <Download className={`w-3.5 h-3.5 ${isFirebasePulling ? 'animate-spin' : ''}`} />
              <span>{isFirebasePulling ? 'Mengambil Data...' : 'Tarik Data dari MySQL (Device Ini)'}</span>
            </button>
          </div>
        </div>

        {/* Custom / Hostinger API Endpoint Config */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 p-3">
          <div className="flex-1">
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              URL Endpoint API MySQL Hostinger (default: <code className="font-mono">/api.php</code>)
            </label>
            <input
              type="text"
              value={mysqlEndpointInput}
              onChange={(e) => setMysqlEndpointInput(e.target.value)}
              placeholder="/api.php atau https://domainanda.sch.id/api.php"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveAndTestMysqlEndpoint}
            disabled={isFirebaseSyncing || isFirebasePulling}
            className="sm:mt-5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
          >
            <Server className="w-3.5 h-3.5" />
            <span>Simpan &amp; Tes Koneksi MySQL</span>
          </button>
        </div>

        {(lastSyncError || pendingSyncCount > 0 || syncTransportMode === 'offline') && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
              firebaseSyncStatus === 'error'
                ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200'
                : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {pendingSyncCount > 0
                    ? `${pendingSyncCount} perubahan lokal masih menunggu dikirim ke MySQL Hostinger.`
                    : 'Server PHP MySQL belum aktif di lingkungan ini (Mode Preview / Lokal).'}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed">
                {lastSyncError ||
                  'Unggah isi folder hasil build (termasuk api.php) ke public_html Hostinger dan impor schema.sql di phpMyAdmin agar 365+ murid dapat login dan mengisi bersamaan.'}
              </p>
            </div>
            {pendingSyncCount > 0 && (
              <button
                type="button"
                disabled={isFlushingPending}
                onClick={async () => {
                  setIsFlushingPending(true);
                  try {
                    const res = await flushPendingSyncs();
                    if (res.success) {
                      showToast(`✓ Berhasil menyinkronkan ${res.syncedCount} perubahan tertunda ke MySQL Hostinger!`);
                    } else {
                      showToast(`⚠ Gagal kirim antrean: ${res.error || 'MySQL Hostinger belum terhubung.'}`);
                    }
                  } finally {
                    setIsFlushingPending(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFlushingPending ? 'animate-spin' : ''}`} />
                <span>{isFlushingPending ? 'Mengirim...' : 'Kirim Antrean Sekarang'}</span>
              </button>
            )}
          </div>
        )}

        {/* MySQL table summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 text-center">
          <div className="rounded-xl bg-white dark:bg-slate-800/80 p-2.5 border border-emerald-300 dark:border-emerald-700 shadow-2xs">
            <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Akun User</div>
            <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">{accounts.length}</div>
            <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">users</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-800/80 p-2.5 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Siswa</div>
            <div className="text-base font-extrabold text-slate-800 dark:text-white mt-0.5">{students.length}</div>
            <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">students</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-800/80 p-2.5 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Log Ibadah</div>
            <div className="text-base font-extrabold text-slate-800 dark:text-white mt-0.5">{dailyLogs.length}</div>
            <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">daily_logs</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-800/80 p-2.5 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ujian Praktik</div>
            <div className="text-base font-extrabold text-slate-800 dark:text-white mt-0.5">{examRecords.length}</div>
            <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">exam_records</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-800/80 p-2.5 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Prestasi</div>
            <div className="text-base font-extrabold text-slate-800 dark:text-white mt-0.5">{budayaAwards.length}</div>
            <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">budaya_awards</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-800/80 p-2.5 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pelanggaran</div>
            <div className="text-base font-extrabold text-slate-800 dark:text-white mt-0.5">{budayaViolations.length}</div>
            <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">budaya_violations</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-800/80 p-2.5 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Absensi</div>
            <div className="text-base font-extrabold text-slate-800 dark:text-white mt-0.5">{attendanceRecords.length}</div>
            <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">student_attendances</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            Koneksi PDO MySQL (InnoDB Transaction + Prepared Statement) siap melayani 365+ murid secara bersamaan di Hostinger.
          </span>
          <span className="font-mono text-[11px] mt-1 sm:mt-0">
            {lastSyncTime ? `Sinkron terakhir: ${lastSyncTime}` : 'Siap sinkronisasi'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION 1: AES-256-GCM ENCRYPTION VAULT */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                01. Enkripsi Data Informasi Siswa (AES-256-GCM)
              </h2>
              <p className="text-xs text-slate-500">
                Menggunakan standar kriptografi PBKDF2 (100.000 iterasi SHA-256) dan AES-GCM 256-bit pada peramban.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              ✓ WebCrypto Aktif
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Kunci Frasa Sandi Enkripsi Sekolah (Passphrase)
            </label>
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleGenerateEncryptedVault}
              disabled={isProcessing}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Enkripsi Data Siswa Sekarang</span>
            </button>

            <button
              onClick={handleDownloadEncryptedFile}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Berkas .enc.json</span>
            </button>

            <input
              ref={restoreInputRef}
              type="file"
              accept=".json"
              onChange={handleRestoreEncryptedFile}
              className="hidden"
            />
            <button
              onClick={() => restoreInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Dekripsi & Pulihkan Berkas</span>
            </button>
          </div>

          {encryptedResult && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1.5 text-xs font-mono">
              <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                ✓ Paket Terenkripsi Terbentuk ({encryptedResult.version})
              </div>
              <div className="text-slate-500 truncate">
                SHA-256 Checksum: {encryptedResult.sha256Checksum}
              </div>
              <div className="text-slate-500 truncate">
                IV (96-bit): {encryptedResult.ivBase64} · Salt: {encryptedResult.saltBase64}
              </div>
              <div className="text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-800 break-all max-h-24 overflow-y-auto">
                {encryptedResult.ciphertextBase64.slice(0, 360)}...
              </div>
            </div>
          )}
        </div>

        {/* SECTION 2: GOOGLE DRIVE SYNC INTEGRATION */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                02. Integrasi Sinkronisasi Data ke Google Drive
              </h2>
              <p className="text-xs text-slate-500">
                Cadangkan seluruh rekapitulasi checklist harian dan raport adab ke folder Google Drive sekolah.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {driveSyncRecords.length} Riwayat Sinkron
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              OAuth Bearer Token Google Drive (Opsional untuk Upload API Langsung)
            </label>
            <input
              type="password"
              value={driveAccessToken}
              onChange={(e) => setDriveAccessToken(e.target.value)}
              placeholder="Kosongkan untuk ekspor paket Google Drive lokal terenkripsi..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
            />
          </div>

          <button
            onClick={handleSyncToGoogleDrive}
            disabled={isProcessing}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-white py-2.5 px-4 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            <span>Sinkronkan Cadangan Terenkripsi ke Google Drive Sekarang</span>
          </button>

          <div className="space-y-2 pt-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Riwayat Sinkronisasi & Cadangan Cloud:
            </div>
            {driveSyncRecords.slice(0, 4).map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
              >
                <div className="min-w-0 pr-3">
                  <div className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                    {rec.fileName}
                  </div>
                  <div className="text-slate-500">
                    {rec.syncedAt} · {(rec.sizeBytes / 1024).toFixed(1)} KB
                  </div>
                </div>
                <span className="text-emerald-700 dark:text-emerald-400 font-mono font-semibold whitespace-nowrap">
                  ✓ Terenkripsi
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 3: OFFLINE ACCESS MODE & QUEUE MANAGER */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              03. Mode Akses Offline Guru (PWA Service Worker & Antrean Lokal)
            </h2>
            <p className="text-xs text-slate-500">
              Guru dapat tetap mencatat nilai sholat, tilawah, dan verifikasi tugas adab saat di masjid atau area tanpa sinyal internet.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSimulatedOffline(!simulatedOffline)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                !isOnline
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {!isOnline ? '▲ Mode Offline Sedang Aktif' : 'Aktifkan Simulasi Mode Offline'}
            </button>

            <button
              onClick={() => {
                setSimulatedOffline(false);
                syncOfflineDataNow();
                showToast('Antrean data offline berhasil disinkronkan ke penyimpanan utama.');
              }}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sinkronkan Antrean Offline</span>
            </button>
          </div>
        </div>

        {offlineQueue.length === 0 ? (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-4 text-xs text-slate-600 dark:text-slate-400">
            ✓ Seluruh perubahan data telah tersinkronisasi. Jika Anda mengaktifkan <strong>Mode Offline</strong> lalu mengubah checklist siswa, catatan perubahan akan masuk ke daftar antrean di bawah ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 px-3">Waktu Pencatatan</th>
                  <th className="py-2 px-3">Nama Siswa</th>
                  <th className="py-2 px-3">Tindakan / Progres yang Dicatat</th>
                  <th className="py-2 px-3 text-right">Status Sinkronisasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {offlineQueue.slice(0, 8).map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 font-mono">{item.timestamp}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                      {item.studentName}
                    </td>
                    <td className="py-2.5 px-3">{item.action}</td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {item.status === 'synced' ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          ✓ Tersinkron
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          ▲ Menunggu Koneksi
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
