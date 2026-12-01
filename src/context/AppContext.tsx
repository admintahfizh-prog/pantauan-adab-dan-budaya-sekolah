import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  AdabGrade,
  AdabReportRow,
  AppNotification,
  AttendanceMethod,
  AttendanceSessionType,
  AttendanceStatusLabel,
  BudayaAwardRecord,
  BudayaViolationRecord,
  CalendarEvent,
  ColorThemeId,
  CsvUserImportRow,
  DailyLog,
  DriveSyncRecord,
  FocusAlertItem,
  HomeroomTeacher,
  OfflineQueueItem,
  SchoolSettings,
  StudentAttendanceRecord,
  StudentExamRecord,
  StudentProfile,
  StudentReportOverride,
  UploadedFlipbookDocument,
  UserAccount,
  UserRole,
  ViolationCodeMaster,
  WhatsAppAttendanceNotifLog,
} from '../types';
import {
  INITIAL_VIOLATION_CODES,
} from '../data/budayaSekolahData';
import {
  DEFAULT_ADMIN_ONLY_ACCOUNT,
  DEFAULT_EXAM_INDICATORS,
  getTodayIsoDate,
  INITIAL_SCHOOL_SETTINGS,
  INITIAL_STUDENTS,
  normalizeClassName,
  normalizeHalaqahLabel,
} from '../data/initialData';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  auth,
  loginWithGoogle as firebaseLoginWithGoogle,
  logoutFirebase as firebaseLogout,
} from '../firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  PostgresBootstrapData,
  SyncTransportMode,
  fetchBootstrapFromPostgres,
  getLastSyncTransportState,
  syncDailyLogLww,
  bulkSyncDailyLogsLww,
  syncStudentLww,
  bulkSyncStudentsLww,
  deleteStudentFromPostgres,
  syncTeacherLww,
  bulkSyncTeachersLww,
  deleteTeacherFromPostgres,
  syncSettingsLww,
  syncExamRecordLww,
  syncAwardLww,
  deleteAwardFromPostgres,
  syncViolationLww,
  deleteViolationFromPostgres,
  syncCalendarLww,
  deleteCalendarFromPostgres,
  syncAttendanceLww,
  deleteAttendanceFromPostgres,
  syncReportOverrideLww,
  syncUsersLww,
  deleteUserFromPostgres,
  resetOperationalPostgres,
  resetAllMasterPostgres,
} from '../lib/postgresSync.ts';
import {
  mergeArraysWithLww,
  parseTimestampMs,
  resolveLwwRecord,
  stampUpdatedAt,
} from '../lib/conflictResolution.ts';

export function normalizeSemesterLabel(
  sem?: string,
  fallbackSem?: string
): '1 (Satu)' | '2 (Dua)' {
  const raw = (sem || fallbackSem || '1 (Satu)').toLowerCase();
  if (raw.includes('2') || raw.includes('dua') || raw.includes('genap')) {
    return '2 (Dua)';
  }
  return '1 (Satu)';
}

export const PRAYER_DEADLINES: {
  key: keyof DailyLog['sholatWajib'];
  label: string;
  deadline: string;
}[] = [
  { key: 'subuh', label: 'Sholat Subuh', deadline: '04:45' },
  { key: 'dzuhur', label: 'Sholat Dzuhur', deadline: '14:45' },
  { key: 'ashar', label: 'Sholat Ashar', deadline: '17:35' },
  { key: 'maghrib', label: 'Sholat Maghrib', deadline: '18:55' },
  { key: 'isya', label: 'Sholat Isya', deadline: '21:30' },
];

interface AppContextType {
  currentUser: UserAccount | null;
  accounts: UserAccount[];
  isLoginPageOpen: boolean;
  setIsLoginPageOpen: (val: boolean) => void;
  loginWithAccount: (accountId: string) => void;
  loginWithCredentials: (
    usernameInput: string,
    passwordInput?: string
  ) => { success: boolean; message: string; user?: UserAccount };
  logout: () => void;
  homeroomTeachers: HomeroomTeacher[];
  addHomeroomTeacher: (
    teacher: Omit<HomeroomTeacher, 'id'> & { id?: string },
    password?: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => HomeroomTeacher;
  updateHomeroomTeacher: (
    updated: HomeroomTeacher,
    newPassword?: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  deleteHomeroomTeacher: (
    teacherId: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  getHomeroomTeacherByClass: (kelas: string) => HomeroomTeacher | undefined;
  syncHomeroomTeachersToFirestore: () => Promise<{
    success: boolean;
    count: number;
    error?: string;
  }>;
  syncStudentsToFirestore: () => Promise<{
    success: boolean;
    count: number;
    error?: string;
  }>;
  students: StudentProfile[];
  deletedStudentIds: string[];
  selectedStudentId: string;
  setSelectedStudentId: (id: string) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  addStudent: (
    student: Omit<StudentProfile, 'id'> & { id?: string },
    password?: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => StudentProfile;
  updateStudent: (
    student: StudentProfile,
    previousUsername?: string,
    newPassword?: string
  ) => Promise<{ success: boolean; error?: string }>;
  deleteStudent: (studentId: string) => Promise<{ success: boolean; error?: string }>;
  addUserAccount: (
    acc: Omit<UserAccount, 'id'>,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => UserAccount;
  updateUserAccount: (acc: UserAccount) => Promise<{ success: boolean; error?: string }>;
  deleteUserAccount: (
    accountId: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  syncUsersWithMasterData: () => {
    totalAccounts: number;
    newlySynced: number;
    totalStudents: number;
    totalTeachers: number;
  };
  syncTahfizhAndAdabData: () => {
    syncedStudents: number;
    syncedLogs: number;
    syncedReports: number;
  };
  syncAllDataNow: () => Promise<{
    totalAccounts: number;
    totalStudents: number;
    totalTeachers: number;
    syncedLogs: number;
    cloudCount: number;
    cloudSuccess: boolean;
    cloudSynced: boolean;
    error?: string;
  }>;
  importUsersFromCsv: (
    rows: CsvUserImportRow[],
    mode?: 'merge' | 'replace'
  ) => {
    addedAccounts: number;
    updatedAccounts: number;
    addedStudents: number;
  };
  dailyLogs: DailyLog[];
  getStudentDateLog: (studentId: string, date: string) => DailyLog;
  getDailyLog: (studentId: string, date: string) => DailyLog;
  saveDailyLog: (log: DailyLog, actorDescription?: string) => void;
  examRecords: StudentExamRecord[];
  getStudentExam: (studentId: string) => StudentExamRecord;
  saveStudentExam: (record: StudentExamRecord) => void;
  schoolSettings: SchoolSettings;
  updateSchoolSettings: (settings: SchoolSettings) => void;
  reportOverrides: Record<string, StudentReportOverride>;
  updateReportOverride: (override: StudentReportOverride) => void;
  bulkUpdateReportOverrides: (overrides: StudentReportOverride[]) => void;
  computeStudentReportRows: (studentId: string) => AdabReportRow[];
  calendarEvents: CalendarEvent[];
  addCalendarEvent: (evt: Omit<CalendarEvent, 'id'>) => void;
  deleteCalendarEvent: (id: string) => void;
  notifications: AppNotification[];
  sendInstantReminder: (studentId: string, customMessage?: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  focusModeEnabled: boolean;
  setFocusModeEnabled: (val: boolean) => void;
  focusReferenceTime: string;
  setFocusReferenceTime: (time: string) => void;
  focusAlerts: FocusAlertItem[];
  dismissedFocusAlertIds: string[];
  dismissFocusAlert: (id: string) => void;
  resetDismissedFocusAlerts: () => void;
  sendGentleFocusNotification: (alertItem: FocusAlertItem) => void;
  isOnline: boolean;
  simulatedOffline: boolean;
  setSimulatedOffline: (val: boolean) => void;
  offlineQueue: OfflineQueueItem[];
  syncOfflineDataNow: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  colorTheme: ColorThemeId;
  setColorTheme: (theme: ColorThemeId) => void;
  budayaAwards: BudayaAwardRecord[];
  addBudayaAward: (award: Omit<BudayaAwardRecord, 'id'>) => void;
  updateBudayaAward: (award: BudayaAwardRecord) => void;
  deleteBudayaAward: (id: string) => void;
  violationCodes: ViolationCodeMaster[];
  upsertViolationCode: (item: ViolationCodeMaster) => void;
  deleteViolationCode: (kode: string) => void;
  budayaViolations: BudayaViolationRecord[];
  addBudayaViolation: (violation: Omit<BudayaViolationRecord, 'id'>) => void;
  updateBudayaViolation: (violation: BudayaViolationRecord) => void;
  deleteBudayaViolation: (id: string) => void;
  uploadedFlipbooks: UploadedFlipbookDocument[];
  addUploadedFlipbook: (doc: Omit<UploadedFlipbookDocument, 'id' | 'uploadedAt'>) => void;
  deleteUploadedFlipbook: (id: string) => void;
  attendanceRecords: StudentAttendanceRecord[];
  waAttendanceLogs: WhatsAppAttendanceNotifLog[];
  recordStudentAttendanceScan: (params: {
    studentId: string;
    date: string;
    session: AttendanceSessionType;
    method: AttendanceMethod;
    time?: string;
    customStatus?: AttendanceStatusLabel;
    autoSendWa?: boolean;
    catatan?: string;
  }) => {
    record: StudentAttendanceRecord;
    waLog?: WhatsAppAttendanceNotifLog;
  };
  deleteAttendanceRecord: (id: string) => void;
  driveSyncRecords: DriveSyncRecord[];
  addDriveSyncRecord: (record: Omit<DriveSyncRecord, 'id'>) => void;
  importFullStateBackup: (backup: {
    students?: StudentProfile[];
    dailyLogs?: DailyLog[];
    examRecords?: StudentExamRecord[];
    schoolSettings?: SchoolSettings;
  }) => void;
  firebaseUser: FirebaseUser | null;
  firebaseSyncStatus: 'connected' | 'syncing' | 'offline' | 'idle' | 'error';
  syncTransportMode: SyncTransportMode;
  lastSyncError: string | null;
  pendingSyncCount: number;
  firebaseDatabaseId: string;
  lastSyncTime: string | null;
  flushPendingSyncs: () => Promise<{ success: boolean; syncedCount: number; error?: string }>;
  signInWithGoogle: () => Promise<void>;
  signOutFirebase: () => Promise<void>;
  syncAllToFirestore: (customPayload?: {
    settings?: SchoolSettings;
    students?: StudentProfile[];
    accounts?: UserAccount[];
    homeroomTeachers?: HomeroomTeacher[];
    dailyLogs?: DailyLog[];
    examRecords?: StudentExamRecord[];
    budayaAwards?: BudayaAwardRecord[];
    budayaViolations?: BudayaViolationRecord[];
    attendanceRecords?: StudentAttendanceRecord[];
  }) => Promise<{ success: boolean; count: number; error?: string }>;
  pullAllDataFromFirestore: () => Promise<{ success: boolean; count: number; error?: string }>;
  resetOperationalData: (options: {
    clearDailyLogs?: boolean;
    clearExams?: boolean;
    clearAttendance?: boolean;
    clearViolations?: boolean;
    clearAwards?: boolean;
  }) => Promise<{ success: boolean; clearedCount: number; message: string; error?: string }>;
  resetAllMasterAndOperationalData: () => Promise<{
    success: boolean;
    clearedCount: number;
    message: string;
    error?: string;
  }>;
  standardizeStudentCredentialsWithNis: (
    classFilter?: string,
    options?: {
      format?: 'with-hyphen' | 'digits-only';
      passwordMode?: 'same-as-nis' | 'custom';
      customPassword?: string;
    }
  ) => Promise<{ success: boolean; updatedCount: number; message: string; error?: string }>;
  setSingleStudentCredentialsToNis: (
    studentId: string,
    options?: {
      format?: 'with-hyphen' | 'digits-only';
      customPassword?: string;
    }
  ) => Promise<{ success: boolean; message: string; error?: string }>;
}

const STORAGE_KEYS = {
  ACCOUNTS: 'alazhar21_accounts_v2',
  STUDENTS: 'alazhar21_students_v2',
  HOMEROOM: 'alazhar21_homeroom_teachers_v2',
  LOGS: 'alazhar21_daily_logs_v2',
  EXAMS: 'alazhar21_exams_v2',
  SETTINGS: 'alazhar21_settings_v2',
  BRANDING_ASSETS: 'alazhar21_branding_assets_v2',
  OVERRIDES: 'alazhar21_report_overrides_v1',
  CALENDAR: 'alazhar21_calendar_v2',
  NOTIFS: 'alazhar21_notifs_v2',
  DARK_MODE: 'alazhar21_dark_v1',
  COLOR_THEME: 'alazhar21_colortheme_v1',
  OFFLINE_QUEUE: 'alazhar21_offline_queue_v1',
  DRIVE_SYNC: 'alazhar21_drive_sync_v1',
  FOCUS_MODE: 'alazhar21_focus_mode_v1',
  BUDAYA_AWARDS: 'alazhar21_budaya_awards_v1',
  VIOLATION_CODES: 'alazhar21_violation_codes_v1',
  BUDAYA_VIOLATIONS: 'alazhar21_budaya_violations_v1',
  FLIPBOOKS: 'alazhar21_flipbooks_v1',
  ATTENDANCE: 'alazhar21_attendance_records_v1',
  WA_ATTENDANCE_LOGS: 'alazhar21_wa_attendance_logs_v1',
  DELETED_STUDENTS: 'alazhar21_deleted_students_v1',
  RESET_EPOCH: 'alazhar21_operational_reset_epoch_v1',
  FULL_RESET_EPOCH: 'alazhar21_full_reset_epoch_v1',
  PENDING_SYNCS: 'alazhar21_pending_syncs_v1',
};

type PendingEntityKey =
  | 'students'
  | 'homeroomTeachers'
  | 'accounts'
  | 'dailyLogs'
  | 'examRecords'
  | 'budayaAwards'
  | 'budayaViolations'
  | 'calendarEvents'
  | 'attendanceRecords'
  | 'reportOverrides'
  | 'settings';

interface PendingSyncRegistry {
  upserts: Record<PendingEntityKey, string[]>;
  deletes: {
    students: string[];
    homeroomTeachers: string[];
    accounts: Array<{ id: string; username?: string }>;
    budayaAwards: string[];
    budayaViolations: string[];
    calendarEvents: string[];
    attendanceRecords: string[];
  };
}

function createEmptyPendingRegistry(): PendingSyncRegistry {
  return {
    upserts: {
      students: [],
      homeroomTeachers: [],
      accounts: [],
      dailyLogs: [],
      examRecords: [],
      budayaAwards: [],
      budayaViolations: [],
      calendarEvents: [],
      attendanceRecords: [],
      reportOverrides: [],
      settings: [],
    },
    deletes: {
      students: [],
      homeroomTeachers: [],
      accounts: [],
      budayaAwards: [],
      budayaViolations: [],
      calendarEvents: [],
      attendanceRecords: [],
    },
  };
}

function loadPendingSyncRegistry(): PendingSyncRegistry {
  const empty = createEmptyPendingRegistry();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PENDING_SYNCS);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    for (const k of Object.keys(empty.upserts) as PendingEntityKey[]) {
      if (Array.isArray(parsed.upserts?.[k])) {
        empty.upserts[k] = Array.from(new Set(parsed.upserts[k].map(String)));
      }
    }
    for (const k of ['students', 'homeroomTeachers', 'budayaAwards', 'budayaViolations', 'calendarEvents', 'attendanceRecords'] as const) {
      if (Array.isArray(parsed.deletes?.[k])) {
        empty.deletes[k] = Array.from(new Set(parsed.deletes[k].map(String)));
      }
    }
    if (Array.isArray(parsed.deletes?.accounts)) {
      empty.deletes.accounts = parsed.deletes.accounts.filter((x: any) => x && x.id);
    }
  } catch {
    // ignore
  }
  return empty;
}

function countPendingSyncRegistry(reg: PendingSyncRegistry): number {
  let total = 0;
  for (const k of Object.keys(reg.upserts) as PendingEntityKey[]) {
    total += reg.upserts[k].length;
  }
  total += reg.deletes.students.length;
  total += reg.deletes.homeroomTeachers.length;
  total += reg.deletes.accounts.length;
  total += reg.deletes.budayaAwards.length;
  total += reg.deletes.budayaViolations.length;
  total += reg.deletes.calendarEvents.length;
  total += reg.deletes.attendanceRecords.length;
  return total;
}

export function isStudentDeleted(
  st:
    | { id?: string; username?: string; nis?: string; nisn?: string; name?: string; kelas?: string }
    | null
    | undefined,
  delSet: Set<string>
): boolean {
  if (!st || !delSet || delSet.size === 0) return false;
  const id = st.id?.trim();
  if (id && (delSet.has(id) || delSet.has(id.toLowerCase()))) return true;

  const username = st.username?.toLowerCase().trim();
  if (username && username.length > 2 && delSet.has(username)) return true;

  const nis = st.nis?.trim();
  if (nis && nis.length > 3 && delSet.has(nis)) return true;

  const nisn = st.nisn?.trim();
  if (nisn && nisn.length > 4 && delSet.has(nisn)) return true;

  return false;
}

export function isAccountDeleted(
  acc:
    | {
        id?: string;
        username?: string;
        studentId?: string;
        role?: string;
        nis?: string;
        nisn?: string;
        name?: string;
        kelas?: string;
      }
    | null
    | undefined,
  delSet: Set<string>
): boolean {
  if (!acc || !delSet || delSet.size === 0) return false;
  if (acc.role === UserRole.MURID) {
    const studentId = acc.studentId?.trim();
    if (studentId && (delSet.has(studentId) || delSet.has(studentId.toLowerCase())))
      return true;
    const id = acc.id?.trim();
    if (id && (delSet.has(id) || delSet.has(id.toLowerCase()))) return true;
    const username = acc.username?.toLowerCase().trim();
    if (username && username.length > 2 && delSet.has(username)) return true;
    const nis = acc.nis?.trim();
    if (nis && nis.length > 3 && delSet.has(nis)) return true;
    const nisn = acc.nisn?.trim();
    if (nisn && nisn.length > 4 && delSet.has(nisn)) return true;
  }
  return false;
}



export interface BrandingAssetsPayload {
  logoAlAzharUrl?: string;
  logoYayasanUrl?: string;
  bismillahImageUrl?: string;
  bismillahText?: string;
  reportBorderImageUrl?: string;
  reportBorderStyle?: SchoolSettings['reportBorderStyle'];
  principalSignatureUrl?: string;
  coordinatorSignatureUrl?: string;
  budayaCoordinatorSignatureUrl?: string;
  updatedAt?: string;
}

export function saveBrandingFallback(settings: Partial<SchoolSettings>) {
  try {
    const existing = loadBrandingFallback();
    const payload: BrandingAssetsPayload = {
      logoAlAzharUrl: settings.logoAlAzharUrl !== undefined ? settings.logoAlAzharUrl : existing.logoAlAzharUrl,
      logoYayasanUrl: settings.logoYayasanUrl !== undefined ? settings.logoYayasanUrl : existing.logoYayasanUrl,
      bismillahImageUrl: settings.bismillahImageUrl !== undefined ? settings.bismillahImageUrl : existing.bismillahImageUrl,
      bismillahText: settings.bismillahText !== undefined ? settings.bismillahText : existing.bismillahText,
      reportBorderImageUrl: settings.reportBorderImageUrl !== undefined ? settings.reportBorderImageUrl : existing.reportBorderImageUrl,
      reportBorderStyle: settings.reportBorderStyle !== undefined ? settings.reportBorderStyle : existing.reportBorderStyle,
      principalSignatureUrl: settings.principalSignatureUrl !== undefined ? settings.principalSignatureUrl : existing.principalSignatureUrl,
      coordinatorSignatureUrl: settings.coordinatorSignatureUrl !== undefined ? settings.coordinatorSignatureUrl : existing.coordinatorSignatureUrl,
      budayaCoordinatorSignatureUrl: settings.budayaCoordinatorSignatureUrl !== undefined ? settings.budayaCoordinatorSignatureUrl : existing.budayaCoordinatorSignatureUrl,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEYS.BRANDING_ASSETS, JSON.stringify(payload));
  } catch (e) {
    console.warn('saveBrandingFallback note:', e);
  }
}

export function loadBrandingFallback(): BrandingAssetsPayload {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BRANDING_ASSETS);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('loadBrandingFallback note:', e);
  }
  return {};
}

export function mergeBrandingWithSettings(
  base: SchoolSettings,
  branding: Partial<BrandingAssetsPayload>
): SchoolSettings {
  return {
    ...base,
    logoAlAzharUrl: branding.logoAlAzharUrl || base.logoAlAzharUrl,
    logoYayasanUrl: branding.logoYayasanUrl || base.logoYayasanUrl,
    bismillahImageUrl: branding.bismillahImageUrl || base.bismillahImageUrl,
    bismillahText: branding.bismillahText || base.bismillahText,
    reportBorderImageUrl: branding.reportBorderImageUrl || base.reportBorderImageUrl,
    reportBorderStyle: branding.reportBorderStyle || base.reportBorderStyle,
    principalSignatureUrl: branding.principalSignatureUrl || base.principalSignatureUrl,
    coordinatorSignatureUrl: branding.coordinatorSignatureUrl || base.coordinatorSignatureUrl,
    budayaCoordinatorSignatureUrl: branding.budayaCoordinatorSignatureUrl || base.budayaCoordinatorSignatureUrl,
  };
}

let uniqueIdSeq = 0;
function createUniqueId(prefix: string): string {
  uniqueIdSeq = (uniqueIdSeq + 1) % 1000000;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${Date.now()}-${uniqueIdSeq}-${rand}`;
}

function sanitizeDuplicateIds<T extends { id: string }>(
  items: T[],
  fallbackPrefix: string
): T[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  return items.map((item, idx) => {
    const rawId = item?.id ? String(item.id) : `${fallbackPrefix}-${idx}`;
    if (!seen.has(rawId)) {
      seen.add(rawId);
      return item;
    }
    const fixedId = `${rawId}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    seen.add(fixedId);
    return { ...item, id: fixedId };
  });
}

export function formatPhoneToWa62(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '6281234567801';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('62')) return digits;
  return '62' + digits;
}

export function getStudentDeviceCodes(student: StudentProfile) {
  const cleanNis = student.nis.replace(/\s+/g, '');
  const numPart = student.id.replace(/\D/g, '').padStart(3, '0');
  return {
    barcode: `BC-${cleanNis}`,
    rfidUid: `RFID-A21-${student.kelas}-${numPart}`,
    fingerprintId: `FP-A21-${student.kelas}-${numPart}`,
  };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

function createBlankDailyLog(studentId: string, date: string): DailyLog {
  return {
    id: `${studentId}_${date}`,
    studentId,
    date,
    sholatWajib: {
      subuh: { done: false, time: '04:30', mode: 'Berjamaah Masjid', onTime: true },
      dzuhur: { done: false, time: '', mode: 'Berjamaah Sekolah', onTime: true },
      ashar: { done: false, time: '', mode: 'Berjamaah Sekolah', onTime: true },
      maghrib: { done: false, time: '', mode: 'Berjamaah Masjid', onTime: true },
      isya: { done: false, time: '', mode: 'Berjamaah Rumah', onTime: true },
    },
    dhuha: { done: false, rakaat: 2, time: '07:10' },
    dzikirDoa: {
      done: false,
      subuh: false,
      dzuhur: false,
      ashar: false,
      maghrib: false,
      isya: false,
      catatan: '',
    },
    tilawah: {
      done: false,
      surah: 'QS. Al-Mulk',
      ayatTerakhir: 'Ayat 1 - 10',
      jmlHalaman: 1,
    },
    puasaSunnah: {
      done: false,
      jenis: 'Tidak Puasa',
    },
    belajarMandiri: {
      done: false,
      jamBangunPagi: '04:15',
      jamTidurCepat: '21:00',
      durasiMenit: 30,
      materi: 'Bangun Pagi 04:15 WIB & Tidur Cepat 21:00 WIB',
    },
    tugasAdab: {
      done: false,
      judulTugas: 'Berbakti & Membantu Orang Tua di Rumah',
      deskripsi: '',
    },
    isBerhalangan: false,
    berhalanganNote: '',
    isSubmitted: false,
    submittedAt: undefined,
    submittedBy: undefined,
    parentVerified: false,
    teacherVerified: false,
    updatedAt: new Date().toISOString(),
    synced: true,
  };
}

function cleanAccountDisplayName(rawName: string, parentName?: string): string {
  let cleaned = (rawName || '')
    .replace(/\s*\(Murid\s*\/\s*Wali\)/gi, '')
    .trim();
  if (parentName && cleaned.endsWith(`& ${parentName}`)) {
    cleaned = cleaned.slice(0, cleaned.length - `& ${parentName}`.length).trim();
  }
  return cleaned || rawName;
}

function reconcileAllUsersAndMasterData(
  rawStudents: StudentProfile[],
  rawHomerooms: HomeroomTeacher[],
  rawAccounts: UserAccount[],
  currentSettings: SchoolSettings,
  delSet?: Set<string>
): {
  students: StudentProfile[];
  homeroomTeachers: HomeroomTeacher[];
  accounts: UserAccount[];
  newlySyncedCount: number;
} {
  let newlySyncedCount = 0;
  const defaultTerm = currentSettings.defaultTerm || 'II (Dua)';

  const effectiveDelSet =
    delSet ||
    (() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.DELETED_STUDENTS);
        return new Set<string>(raw ? JSON.parse(raw) : []);
      } catch {
        return new Set<string>();
      }
    })();

  const studentBaselineMap = new Map<string, StudentProfile>();
  (rawStudents || []).forEach((st) => {
    if (st && st.id && !isStudentDeleted(st, effectiveDelSet)) {
      studentBaselineMap.set(st.id, st);
    }
  });
  const filteredRawStudents = Array.from(studentBaselineMap.values());
  const filteredRawAccounts = (rawAccounts || []).filter((a) => !isAccountDeleted(a, effectiveDelSet));

  // 1. Determine canonical HomeroomTeachers list (respect additions, edits, and deletions)
  const validRawHomerooms = (rawHomerooms || []).filter(
    (wk) =>
      wk &&
      wk.name &&
      !wk.name.includes('Ahmad Fauzi') &&
      !wk.name.includes('Siti Nurhaliza') &&
      !wk.name.includes('Hendra Kusuma')
  );

  const homeroomMap = new Map<string, HomeroomTeacher>();
  validRawHomerooms.forEach((wk) => {
    const normKls = normalizeClassName(wk.kelas);
    const jenjang: '7' | '8' | '9' =
      wk.jenjang ||
      ((normKls.startsWith('8') ? '8' : normKls.startsWith('9') ? '9' : '7') as '7' | '8' | '9');
    homeroomMap.set(normKls, {
      ...wk,
      id: wk.id || `wk-${normKls.slice(0, 2).toLowerCase()}`,
      kelas: normKls,
      jenjang,
      nik: wk.nik || 'NIK. 04.0321',
      phone: wk.phone || '',
      username: wk.username || `wali${normKls.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    });
  });
  const nextHomerooms = Array.from(homeroomMap.values());

  const nextStudents: StudentProfile[] = filteredRawStudents.map((st) => {
    const normKelas = normalizeClassName(st.kelas);
    const wk = nextHomerooms.find((w) => w.kelas === normKelas);
    const cleanName = cleanAccountDisplayName(st.name, st.parentName);
    const cleanUsername = (
      st.username ||
      cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) ||
      st.id
    ).trim();
    return {
      ...st,
      name: cleanName,
      username: cleanUsername,
      kelas: normKelas,
      term: st.term || defaultTerm,
      parentName: st.parentName || `Wali dari ${cleanName}`,
      parentPhone: st.parentPhone || '0812-3344-5566',
      halaqah: normalizeHalaqahLabel(
        st.halaqah,
        normKelas,
        wk ? wk.name.split(',')[0] : undefined
      ),
      musyrifTahfizh: st.musyrifTahfizh || (wk ? wk.name : currentSettings.coordinatorName),
    };
  });

  const workingAccounts: UserAccount[] = filteredRawAccounts.map((acc) => {
    const normAccKelas =
      acc.kelas || acc.kelasDiampu
        ? normalizeClassName(acc.kelas || acc.kelasDiampu)
        : undefined;
    return {
      ...acc,
      name: cleanAccountDisplayName(acc.name, acc.parentName),
      kelas: normAccKelas,
      kelasDiampu: normAccKelas,
      halaqah: acc.halaqah
        ? normalizeHalaqahLabel(acc.halaqah, normAccKelas)
        : acc.halaqah,
    };
  });

  // 1. Ensure every Student in nextStudents has a 1-to-1 synchronized MURID account
  nextStudents.forEach((st) => {
    const matchIdx = workingAccounts.findIndex(
      (a) =>
        a.studentId === st.id ||
        (a.role === UserRole.MURID &&
          ((a.nisn && st.nisn && a.nisn === st.nisn) ||
            (a.nis && st.nis && a.nis === st.nis) ||
            a.username.toLowerCase() === st.username.toLowerCase() ||
            a.name.toLowerCase() === st.name.toLowerCase()))
    );

    const syncedStudentAcc: UserAccount = {
      id: matchIdx >= 0 ? workingAccounts[matchIdx].id : `usr-${st.id}`,
      name: st.name,
      username: st.username,
      password: matchIdx >= 0 ? workingAccounts[matchIdx].password : undefined,
      role: UserRole.MURID,
      studentId: st.id,
      nis: st.nis,
      nisn: st.nisn,
      kelas: st.kelas,
      kelasDiampu: st.kelas,
      term: st.term || defaultTerm,
      parentName: st.parentName,
      parentPhone: st.parentPhone,
      phone: st.parentPhone,
      halaqah: st.halaqah,
      nik: `NISN: ${st.nisn}`,
      jabatan: `Murid Kelas ${st.kelas} · ${st.halaqah || 'Santri Tahfizh'} & Orang Tua (${st.parentName})`,
      updatedAt:
        (matchIdx >= 0 ? workingAccounts[matchIdx].updatedAt : undefined) || st.updatedAt,
    };

    if (matchIdx >= 0) {
      workingAccounts[matchIdx] = syncedStudentAcc;
    } else {
      workingAccounts.push(syncedStudentAcc);
      newlySyncedCount++;
    }
  });

  // 2. Reverse check: link existing accounts or prune orphaned deleted student accounts
  const cleanedAccounts: UserAccount[] = [];
  workingAccounts.forEach((acc) => {
    if (acc.role !== UserRole.MURID) {
      cleanedAccounts.push(acc);
      return;
    }
    const hasLinkedStudent =
      acc.studentId && nextStudents.some((s) => s.id === acc.studentId);
    if (hasLinkedStudent) {
      cleanedAccounts.push(acc);
      return;
    }
    // If account had a studentId, but that student is no longer in nextStudents, this student was DELETED!
    // Do NOT resurrect the student; prune the orphaned account.
    if (acc.studentId) {
      return;
    }
    // For MURID accounts created without studentId, see if they match an existing student by username/NIS/name
    const byField = nextStudents.find(
      (s) =>
        s.username.toLowerCase() === acc.username.toLowerCase() ||
        s.name.toLowerCase() === acc.name.toLowerCase() ||
        (acc.nisn && s.nisn === acc.nisn) ||
        (acc.nis && s.nis === acc.nis)
    );
    if (byField) {
      cleanedAccounts.push({
        ...acc,
        name: byField.name,
        username: byField.username,
        studentId: byField.id,
        nis: byField.nis,
        nisn: byField.nisn,
        kelas: byField.kelas,
        kelasDiampu: byField.kelas,
        term: byField.term || defaultTerm,
        parentName: byField.parentName,
        parentPhone: byField.parentPhone,
        phone: byField.parentPhone,
        halaqah: byField.halaqah,
        nik: `NISN: ${byField.nisn}`,
        jabatan: `Murid Kelas ${byField.kelas} · ${byField.halaqah || 'Santri Tahfizh'} & Orang Tua (${byField.parentName})`,
      });
    }
  });
  workingAccounts.length = 0;
  workingAccounts.push(...cleanedAccounts);

  // 3. Ensure every HomeroomTeacher (7A Tahfizh - 9E Digital) has a synchronized GURU account
  nextHomerooms.forEach((wk) => {
    const matchIdx = workingAccounts.findIndex(
      (a) =>
        a.id === `usr-${wk.id}` ||
        a.username.toLowerCase() === wk.username.toLowerCase() ||
        (a.role === UserRole.GURU &&
          normalizeClassName(a.kelasDiampu || a.kelas) === wk.kelas &&
          a.username.toLowerCase().startsWith('wali'))
    );

    const syncedWkAcc: UserAccount = {
      id: matchIdx >= 0 ? workingAccounts[matchIdx].id : `usr-${wk.id}`,
      name: wk.name,
      username: wk.username,
      password: matchIdx >= 0 ? workingAccounts[matchIdx].password : undefined,
      role: UserRole.GURU,
      nis: wk.nik,
      kelas: wk.kelas,
      kelasDiampu: wk.kelas,
      term: defaultTerm,
      parentPhone: wk.phone,
      phone: wk.phone,
      nik: wk.nik,
      halaqah: `Halaqah ${wk.kelas}`,
      jabatan: `Wali Kelas ${wk.kelas} / Musyrif Tahfizh & Adab`,
      updatedAt:
        (matchIdx >= 0 ? workingAccounts[matchIdx].updatedAt : undefined) || wk.updatedAt,
    };

    if (matchIdx >= 0) {
      workingAccounts[matchIdx] = syncedWkAcc;
    } else {
      workingAccounts.push(syncedWkAcc);
      newlySyncedCount++;
    }
  });

  // 4. Ensure Koordinator Adab, Koordinator Budaya Sekolah, and Admin Kepala Sekolah are synced
  const coordIdx = workingAccounts.findIndex(
    (a) => a.id === 'usr-guru-1' || a.username.toLowerCase() === 'nurhadi'
  );
  if (coordIdx >= 0) {
    const normCoordKelas = normalizeClassName(
      workingAccounts[coordIdx].kelas || workingAccounts[coordIdx].kelasDiampu || '7A Tahfizh'
    );
    workingAccounts[coordIdx] = {
      ...workingAccounts[coordIdx],
      name: currentSettings.coordinatorName || workingAccounts[coordIdx].name,
      nis: currentSettings.coordinatorNik || workingAccounts[coordIdx].nis || 'NIK. 04. 0316',
      nik: currentSettings.coordinatorNik || workingAccounts[coordIdx].nik || 'NIK. 04. 0316',
      kelas: normCoordKelas,
      kelasDiampu: normCoordKelas,
      term: workingAccounts[coordIdx].term || defaultTerm,
      phone: workingAccounts[coordIdx].phone || '0812-2610-0700',
      parentPhone: workingAccounts[coordIdx].parentPhone || workingAccounts[coordIdx].phone || '0812-2610-0700',
    };
  }

  const budayaCoordIdx = workingAccounts.findIndex(
    (a) => a.id === 'usr-guru-budaya' || a.username.toLowerCase() === 'wiswaskito'
  );
  if (budayaCoordIdx >= 0) {
    const normBudayaKelas = normalizeClassName(
      workingAccounts[budayaCoordIdx].kelas ||
        workingAccounts[budayaCoordIdx].kelasDiampu ||
        '7A Tahfizh'
    );
    workingAccounts[budayaCoordIdx] = {
      ...workingAccounts[budayaCoordIdx],
      name: currentSettings.budayaCoordinatorName || workingAccounts[budayaCoordIdx].name,
      nis: currentSettings.budayaCoordinatorNik || workingAccounts[budayaCoordIdx].nis || 'NIK. 08.04.0159',
      nik: currentSettings.budayaCoordinatorNik || workingAccounts[budayaCoordIdx].nik || 'NIK. 08.04.0159',
      kelas: normBudayaKelas,
      kelasDiampu: normBudayaKelas,
      term: workingAccounts[budayaCoordIdx].term || defaultTerm,
      phone: workingAccounts[budayaCoordIdx].phone || '0812-2610-0799',
      parentPhone:
        workingAccounts[budayaCoordIdx].parentPhone ||
        workingAccounts[budayaCoordIdx].phone ||
        '0812-2610-0799',
    };
  }

  const adminIdx = workingAccounts.findIndex(
    (a) => a.id === 'usr-admin-1' || a.username.toLowerCase() === 'admin'
  );
  if (adminIdx >= 0) {
    workingAccounts[adminIdx] = {
      ...workingAccounts[adminIdx],
      name: currentSettings.principalName || workingAccounts[adminIdx].name,
      nis: currentSettings.principalNik || workingAccounts[adminIdx].nis || 'NIK. 02.03.0029',
      nik: currentSettings.principalNik || workingAccounts[adminIdx].nik || 'NIK. 02.03.0029',
      term: workingAccounts[adminIdx].term || defaultTerm,
      phone: workingAccounts[adminIdx].phone || '0811-2610-0001',
      parentPhone: workingAccounts[adminIdx].parentPhone || workingAccounts[adminIdx].phone || '0811-2610-0001',
    };
  }

  // 5. Deduplicate accounts by studentId (for murid), username, and account ID
  const dedupedAccounts: UserAccount[] = [];
  const seenStudentIds = new Set<string>();
  const seenUsernames = new Set<string>();
  const seenAccountIds = new Set<string>();

  workingAccounts.forEach((acc, idx) => {
    const unameKey = (acc.username || '').trim().toLowerCase();
    if (!unameKey) return;

    if (acc.role === UserRole.MURID && acc.studentId) {
      if (!nextStudents.some((s) => s.id === acc.studentId)) {
        return;
      }
      if (seenStudentIds.has(acc.studentId)) return;
      seenStudentIds.add(acc.studentId);
    }
    if (seenUsernames.has(unameKey)) return;
    seenUsernames.add(unameKey);

    let finalId = (acc.id || '').trim();
    if (!finalId || seenAccountIds.has(finalId)) {
      if (acc.studentId) {
        finalId = `usr-${acc.studentId}`;
      } else {
        finalId = `usr-${unameKey.replace(/[^a-zA-Z0-9_-]/g, '')}`;
      }
      if (seenAccountIds.has(finalId)) {
        finalId = `${finalId}-${idx + 1}`;
      }
    }
    seenAccountIds.add(finalId);
    dedupedAccounts.push({ ...acc, id: finalId });
  });

  return {
    students: nextStudents,
    homeroomTeachers: nextHomerooms,
    accounts: dedupedAccounts,
    newlySyncedCount,
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isOnline, simulatedOffline, setSimulatedOffline } = useOnlineStatus();

  const [accounts, setAccounts] = useState<UserAccount[]>(() => {
    try {
      const savedDel = localStorage.getItem(STORAGE_KEYS.DELETED_STUDENTS);
      const delSet = new Set<string>(savedDel ? JSON.parse(savedDel) : []);
      const saved = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
      if (saved) {
        const parsed: UserAccount[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const parsedAccounts = parsed
            .filter((acc) => !isAccountDeleted(acc, delSet))
            .map((acc) => {
              const normKelas = acc.kelas ? normalizeClassName(acc.kelas) : undefined;
              const normDiampu = acc.kelasDiampu ? normalizeClassName(acc.kelasDiampu) : undefined;
              return {
                ...acc,
                kelas: normKelas,
                kelasDiampu: normDiampu,
                halaqah: acc.halaqah ? normalizeHalaqahLabel(acc.halaqah, normKelas) : acc.halaqah,
              };
            });
          const finalDeduped: UserAccount[] = [];
          const seenInitIds = new Set<string>();
          parsedAccounts.forEach((acc, idx) => {
            let id = (acc.id || '').trim();
            if (!id || seenInitIds.has(id)) {
              id = `usr-${acc.studentId || acc.username || idx + 1}`;
              if (seenInitIds.has(id)) id = `${id}-${idx + 1}`;
            }
            seenInitIds.add(id);
            finalDeduped.push({ ...acc, id });
          });
          return finalDeduped;
        }
      }
      return [DEFAULT_ADMIN_ONLY_ACCOUNT];
    } catch {
      return [DEFAULT_ADMIN_ONLY_ACCOUNT];
    }
  });
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    try {
      const saved = localStorage.getItem('alazhar21_active_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isLoginPageOpen, setIsLoginPageOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('alazhar21_active_user');
      return !saved;
    } catch {
      return true;
    }
  });
  const [homeroomTeachers, setHomeroomTeachers] = useState<HomeroomTeacher[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HOMEROOM);
      if (saved) {
        const parsed: HomeroomTeacher[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((wk) => ({
            ...wk,
            kelas: normalizeClassName(wk.kelas),
          }));
        }
      }
      return [];
    } catch {
      return [];
    }
  });
  const [deletedStudentIds, setDeletedStudentIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DELETED_STUDENTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((id: string) => typeof id === 'string' && id.trim().length > 0);
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  const [students, setStudents] = useState<StudentProfile[]>(() => {
    try {
      const savedDel = localStorage.getItem(STORAGE_KEYS.DELETED_STUDENTS);
      const delSet = new Set<string>(savedDel ? (JSON.parse(savedDel) as string[]) : []);
      const saved = localStorage.getItem(STORAGE_KEYS.STUDENTS);
      if (saved) {
        const parsed: StudentProfile[] = JSON.parse(saved);
        const initMap = new Map(INITIAL_STUDENTS.map((s) => [s.id, s]));
        return parsed
          .filter((st) => !isStudentDeleted(st, delSet))
          .map((st) => {
            const seed = initMap.get(st.id);
            const normKls = normalizeClassName(st.kelas);
            return {
              ...st,
              kelas: normKls,
              halaqah: normalizeHalaqahLabel(st.halaqah || seed?.halaqah, normKls),
              musyrifTahfizh: st.musyrifTahfizh || seed?.musyrifTahfizh,
              targetJuz: st.targetJuz || seed?.targetJuz,
              capaianJuz: st.capaianJuz || seed?.capaianJuz,
              surahTerakhirTahfizh: st.surahTerakhirTahfizh || seed?.surahTerakhirTahfizh,
              predikatTahfizh: st.predikatTahfizh || seed?.predikatTahfizh,
            };
          });
      }
      return [];
    } catch {
      return [];
    }
  });

  const [selectedStudentIdState, setSelectedStudentIdState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('alazhar21_selected_student_id');
      if (saved) return saved;
    } catch {}
    return 'std-1';
  });
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIsoDate());

  const setSelectedStudentId = (id: string) => {
    if (currentUser?.role === UserRole.MURID) {
      const ownStudentId =
        currentUser.studentId ||
        students.find((s) => s.username.toLowerCase() === currentUser.username.toLowerCase())?.id ||
        'std-1';
      setSelectedStudentIdState(ownStudentId);
      try {
        localStorage.setItem('alazhar21_selected_student_id', ownStudentId);
      } catch {}
      return;
    }
    setSelectedStudentIdState(id);
    try {
      localStorage.setItem('alazhar21_selected_student_id', id);
    } catch {}
  };

  const selectedStudentId =
    currentUser?.role === UserRole.MURID
      ? currentUser.studentId ||
        students.find((s) => s.username.toLowerCase() === currentUser.username.toLowerCase())?.id ||
        selectedStudentIdState
      : selectedStudentIdState;
  const [focusModeEnabled, setFocusModeEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FOCUS_MODE);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [focusReferenceTime, setFocusReferenceTime] = useState<string>('20:45');
  const [dismissedFocusAlertIds, setDismissedFocusAlertIds] = useState<string[]>([]);

  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LOGS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const [examRecords, setExamRecords] = useState<StudentExamRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EXAMS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      const parsed: SchoolSettings = saved ? JSON.parse(saved) : INITIAL_SCHOOL_SETTINGS;
      const brandingFallback = loadBrandingFallback();
      return mergeBrandingWithSettings(parsed, brandingFallback);
    } catch {
      return mergeBrandingWithSettings(INITIAL_SCHOOL_SETTINGS, loadBrandingFallback());
    }
  });

  const [reportOverrides, setReportOverrides] = useState<Record<string, StudentReportOverride>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.OVERRIDES);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CALENDAR);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTIFS);
      const parsed: AppNotification[] = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? sanitizeDuplicateIds(parsed, 'notif') : [];
    } catch {
      return [];
    }
  });

  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.OFFLINE_QUEUE);
      const parsed: OfflineQueueItem[] = saved ? JSON.parse(saved) : [];
      return sanitizeDuplicateIds(parsed, 'off');
    } catch {
      return [];
    }
  });

  const [driveSyncRecords, setDriveSyncRecords] = useState<DriveSyncRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DRIVE_SYNC);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DARK_MODE) === 'true';
    } catch {
      return false;
    }
  });

  const [colorTheme, setColorTheme] = useState<ColorThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.COLOR_THEME) as ColorThemeId | null;
      return saved || 'pelangi';
    } catch {
      return 'pelangi';
    }
  });

  const [budayaAwards, setBudayaAwards] = useState<BudayaAwardRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BUDAYA_AWARDS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const [violationCodes, setViolationCodes] = useState<ViolationCodeMaster[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.VIOLATION_CODES);
      return saved ? JSON.parse(saved) : INITIAL_VIOLATION_CODES;
    } catch {
      return INITIAL_VIOLATION_CODES;
    }
  });

  const [budayaViolations, setBudayaViolations] = useState<BudayaViolationRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BUDAYA_VIOLATIONS);
      if (saved !== null) {
        const parsed: BudayaViolationRecord[] = JSON.parse(saved);
        if (Array.isArray(parsed)) return sanitizeDuplicateIds(parsed, 'vio');
      }
      return [];
    } catch {
      return [];
    }
  });

  const [uploadedFlipbooks, setUploadedFlipbooks] = useState<UploadedFlipbookDocument[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FLIPBOOKS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [attendanceRecords, setAttendanceRecords] = useState<StudentAttendanceRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ATTENDANCE);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const [waAttendanceLogs, setWaAttendanceLogs] = useState<WhatsAppAttendanceNotifLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WA_ATTENDANCE_LOGS);
      if (saved !== null) {
        const parsed: WhatsAppAttendanceNotifLog[] = JSON.parse(saved);
        if (Array.isArray(parsed)) return sanitizeDuplicateIds(parsed, 'wa-log');
      }
      return [];
    } catch {
      return [];
    }
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseSyncStatus, setFirebaseSyncStatus] = useState<
    'connected' | 'syncing' | 'offline' | 'idle' | 'error'
  >('idle');
  const [syncTransportMode, setSyncTransportMode] = useState<SyncTransportMode>(
    () => getLastSyncTransportState().mode
  );
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const pendingSyncsRef = useRef<PendingSyncRegistry>(loadPendingSyncRegistry());
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() =>
    countPendingSyncRegistry(pendingSyncsRef.current)
  );
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const firebaseDatabaseId =
    firebaseConfig.firestoreDatabaseId ||
    'ai-studio-pantauanadabibad-86fab5d8-9ae3-4258-9dbe-40042ba9fb19';
  const lastMutationAtRef = useRef<number>(0);
  const isPullingRef = useRef<boolean>(false);
  const isFlushingPendingRef = useRef<boolean>(false);
  const lastConflictNotifAtRef = useRef<number>(0);

  // Refs for latest state so pending-sync flush always accesses fresh records
  const studentsRef = useRef(students);
  studentsRef.current = students;
  const homeroomTeachersRef = useRef(homeroomTeachers);
  homeroomTeachersRef.current = homeroomTeachers;
  const accountsRef = useRef(accounts);
  accountsRef.current = accounts;
  const dailyLogsRef = useRef(dailyLogs);
  dailyLogsRef.current = dailyLogs;
  const examRecordsRef = useRef(examRecords);
  examRecordsRef.current = examRecords;
  const budayaAwardsRef = useRef(budayaAwards);
  budayaAwardsRef.current = budayaAwards;
  const budayaViolationsRef = useRef(budayaViolations);
  budayaViolationsRef.current = budayaViolations;
  const calendarEventsRef = useRef(calendarEvents);
  calendarEventsRef.current = calendarEvents;
  const attendanceRecordsRef = useRef(attendanceRecords);
  attendanceRecordsRef.current = attendanceRecords;
  const reportOverridesRef = useRef(reportOverrides);
  reportOverridesRef.current = reportOverrides;
  const schoolSettingsRef = useRef(schoolSettings);
  schoolSettingsRef.current = schoolSettings;

  const persistPendingSyncs = () => {
    try {
      localStorage.setItem(STORAGE_KEYS.PENDING_SYNCS, JSON.stringify(pendingSyncsRef.current));
    } catch {}
    setPendingSyncCount(countPendingSyncRegistry(pendingSyncsRef.current));
  };

  const queuePendingUpsert = (key: PendingEntityKey, ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const set = new Set(pendingSyncsRef.current.upserts[key]);
    ids.forEach((id) => {
      if (id) set.add(id);
    });
    pendingSyncsRef.current.upserts[key] = Array.from(set);
    // Remove from deletes if re-added
    if (key in pendingSyncsRef.current.deletes) {
      if (key === 'accounts') {
        const idSet = new Set(ids);
        pendingSyncsRef.current.deletes.accounts = pendingSyncsRef.current.deletes.accounts.filter(
          (item) => !idSet.has(item.id)
        );
      } else {
        const delKey = key as Exclude<keyof PendingSyncRegistry['deletes'], 'accounts'>;
        const idSet = new Set(ids);
        pendingSyncsRef.current.deletes[delKey] = pendingSyncsRef.current.deletes[delKey].filter(
          (id) => !idSet.has(id)
        );
      }
    }
    persistPendingSyncs();
  };

  const clearPendingUpsert = (key: PendingEntityKey, ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const prev = pendingSyncsRef.current.upserts[key];
    const next = prev.filter((id) => !idSet.has(id));
    if (next.length !== prev.length) {
      pendingSyncsRef.current.upserts[key] = next;
      persistPendingSyncs();
    }
  };

  const queuePendingDelete = (
    key: keyof PendingSyncRegistry['deletes'],
    ids: string[],
    accountItems?: Array<{ id: string; username?: string }>
  ) => {
    if (key === 'accounts' && accountItems) {
      const existingMap = new Map(
        pendingSyncsRef.current.deletes.accounts.map((x) => [x.id, x])
      );
      accountItems.forEach((x) => {
        if (x.id) existingMap.set(x.id, x);
      });
      pendingSyncsRef.current.deletes.accounts = Array.from(existingMap.values());
      const idSet = new Set(accountItems.map((x) => x.id));
      pendingSyncsRef.current.upserts.accounts = pendingSyncsRef.current.upserts.accounts.filter(
        (id) => !idSet.has(id)
      );
    } else if (key !== 'accounts' && ids.length > 0) {
      const delKey = key as Exclude<keyof PendingSyncRegistry['deletes'], 'accounts'>;
      const set = new Set(pendingSyncsRef.current.deletes[delKey]);
      ids.forEach((id) => {
        if (id) set.add(id);
      });
      pendingSyncsRef.current.deletes[delKey] = Array.from(set);
      const idSet = new Set(ids);
      pendingSyncsRef.current.upserts[delKey] = pendingSyncsRef.current.upserts[delKey].filter(
        (id) => !idSet.has(id)
      );
    }
    persistPendingSyncs();
  };

  const clearPendingDelete = (
    key: keyof PendingSyncRegistry['deletes'],
    ids: string[]
  ) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    if (key === 'accounts') {
      const prev = pendingSyncsRef.current.deletes.accounts;
      const next = prev.filter((item) => !idSet.has(item.id));
      if (next.length !== prev.length) {
        pendingSyncsRef.current.deletes.accounts = next;
        persistPendingSyncs();
      }
    } else {
      const delKey = key as Exclude<keyof PendingSyncRegistry['deletes'], 'accounts'>;
      const prev = pendingSyncsRef.current.deletes[delKey];
      const next = prev.filter((id) => !idSet.has(id));
      if (next.length !== prev.length) {
        pendingSyncsRef.current.deletes[delKey] = next;
        persistPendingSyncs();
      }
    }
  };

  const recordSyncOutcome = (ok: boolean, explicitError?: string | null, successLabel?: string) => {
    const transport = getLastSyncTransportState();
    setSyncTransportMode(transport.mode);
    if (ok) {
      setFirebaseSyncStatus('connected');
      setLastSyncError(null);
      if (successLabel) {
        const timeStr = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setLastSyncTime(`${successLabel} · ${timeStr} WIB`);
      }
    } else {
      const msg =
        explicitError ||
        transport.lastError ||
        'Gagal menyinkronkan data ke Cloud Firebase Firestore.';
      setFirebaseSyncStatus(isOnline ? 'error' : 'offline');
      setLastSyncError(msg);
    }
  };

  const markMutation = () => {
    lastMutationAtRef.current = Date.now();
  };
  const handleServerLwwConflict = (entityLabel: string, detailMessage?: string) => {
    const timeStr = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setLastSyncTime(`Konflik ${entityLabel} diselesaikan (LWW Firebase) · ${timeStr} WIB`);
    const now = Date.now();
    if (now - lastConflictNotifAtRef.current > 4000) {
      lastConflictNotifAtRef.current = now;
      const conflictNotif: AppNotification = {
        id: createUniqueId('notif-lww'),
        targetRole: 'all',
        title: `Sinkronisasi LWW: ${entityLabel} Diperbarui`,
        message:
          detailMessage ||
          `Terdeteksi perubahan bersamaan pada ${entityLabel}. Versi dengan timestamp terbaru di Firebase Firestore diprioritaskan (Last-Write-Wins) agar seluruh perangkat konsisten.`,
        type: 'info',
        createdAt: `Baru saja · ${timeStr} WIB`,
        read: false,
        senderName: 'Sistem Resolusi Konflik Firebase Firestore (LWW)',
      };
      setNotifications((prev) => [conflictNotif, ...prev.slice(0, 49)]);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(attendanceRecords));
    } catch {
      // ignore
    }
  }, [attendanceRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WA_ATTENDANCE_LOGS, JSON.stringify(waAttendanceLogs));
    } catch {
      // ignore
    }
  }, [waAttendanceLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify(budayaAwards));
    } catch {
      // ignore quota errors
    }
  }, [budayaAwards]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.VIOLATION_CODES, JSON.stringify(violationCodes));
    } catch {
      // ignore
    }
  }, [violationCodes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify(budayaViolations));
    } catch {
      // ignore
    }
  }, [budayaViolations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FLIPBOOKS, JSON.stringify(uploadedFlipbooks));
    } catch {
      // ignore quota errors
    }
  }, [uploadedFlipbooks]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.DARK_MODE, String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Sync colorful theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', colorTheme);
    try {
      localStorage.setItem(STORAGE_KEYS.COLOR_THEME, colorTheme);
    } catch {
      // ignore
    }
  }, [colorTheme]);

  // Persist to localStorage & BroadcastChannel for real-time parent-teacher sync
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('alazhar21_active_user', JSON.stringify(currentUser));
      } else {
        localStorage.removeItem('alazhar21_active_user');
      }
    } catch {
      // ignore
    }
  }, [currentUser]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    } catch {
      // ignore
    }
  }, [accounts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(homeroomTeachers));
    } catch {
      // ignore
    }
  }, [homeroomTeachers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FOCUS_MODE, String(focusModeEnabled));
    } catch {
      // ignore
    }
  }, [focusModeEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
    } catch {
      // ignore
    }
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(dailyLogs));
    } catch {
      // ignore
    }
  }, [dailyLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(examRecords));
    } catch {
      // ignore
    }
  }, [examRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(schoolSettings));
    } catch {
      // ignore
    }
  }, [schoolSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(reportOverrides));
    } catch {
      // ignore
    }
  }, [reportOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CALENDAR, JSON.stringify(calendarEvents));
    } catch {
      // ignore
    }
  }, [calendarEvents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(notifications));
    } catch {
      // ignore
    }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(offlineQueue));
    } catch {
      // ignore
    }
  }, [offlineQueue]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DRIVE_SYNC, JSON.stringify(driveSyncRecords));
    } catch {
      // ignore
    }
  }, [driveSyncRecords]);

  // Initial master data will be hydrated authoritatively from Cloud Firebase Firestore

  // Real-time cross-tab synchronization via BroadcastChannel
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('alazhar21_realtime_channel');
    channel.onmessage = (event) => {
      if (event.data?.type === 'LOG_UPDATED' && event.data.payload) {
        const incoming: DailyLog = event.data.payload;
        setDailyLogs((prev) => {
          const existing = prev.find((l) => l.id === incoming.id);
          if (!existing) return [incoming, ...prev];
          if (parseTimestampMs(incoming.updatedAt) < parseTimestampMs(existing.updatedAt)) {
            return prev;
          }
          return prev.map((l) => (l.id === incoming.id ? incoming : l));
        });
      } else if (event.data?.type === 'NOTIF_ADDED' && event.data.payload) {
        const incomingNotif: AppNotification = event.data.payload;
        setNotifications((prev) =>
          prev.some((n) => n.id === incomingNotif.id)
            ? prev
            : [incomingNotif, ...prev]
        );
      } else if (event.data?.type === 'MASTER_USERS_SYNCED' && event.data.payload) {
        const {
          students: syncedStudents,
          accounts: syncedAccounts,
          homeroomTeachers: syncedHomerooms,
        } = event.data.payload;
        if (Array.isArray(syncedStudents)) setStudents(syncedStudents);
        if (Array.isArray(syncedAccounts)) setAccounts(syncedAccounts);
        if (Array.isArray(syncedHomerooms)) setHomeroomTeachers(syncedHomerooms);
      } else if (event.data?.type === 'STUDENT_DELETED' && event.data.payload) {
        const { remainingStudents, remainingAccounts, deletedStudentIds: delIds } = event.data.payload;
        if (Array.isArray(delIds)) setDeletedStudentIds(delIds);
        if (Array.isArray(remainingStudents)) setStudents(remainingStudents);
        if (Array.isArray(remainingAccounts)) setAccounts(remainingAccounts);
      } else if (event.data?.type === 'STUDENT_UPDATED' && event.data.payload) {
        const { student, syncedAccount } = event.data.payload;
        if (student) {
          setStudents((prev) =>
            prev.map((s) => {
              if (s.id !== student.id) return s;
              return parseTimestampMs(student.updatedAt) >= parseTimestampMs(s.updatedAt)
                ? student
                : s;
            })
          );
        }
        if (syncedAccount) {
          setAccounts((prev) =>
            prev.map((a) => {
              if (a.id !== syncedAccount.id) return a;
              return parseTimestampMs(syncedAccount.updatedAt) >= parseTimestampMs(a.updatedAt)
                ? syncedAccount
                : a;
            })
          );
        }
      } else if (event.data?.type === 'OPERATIONAL_DATA_RESET' && event.data.payload) {
        const { clearDailyLogs, clearExams, clearAttendance, clearViolations, clearAwards, resetEpoch } =
          event.data.payload;
        if (resetEpoch) {
          try {
            localStorage.setItem(STORAGE_KEYS.RESET_EPOCH, String(resetEpoch));
          } catch {}
        }
        if (clearDailyLogs) {
          setDailyLogs([]);
          try {
            localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([]));
          } catch {}
        }
        if (clearExams) {
          setExamRecords([]);
          try {
            localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify([]));
          } catch {}
        }
        if (clearAttendance) {
          setAttendanceRecords([]);
          setWaAttendanceLogs([]);
          try {
            localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify([]));
            localStorage.setItem(STORAGE_KEYS.WA_ATTENDANCE_LOGS, JSON.stringify([]));
          } catch {}
        }
        if (clearViolations) {
          setBudayaViolations([]);
          try {
            localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify([]));
          } catch {}
        }
        if (clearAwards) {
          setBudayaAwards([]);
          try {
            localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify([]));
          } catch {}
        }
      } else if (event.data?.type === 'FULL_MASTER_RESET' && event.data.payload) {
        const { resetEpoch } = event.data.payload;
        if (resetEpoch) {
          try {
            localStorage.setItem(STORAGE_KEYS.RESET_EPOCH, String(resetEpoch));
            localStorage.setItem(STORAGE_KEYS.FULL_RESET_EPOCH, String(resetEpoch));
          } catch {}
        }
        setStudents([]);
        setHomeroomTeachers([]);
        setDailyLogs([]);
        setExamRecords([]);
        setAttendanceRecords([]);
        setWaAttendanceLogs([]);
        setBudayaViolations([]);
        setBudayaAwards([]);
        setCalendarEvents([]);
        setReportOverrides({});
        setDeletedStudentIds([]);
        setAccounts((prev) => {
          const admins = prev.filter(
            (a) => a.role === UserRole.ADMIN || a.id === 'usr-admin-1'
          );
          return admins.length > 0 ? admins : [DEFAULT_ADMIN_ONLY_ACCOUNT];
        });
      }
    };
    return () => channel.close();
  }, []);

  // Automatically sync pending offline items when back online
  useEffect(() => {
    if (isOnline && offlineQueue.some((q) => q.status === 'pending')) {
      const timer = setTimeout(() => {
        syncOfflineDataNow();
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [isOnline]);

  // Terapkan snapshot otoritatif dari Cloud Firebase Firestore dengan resolusi konflik Last-Write-Wins (LWW)
  const applyServerSnapshot = (
    pgData: PostgresBootstrapData,
    snapshotStartedAtMs: number = Date.now()
  ): number => {
    const hasServerData = Boolean(
      pgData.schoolSettings ||
        (pgData.students && pgData.students.length > 0) ||
        (pgData.users && pgData.users.length > 0) ||
        (pgData.homeroomTeachers && pgData.homeroomTeachers.length > 0) ||
        (pgData.dailyLogs && pgData.dailyLogs.length > 0) ||
        (pgData.examRecords && pgData.examRecords.length > 0) ||
        (pgData.budayaAwards && pgData.budayaAwards.length > 0) ||
        (pgData.budayaViolations && pgData.budayaViolations.length > 0) ||
        (pgData.calendarEvents && pgData.calendarEvents.length > 0) ||
        (pgData.studentAttendances && pgData.studentAttendances.length > 0) ||
        (pgData.reportOverrides && Object.keys(pgData.reportOverrides).length > 0)
    );

    if (!hasServerData) {
      return 0;
    }

    const pendingSnap = pendingSyncsRef.current;
    const pendingStudentUpserts = new Set(pendingSnap.upserts.students);
    const pendingTeacherUpserts = new Set(pendingSnap.upserts.homeroomTeachers);
    const pendingAccountUpserts = new Set(pendingSnap.upserts.accounts);
    const pendingLogUpserts = new Set(pendingSnap.upserts.dailyLogs);
    const pendingExamUpserts = new Set(pendingSnap.upserts.examRecords);
    const pendingAwardUpserts = new Set(pendingSnap.upserts.budayaAwards);
    const pendingViolationUpserts = new Set(pendingSnap.upserts.budayaViolations);
    const pendingCalendarUpserts = new Set(pendingSnap.upserts.calendarEvents);
    const pendingAttendanceUpserts = new Set(pendingSnap.upserts.attendanceRecords);
    const pendingOverrideUpserts = new Set(pendingSnap.upserts.reportOverrides);
    const pendingSettingsFlag = pendingSnap.upserts.settings.length > 0;

    const pendingTeacherDelSet = new Set(pendingSnap.deletes.homeroomTeachers);
    const pendingAccountDelSet = new Set(pendingSnap.deletes.accounts.map((a) => a.id));
    const pendingAwardDelSet = new Set(pendingSnap.deletes.budayaAwards);
    const pendingViolationDelSet = new Set(pendingSnap.deletes.budayaViolations);
    const pendingCalendarDelSet = new Set(pendingSnap.deletes.calendarEvents);
    const pendingAttendanceDelSet = new Set(pendingSnap.deletes.attendanceRecords);

    const delSet = new Set<string>(pendingSnap.deletes.students);
    try {
      const rawDel = localStorage.getItem(STORAGE_KEYS.DELETED_STUDENTS);
      if (rawDel) {
        (JSON.parse(rawDel) as string[]).forEach((id) => {
          if (id) delSet.add(id);
        });
      }
    } catch {}
    if (Array.isArray(pgData.schoolSettings?.deletedStudentIds)) {
      pgData.schoolSettings.deletedStudentIds.forEach((id) => {
        if (id) delSet.add(id);
      });
    }
    const mergedDelIds = Array.from(delSet);
    setDeletedStudentIds(mergedDelIds);
    try {
      localStorage.setItem(STORAGE_KEYS.DELETED_STUDENTS, JSON.stringify(mergedDelIds));
    } catch {}

    const serverOpResetEpoch = Number(pgData.schoolSettings?.lastOperationalResetEpoch || 0);
    const serverFullResetEpoch = Number(pgData.schoolSettings?.lastFullResetEpoch || 0);
    let prevOpResetEpoch = 0;
    let prevFullResetEpoch = 0;
    try {
      prevOpResetEpoch = Number(localStorage.getItem(STORAGE_KEYS.RESET_EPOCH) || 0);
      prevFullResetEpoch = Number(localStorage.getItem(STORAGE_KEYS.FULL_RESET_EPOCH) || 0);
    } catch {}

    const opResetAdvanced = serverOpResetEpoch > 0 && serverOpResetEpoch > prevOpResetEpoch;
    const fullResetAdvanced = serverFullResetEpoch > 0 && serverFullResetEpoch > prevFullResetEpoch;
    const filterByResetEpoch = <T extends { updatedAt?: string }>(items: T[], epochMs: number): T[] => {
      if (!epochMs) return items;
      return items.filter((item) => parseTimestampMs(item?.updatedAt) > epochMs);
    };

    if (pgData.schoolSettings) {
      const serverSettings = mergeBrandingWithSettings(
        pgData.schoolSettings,
        loadBrandingFallback()
      );
      setSchoolSettings((prevSettings) => {
        const localIsNewerInFlight =
          pendingSettingsFlag || parseTimestampMs(prevSettings.updatedAt) > snapshotStartedAtMs;
        const winner = localIsNewerInFlight
          ? resolveLwwRecord(prevSettings, serverSettings).record
          : parseTimestampMs(prevSettings.updatedAt) > parseTimestampMs(serverSettings.updatedAt)
          ? prevSettings
          : serverSettings;
        const finalSettings: SchoolSettings = {
          ...winner,
          deletedStudentIds: mergedDelIds,
        };
        saveBrandingFallback(finalSettings);
        try {
          localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(finalSettings));
        } catch {}
        if (finalSettings.lastOperationalResetEpoch) {
          try {
            localStorage.setItem(
              STORAGE_KEYS.RESET_EPOCH,
              String(finalSettings.lastOperationalResetEpoch)
            );
          } catch {}
        }
        if (finalSettings.lastFullResetEpoch) {
          try {
            localStorage.setItem(
              STORAGE_KEYS.FULL_RESET_EPOCH,
              String(finalSettings.lastFullResetEpoch)
            );
          } catch {}
        }
        return finalSettings;
      });
    }

    const serverStudents: StudentProfile[] = (pgData.students || [])
      .filter((s) => !isStudentDeleted(s, delSet))
      .map((s) => ({
        ...s,
        kelas: normalizeClassName(s.kelas),
      }));
    setStudents((prevStudents) => {
      const baseLocal = fullResetAdvanced
        ? filterByResetEpoch(prevStudents, serverFullResetEpoch)
        : prevStudents;
      const { merged } = mergeArraysWithLww({
        localItems: baseLocal.filter((s) => !isStudentDeleted(s, delSet)),
        serverItems: serverStudents,
        getId: (s) => s.id,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (s) => pendingStudentUpserts.has(s.id),
        deletedIds: delSet,
      });
      try {
        localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(merged));
      } catch {}
      setSelectedStudentIdState((prevSelected) => {
        if (merged.length === 0) return prevSelected;
        if (merged.some((s) => s.id === prevSelected)) return prevSelected;
        const fallbackId = merged[0].id;
        try {
          localStorage.setItem('alazhar21_selected_student_id', fallbackId);
        } catch {}
        return fallbackId;
      });
      return merged;
    });

    const serverHomerooms: HomeroomTeacher[] = (pgData.homeroomTeachers || [])
      .filter((w) => !pendingTeacherDelSet.has(w.id))
      .map((w) => ({
        ...w,
        kelas: normalizeClassName(w.kelas),
      }));
    const hasCloudTeachers =
      serverHomerooms.length > 0 || Boolean(pgData.homeroomTeachersInitialized);
    setHomeroomTeachers((prevHomerooms) => {
      const baseLocal = fullResetAdvanced
        ? filterByResetEpoch(prevHomerooms, serverFullResetEpoch)
        : prevHomerooms;
      const localActive = baseLocal.filter((w) => !pendingTeacherDelSet.has(w.id));
      if (!hasCloudTeachers && localActive.length > 0) {
        queuePendingUpsert(
          'homeroomTeachers',
          localActive.map((w) => w.id)
        );
        return localActive;
      }
      const { merged } = mergeArraysWithLww({
        localItems: localActive,
        serverItems: serverHomerooms,
        getId: (w) => w.id,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (w) => pendingTeacherUpserts.has(w.id),
        deletedIds: pendingTeacherDelSet,
      });
      try {
        localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(merged));
      } catch {}
      return merged;
    });

    const combinedAccountDelSet = new Set<string>([...delSet, ...pendingAccountDelSet]);
    const serverAccounts: UserAccount[] = (pgData.users || [])
      .map((u: any) => ({
        ...u,
        id: String(u.uid || u.id),
        kelas: u.kelas ? normalizeClassName(u.kelas) : undefined,
        kelasDiampu: u.kelasDiampu ? normalizeClassName(u.kelasDiampu) : undefined,
      }))
      .filter((u) => !isAccountDeleted(u, delSet) && !pendingAccountDelSet.has(u.id));
    setAccounts((prevAccounts) => {
      const baseLocal = fullResetAdvanced
        ? prevAccounts.filter(
            (u) =>
              u.role === UserRole.ADMIN ||
              u.id === 'usr-admin-1' ||
              parseTimestampMs(u.updatedAt) > serverFullResetEpoch
          )
        : prevAccounts;
      const { merged } = mergeArraysWithLww({
        localItems: baseLocal.filter(
          (u) => !isAccountDeleted(u, delSet) && !pendingAccountDelSet.has(u.id)
        ),
        serverItems: serverAccounts,
        getId: (u) => u.id,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (u) => pendingAccountUpserts.has(u.id),
        deletedIds: combinedAccountDelSet,
      });
      try {
        localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(merged));
      } catch {}
      setCurrentUser((prevCur) => {
        if (!prevCur) return prevCur;
        if (prevCur.id.startsWith('usr-fb-')) return prevCur;
        const updatedCur = merged.find(
          (u) =>
            u.id === prevCur.id ||
            (u.username &&
              prevCur.username &&
              u.username.toLowerCase() === prevCur.username.toLowerCase())
        );
        if (updatedCur) {
          const chosen = resolveLwwRecord(prevCur, updatedCur).record;
          try {
            localStorage.setItem('alazhar21_active_user', JSON.stringify(chosen));
          } catch {}
          return chosen;
        }
        if (merged.length > 0) {
          try {
            localStorage.removeItem('alazhar21_active_user');
          } catch {}
          return null;
        }
        return prevCur;
      });
      return merged;
    });

    const effectiveOpResetMs = Math.max(serverOpResetEpoch, serverFullResetEpoch);
    const serverLogs = Array.isArray(pgData.dailyLogs) ? pgData.dailyLogs : [];
    let lwwSupabaseWins = 0;
    setDailyLogs((prevLogs) => {
      const baseLocal =
        opResetAdvanced || fullResetAdvanced
          ? filterByResetEpoch(prevLogs, effectiveOpResetMs)
          : prevLogs;
      const { merged, supabaseWonCount } = mergeArraysWithLww({
        localItems: baseLocal,
        serverItems: serverLogs,
        getId: (l) => l.id,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (l) => !l.synced || pendingLogUpserts.has(l.id),
      });
      lwwSupabaseWins += supabaseWonCount;
      try {
        localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(merged));
      } catch {}
      return merged;
    });

    if (lwwSupabaseWins > 0) {
      handleServerLwwConflict(
        'Checklist Harian',
        `${lwwSupabaseWins} catatan offline kalah timestamp dibandingkan pembaruan lebih baru di Firebase Firestore (Last-Write-Wins).`
      );
    }

    const serverExams = Array.isArray(pgData.examRecords) ? pgData.examRecords : [];
    setExamRecords((prevExams) => {
      const baseLocal =
        opResetAdvanced || fullResetAdvanced
          ? filterByResetEpoch(prevExams, effectiveOpResetMs)
          : prevExams;
      const { merged } = mergeArraysWithLww({
        localItems: baseLocal,
        serverItems: serverExams,
        getId: (e) => e.studentId,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (e) => pendingExamUpserts.has(e.studentId),
      });
      try {
        localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(merged));
      } catch {}
      return merged;
    });

    const serverAwards = (Array.isArray(pgData.budayaAwards) ? pgData.budayaAwards : []).filter(
      (a) => !pendingAwardDelSet.has(a.id)
    );
    setBudayaAwards((prevAwards) => {
      const baseLocal =
        opResetAdvanced || fullResetAdvanced
          ? filterByResetEpoch(prevAwards, effectiveOpResetMs)
          : prevAwards;
      const { merged } = mergeArraysWithLww({
        localItems: baseLocal.filter((a) => !pendingAwardDelSet.has(a.id)),
        serverItems: serverAwards,
        getId: (a) => a.id,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (a) => pendingAwardUpserts.has(a.id),
        deletedIds: pendingAwardDelSet,
      });
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify(merged));
      } catch {}
      return merged;
    });

    const serverViolations = (
      Array.isArray(pgData.budayaViolations) ? pgData.budayaViolations : []
    ).filter((v) => !pendingViolationDelSet.has(v.id));
    setBudayaViolations((prevViolations) => {
      const baseLocal =
        opResetAdvanced || fullResetAdvanced
          ? filterByResetEpoch(prevViolations, effectiveOpResetMs)
          : prevViolations;
      const { merged } = mergeArraysWithLww({
        localItems: baseLocal.filter((v) => !pendingViolationDelSet.has(v.id)),
        serverItems: serverViolations,
        getId: (v) => v.id,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (v) => pendingViolationUpserts.has(v.id),
        deletedIds: pendingViolationDelSet,
      });
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify(merged));
      } catch {}
      return merged;
    });

    const serverCalendar = (
      Array.isArray(pgData.calendarEvents) ? pgData.calendarEvents : []
    ).filter((c) => !pendingCalendarDelSet.has(c.id));
    setCalendarEvents((prevCalendar) => {
      const baseLocal = fullResetAdvanced
        ? filterByResetEpoch(prevCalendar, serverFullResetEpoch)
        : prevCalendar;
      const { merged } = mergeArraysWithLww({
        localItems: baseLocal.filter((c) => !pendingCalendarDelSet.has(c.id)),
        serverItems: serverCalendar,
        getId: (c) => c.id,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (c) => pendingCalendarUpserts.has(c.id),
        deletedIds: pendingCalendarDelSet,
      });
      try {
        localStorage.setItem(STORAGE_KEYS.CALENDAR, JSON.stringify(merged));
      } catch {}
      return merged;
    });

    const serverAttendance = (
      Array.isArray(pgData.studentAttendances) ? pgData.studentAttendances : []
    ).filter((att) => !pendingAttendanceDelSet.has(att.id));
    setAttendanceRecords((prevAttendance) => {
      const baseLocal =
        opResetAdvanced || fullResetAdvanced
          ? filterByResetEpoch(prevAttendance, effectiveOpResetMs)
          : prevAttendance;
      const { merged } = mergeArraysWithLww({
        localItems: baseLocal.filter((att) => !pendingAttendanceDelSet.has(att.id)),
        serverItems: serverAttendance,
        getId: (att) => att.id,
        snapshotStartedAtMs,
        isLocalUnsyncedPending: (att) => pendingAttendanceUpserts.has(att.id),
        deletedIds: pendingAttendanceDelSet,
      });
      // Combine concurrent per-session scans when both local & server have sessions on same date
      const serverAttMap = new Map(serverAttendance.map((att) => [att.id, att]));
      const sessionMerged = merged.map((att) => {
        const srv = serverAttMap.get(att.id);
        if (!srv || srv === att) return att;
        const localIsNewer = parseTimestampMs(att.updatedAt) >= parseTimestampMs(srv.updatedAt);
        return {
          ...srv,
          ...att,
          kedatangan: localIsNewer ? (att.kedatangan || srv.kedatangan) : (srv.kedatangan || att.kedatangan),
          sholatDzuhur: localIsNewer ? (att.sholatDzuhur || srv.sholatDzuhur) : (srv.sholatDzuhur || att.sholatDzuhur),
          sholatAshar: localIsNewer ? (att.sholatAshar || srv.sholatAshar) : (srv.sholatAshar || att.sholatAshar),
          kepulangan: localIsNewer ? (att.kepulangan || srv.kepulangan) : (srv.kepulangan || att.kepulangan),
        };
      });
      try {
        localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(sessionMerged));
      } catch {}
      if (opResetAdvanced || fullResetAdvanced || sessionMerged.length === 0) {
        setWaAttendanceLogs((prevWa) => {
          const nextWa = sessionMerged.length === 0 ? [] : prevWa;
          try {
            localStorage.setItem(STORAGE_KEYS.WA_ATTENDANCE_LOGS, JSON.stringify(nextWa));
          } catch {}
          return nextWa;
        });
      }
      return sessionMerged;
    });

    const serverOverrides =
      pgData.reportOverrides && typeof pgData.reportOverrides === 'object'
        ? pgData.reportOverrides
        : {};
    const hasCloudOverrides =
      Object.keys(serverOverrides).length > 0 || Boolean(pgData.reportOverridesInitialized);
    setReportOverrides((prevOverrides) => {
      const baseOverrides = fullResetAdvanced ? {} : prevOverrides;
      if (!hasCloudOverrides && Object.keys(baseOverrides).length > 0) {
        queuePendingUpsert('reportOverrides', Object.keys(baseOverrides));
        return baseOverrides;
      }
      const nextOverrides: Record<string, StudentReportOverride> = {};
      for (const [sid, srvOv] of Object.entries(serverOverrides)) {
        const localOv = baseOverrides[sid];
        if (
          localOv &&
          (pendingOverrideUpserts.has(sid) || parseTimestampMs(localOv.updatedAt) > snapshotStartedAtMs)
        ) {
          nextOverrides[sid] = resolveLwwRecord(localOv, srvOv).record;
        } else {
          nextOverrides[sid] = srvOv;
        }
      }
      for (const [sid, localOv] of Object.entries(baseOverrides)) {
        if (
          !nextOverrides[sid] &&
          (pendingOverrideUpserts.has(sid) || parseTimestampMs(localOv?.updatedAt) > snapshotStartedAtMs)
        ) {
          nextOverrides[sid] = localOv;
        }
      }
      try {
        localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(nextOverrides));
      } catch {}
      return nextOverrides;
    });

    return (
      serverStudents.length +
      serverAccounts.length +
      serverHomerooms.length +
      serverLogs.length +
      serverExams.length +
      serverAwards.length +
      serverViolations.length +
      serverCalendar.length +
      serverAttendance.length
    );
  };

  // Flush seluruh antrean perubahan lokal yang belum tersimpan ke Firebase Firestore
  const flushPendingSyncs = async (): Promise<{
    success: boolean;
    syncedCount: number;
    error?: string;
  }> => {
    if (!isOnline) {
      return {
        success: false,
        syncedCount: 0,
        error: 'Perangkat sedang offline.',
      };
    }
    if (isFlushingPendingRef.current) {
      return { success: true, syncedCount: 0 };
    }
    const reg = pendingSyncsRef.current;
    if (countPendingSyncRegistry(reg) === 0) {
      return { success: true, syncedCount: 0 };
    }

    isFlushingPendingRef.current = true;
    let syncedCount = 0;
    let firstError: string | undefined;

    try {
      // 1. Upserts
      if (reg.upserts.settings.length > 0) {
        const res = await syncSettingsLww(schoolSettingsRef.current);
        if (res.ok) {
          clearPendingUpsert('settings', reg.upserts.settings);
          syncedCount++;
        } else {
          firstError = firstError || res.error;
        }
      }

      if (reg.upserts.students.length > 0) {
        const pendingSet = new Set(reg.upserts.students);
        const items = studentsRef.current.filter((s) => pendingSet.has(s.id));
        if (items.length > 0) {
          const res = await bulkSyncStudentsLww(items);
          if (res.ok) {
            clearPendingUpsert('students', items.map((s) => s.id));
            syncedCount += items.length;
          } else {
            firstError = firstError || res.error;
          }
        } else {
          clearPendingUpsert('students', reg.upserts.students);
        }
      }

      if (reg.upserts.homeroomTeachers.length > 0) {
        const pendingSet = new Set(reg.upserts.homeroomTeachers);
        const items = homeroomTeachersRef.current.filter((w) => pendingSet.has(w.id));
        if (items.length > 0) {
          const res = await bulkSyncTeachersLww(items);
          if (res.ok) {
            clearPendingUpsert('homeroomTeachers', items.map((w) => w.id));
            syncedCount += items.length;
          } else {
            firstError = firstError || res.error;
          }
        } else {
          clearPendingUpsert('homeroomTeachers', reg.upserts.homeroomTeachers);
        }
      }

      if (reg.upserts.accounts.length > 0) {
        const pendingSet = new Set(reg.upserts.accounts);
        const items = accountsRef.current.filter((a) => pendingSet.has(a.id));
        if (items.length > 0) {
          const res = await syncUsersLww(items);
          if (res.ok) {
            clearPendingUpsert('accounts', items.map((a) => a.id));
            syncedCount += items.length;
          } else {
            firstError = firstError || res.error;
          }
        } else {
          clearPendingUpsert('accounts', reg.upserts.accounts);
        }
      }

      if (reg.upserts.dailyLogs.length > 0) {
        const pendingSet = new Set(reg.upserts.dailyLogs);
        const items = dailyLogsRef.current.filter((l) => pendingSet.has(l.id));
        if (items.length > 0) {
          const res = await bulkSyncDailyLogsLww(items);
          if (res.ok) {
            clearPendingUpsert('dailyLogs', items.map((l) => l.id));
            syncedCount += items.length;
          } else {
            firstError = firstError || res.error;
          }
        } else {
          clearPendingUpsert('dailyLogs', reg.upserts.dailyLogs);
        }
      }

      if (reg.upserts.examRecords.length > 0) {
        const pendingSet = new Set(reg.upserts.examRecords);
        const items = examRecordsRef.current.filter((e) => pendingSet.has(e.studentId));
        if (items.length > 0) {
          const results = await Promise.all(items.map((e) => syncExamRecordLww(e)));
          const okIds = items.filter((_, i) => results[i]?.ok).map((e) => e.studentId);
          clearPendingUpsert('examRecords', okIds);
          syncedCount += okIds.length;
          const bad = results.find((r) => !r.ok);
          if (bad) firstError = firstError || bad.error;
        } else {
          clearPendingUpsert('examRecords', reg.upserts.examRecords);
        }
      }

      if (reg.upserts.budayaAwards.length > 0) {
        const pendingSet = new Set(reg.upserts.budayaAwards);
        const items = budayaAwardsRef.current.filter((a) => pendingSet.has(a.id));
        if (items.length > 0) {
          const results = await Promise.all(items.map((a) => syncAwardLww(a)));
          const okIds = items.filter((_, i) => results[i]?.ok).map((a) => a.id);
          clearPendingUpsert('budayaAwards', okIds);
          syncedCount += okIds.length;
          const bad = results.find((r) => !r.ok);
          if (bad) firstError = firstError || bad.error;
        } else {
          clearPendingUpsert('budayaAwards', reg.upserts.budayaAwards);
        }
      }

      if (reg.upserts.budayaViolations.length > 0) {
        const pendingSet = new Set(reg.upserts.budayaViolations);
        const items = budayaViolationsRef.current.filter((v) => pendingSet.has(v.id));
        if (items.length > 0) {
          const results = await Promise.all(items.map((v) => syncViolationLww(v)));
          const okIds = items.filter((_, i) => results[i]?.ok).map((v) => v.id);
          clearPendingUpsert('budayaViolations', okIds);
          syncedCount += okIds.length;
          const bad = results.find((r) => !r.ok);
          if (bad) firstError = firstError || bad.error;
        } else {
          clearPendingUpsert('budayaViolations', reg.upserts.budayaViolations);
        }
      }

      if (reg.upserts.calendarEvents.length > 0) {
        const pendingSet = new Set(reg.upserts.calendarEvents);
        const items = calendarEventsRef.current.filter((c) => pendingSet.has(c.id));
        if (items.length > 0) {
          const results = await Promise.all(items.map((c) => syncCalendarLww(c)));
          const okIds = items.filter((_, i) => results[i]?.ok).map((c) => c.id);
          clearPendingUpsert('calendarEvents', okIds);
          syncedCount += okIds.length;
          const bad = results.find((r) => !r.ok);
          if (bad) firstError = firstError || bad.error;
        } else {
          clearPendingUpsert('calendarEvents', reg.upserts.calendarEvents);
        }
      }

      if (reg.upserts.attendanceRecords.length > 0) {
        const pendingSet = new Set(reg.upserts.attendanceRecords);
        const items = attendanceRecordsRef.current.filter((att) => pendingSet.has(att.id));
        if (items.length > 0) {
          const results = await Promise.all(items.map((att) => syncAttendanceLww(att)));
          const okIds = items.filter((_, i) => results[i]?.ok).map((att) => att.id);
          clearPendingUpsert('attendanceRecords', okIds);
          syncedCount += okIds.length;
          const bad = results.find((r) => !r.ok);
          if (bad) firstError = firstError || bad.error;
        } else {
          clearPendingUpsert('attendanceRecords', reg.upserts.attendanceRecords);
        }
      }

      if (reg.upserts.reportOverrides.length > 0) {
        const ids = [...reg.upserts.reportOverrides];
        const results = await Promise.all(
          ids.map((sid) => {
            const ov = reportOverridesRef.current[sid];
            return ov ? syncReportOverrideLww(sid, ov) : Promise.resolve({ ok: true as const });
          })
        );
        const okIds = ids.filter((_, i) => results[i]?.ok);
        clearPendingUpsert('reportOverrides', okIds);
        syncedCount += okIds.length;
        const bad = results.find((r) => !r.ok);
        if (bad && 'error' in bad) firstError = firstError || bad.error;
      }

      // 2. Deletes
      if (reg.deletes.students.length > 0) {
        const ids = [...reg.deletes.students];
        const results = await Promise.all(ids.map((id) => deleteStudentFromPostgres(id)));
        const okIds = ids.filter((_, i) => results[i]);
        clearPendingDelete('students', okIds);
        syncedCount += okIds.length;
        if (okIds.length < ids.length) {
          firstError = firstError || getLastSyncTransportState().lastError || 'Gagal hapus siswa di Firebase Firestore';
        }
      }

      if (reg.deletes.homeroomTeachers.length > 0) {
        const ids = [...reg.deletes.homeroomTeachers];
        const results = await Promise.all(ids.map((id) => deleteTeacherFromPostgres(id)));
        const okIds = ids.filter((_, i) => results[i]);
        clearPendingDelete('homeroomTeachers', okIds);
        syncedCount += okIds.length;
        if (okIds.length < ids.length) {
          firstError = firstError || getLastSyncTransportState().lastError || 'Gagal hapus wali kelas di Firebase Firestore';
        }
      }

      if (reg.deletes.accounts.length > 0) {
        const items = [...reg.deletes.accounts];
        const results = await Promise.all(
          items.map((item) => deleteUserFromPostgres(item.id, item.username))
        );
        const okIds = items.filter((_, i) => results[i]).map((x) => x.id);
        clearPendingDelete('accounts', okIds);
        syncedCount += okIds.length;
        if (okIds.length < items.length) {
          firstError = firstError || getLastSyncTransportState().lastError || 'Gagal hapus akun user di Firebase Firestore';
        }
      }

      if (reg.deletes.budayaAwards.length > 0) {
        const ids = [...reg.deletes.budayaAwards];
        const results = await Promise.all(ids.map((id) => deleteAwardFromPostgres(id)));
        const okIds = ids.filter((_, i) => results[i]);
        clearPendingDelete('budayaAwards', okIds);
        syncedCount += okIds.length;
      }

      if (reg.deletes.budayaViolations.length > 0) {
        const ids = [...reg.deletes.budayaViolations];
        const results = await Promise.all(ids.map((id) => deleteViolationFromPostgres(id)));
        const okIds = ids.filter((_, i) => results[i]);
        clearPendingDelete('budayaViolations', okIds);
        syncedCount += okIds.length;
      }

      if (reg.deletes.calendarEvents.length > 0) {
        const ids = [...reg.deletes.calendarEvents];
        const results = await Promise.all(ids.map((id) => deleteCalendarFromPostgres(id)));
        const okIds = ids.filter((_, i) => results[i]);
        clearPendingDelete('calendarEvents', okIds);
        syncedCount += okIds.length;
      }

      if (reg.deletes.attendanceRecords.length > 0) {
        const ids = [...reg.deletes.attendanceRecords];
        const results = await Promise.all(ids.map((id) => deleteAttendanceFromPostgres(id)));
        const okIds = ids.filter((_, i) => results[i]);
        clearPendingDelete('attendanceRecords', okIds);
        syncedCount += okIds.length;
      }

      const remaining = countPendingSyncRegistry(pendingSyncsRef.current);
      const ok = remaining === 0 && !firstError;
      recordSyncOutcome(
        ok,
        firstError,
        syncedCount > 0 ? `${syncedCount} perubahan tersinkron ke Firebase Firestore` : undefined
      );
      return { success: ok, syncedCount, error: firstError };
    } finally {
      isFlushingPendingRef.current = false;
    }
  };

  // Sinkronkan status login Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
    });
    return () => unsubscribe();
  }, []);

  // Hidrasi awal langsung dari Cloud Firebase Firestore
  useEffect(() => {
    setFirebaseSyncStatus(isOnline ? 'syncing' : 'offline');
    const startedAt = Date.now();
    fetchBootstrapFromPostgres()
      .then(async (pgData) => {
        const transport = getLastSyncTransportState();
        setSyncTransportMode(transport.mode);
        if (pgData) {
          applyServerSnapshot(pgData, startedAt);
          if (countPendingSyncRegistry(pendingSyncsRef.current) > 0) {
            await flushPendingSyncs();
          } else {
            recordSyncOutcome(true, undefined, 'Tersinkron Firebase');
          }
        } else {
          recordSyncOutcome(false, transport.lastError || undefined);
        }
      })
      .catch((err) => {
        console.warn('Initial Firebase bootstrap note:', err);
        recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Polling & focus auto-sync agar perubahan di browser/device lain otomatis tersinkron
  useEffect(() => {
    if (!isOnline) {
      setFirebaseSyncStatus('offline');
      return;
    }

    const runBackgroundPull = async () => {
      if (isPullingRef.current) return;
      if (Date.now() - lastMutationAtRef.current < 3500) return;
      isPullingRef.current = true;
      const startedAt = Date.now();
      try {
        const pgData = await fetchBootstrapFromPostgres();
        const transport = getLastSyncTransportState();
        setSyncTransportMode(transport.mode);
        if (pgData && Date.now() - lastMutationAtRef.current >= 3500) {
          applyServerSnapshot(pgData, startedAt);
          if (countPendingSyncRegistry(pendingSyncsRef.current) > 0) {
            await flushPendingSyncs();
          } else {
            recordSyncOutcome(true, undefined, 'Auto-sync Firebase');
          }
        } else if (!pgData) {
          recordSyncOutcome(false, transport.lastError || undefined);
        }
      } catch (err: any) {
        recordSyncOutcome(false, err?.message || undefined);
      } finally {
        isPullingRef.current = false;
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runBackgroundPull();
      }
    }, 10000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void runBackgroundPull();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  // Pull / download all master data from Cloud Firebase Firestore
  const pullAllDataFromFirestore = async (): Promise<{
    success: boolean;
    count: number;
    error?: string;
  }> => {
    if (!isOnline) {
      return {
        success: false,
        count: 0,
        error: 'Koneksi offline. Mohon hubungkan perangkat ke internet untuk mengambil data.',
      };
    }

    setFirebaseSyncStatus('syncing');
    const startedAt = Date.now();
    try {
      const pgData = await fetchBootstrapFromPostgres();
      const transport = getLastSyncTransportState();
      setSyncTransportMode(transport.mode);
      if (!pgData) {
        const errMsg = transport.lastError || 'Gagal terhubung ke Cloud Firebase Firestore.';
        recordSyncOutcome(false, errMsg);
        return {
          success: false,
          count: 0,
          error: errMsg,
        };
      }

      const totalCount = applyServerSnapshot(pgData, startedAt);
      if (countPendingSyncRegistry(pendingSyncsRef.current) > 0) {
        await flushPendingSyncs();
      } else {
        recordSyncOutcome(true, undefined, 'Tersinkron Firebase');
      }
      return { success: true, count: totalCount };
    } catch (err) {
      console.warn('pullAllDataFromFirestore note:', err);
      const errMsg = err instanceof Error ? err.message : String(err);
      recordSyncOutcome(false, errMsg);
      return {
        success: false,
        count: 0,
        error: errMsg,
      };
    }
  };

  const loginWithAccount = (accountId: string) => {
    const found = accounts.find((a) => a.id === accountId);
    if (found) {
      setCurrentUser(found);
      setIsLoginPageOpen(false);
      if (found.studentId) {
        setSelectedStudentId(found.studentId);
      } else if (found.kelasDiampu) {
        const studentInClass = students.find((s) => s.kelas === found.kelasDiampu);
        if (studentInClass) setSelectedStudentId(studentInClass.id);
      }
    }
  };

  const loginWithCredentials = (
    usernameInput: string,
    passwordInput?: string
  ): { success: boolean; message: string; user?: UserAccount } => {
    const clean = usernameInput.trim().toLowerCase();
    const cleanDigits = clean.replace(/[^0-9]/g, '');
    if (!clean) {
      return {
        success: false,
        message: 'Mohon masukkan Username, NIS/NISN, atau pilih akun.',
      };
    }

    const matchedAccount =
      accounts.find((a) => {
        const uLower = (a.username || '').toLowerCase();
        const nisLower = (a.nis || '').toLowerCase();
        const nisDigits = (a.nis || '').replace(/[^0-9]/g, '');
        const uDigits = (a.username || '').replace(/[^0-9]/g, '');

        if (uLower === clean || a.id.toLowerCase() === clean) return true;
        if (nisLower === clean) return true;
        if (cleanDigits.length >= 4 && (nisDigits === cleanDigits || uDigits === cleanDigits)) return true;
        if (a.name.toLowerCase().includes(clean)) return true;
        if (a.nik && a.nik.toLowerCase().includes(clean)) return true;
        if ((clean === 'murid' || clean === 'siswa' || clean === 'ortu') && a.role === UserRole.MURID) return true;
        if (
          (clean === 'pelanggaran' || clean === 'tatatertib' || clean === 'bk' || clean === 'gurubk' || clean === 'disiplin' || clean === 'gurupelanggaran') &&
          (a.username === 'gurupelanggaran' || a.id === 'usr-guru-pelanggaran')
        )
          return true;
        if (
          (clean === 'prestasi' || clean === 'lomba' || clean === 'kesiswaan' || clean === 'penghargaan' || clean === 'guruprestasi') &&
          (a.username === 'guruprestasi' || a.id === 'usr-guru-prestasi')
        )
          return true;
        if (
          (clean === 'ujiansholat' || clean === 'sholat' || clean === 'pai' || clean === 'gurupai' || clean === 'ujian' || clean === 'guruibadah') &&
          (a.username === 'guruibadah' || a.id === 'usr-guru-ibadah')
        )
          return true;
        if (
          (clean === 'absen' || clean === 'absensi' || clean === 'piket' || clean === 'presensi' || clean === 'gurupiket') &&
          (a.username === 'gurupiket' || a.id === 'usr-guru-absen')
        )
          return true;
        if ((clean === 'adab' || clean === 'guruadab') && (a.username === 'guruadab' || a.id === 'usr-guru-adab')) return true;
        if ((clean === 'budaya' || clean === 'wiswaskito') && (a.username === 'wiswaskito' || a.id === 'usr-guru-budaya')) return true;
        if ((clean === 'guru' || clean === 'koordinator' || clean === 'walikelas') && a.username === 'nurhadi') return true;
        if ((clean === 'admin' || clean === 'kepsek') && a.role === UserRole.ADMIN) return true;

        return false;
      }) ||
      (() => {
        const matchedStudent = students.find((s) => {
          const sNisLower = (s.nis || '').toLowerCase();
          const sNisDigits = (s.nis || '').replace(/[^0-9]/g, '');
          const sNisn = (s.nisn || '').toLowerCase();
          const sUname = (s.username || '').toLowerCase();
          return (
            sNisLower === clean ||
            sNisn === clean ||
            sUname === clean ||
            (cleanDigits.length >= 4 && sNisDigits === cleanDigits) ||
            s.name.toLowerCase().includes(clean)
          );
        });
        if (matchedStudent) {
          return (
            accounts.find((a) => a.studentId === matchedStudent.id) || {
              id: `usr-dyn-${matchedStudent.id}`,
              name: `${matchedStudent.name} (Murid / Wali)`,
              username: matchedStudent.username,
              role: UserRole.MURID,
              studentId: matchedStudent.id,
              jabatan: `Murid Kelas ${matchedStudent.kelas} & Orang Tua`,
            }
          );
        }
        return undefined;
      })();

    if (!matchedAccount) {
      return {
        success: false,
        message: `Akun "${usernameInput}" tidak ditemukan. Gunakan NIS siswa atau pilih akun yang terdaftar.`,
      };
    }

    // Password validation if password is entered and account has a password
    if (passwordInput && passwordInput.trim() !== '' && matchedAccount.password) {
      const pClean = passwordInput.trim();
      const accPwd = matchedAccount.password.trim();
      const pDigits = pClean.replace(/[^0-9]/g, '');
      const accDigits = accPwd.replace(/[^0-9]/g, '');
      const isMatch = pClean === accPwd || (pDigits.length >= 4 && pDigits === accDigits);
      if (!isMatch) {
        return {
          success: false,
          message: 'Kata sandi tidak sesuai. Silakan gunakan NIS Anda sebagai kata sandi.',
        };
      }
    }

    setCurrentUser(matchedAccount);
    setIsLoginPageOpen(false);
    if (matchedAccount.studentId) {
      setSelectedStudentId(matchedAccount.studentId);
    } else if (matchedAccount.kelasDiampu) {
      const studentInClass = students.find((s) => s.kelas === matchedAccount.kelasDiampu);
      if (studentInClass) setSelectedStudentId(studentInClass.id);
    }

    return {
      success: true,
      message: `Selamat datang, ${matchedAccount.name}`,
      user: matchedAccount,
    };
  };

  const logout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem('alazhar21_active_user');
    } catch {}
    setIsLoginPageOpen(true);
  };

  const addHomeroomTeacher = (
    teacherData: Omit<HomeroomTeacher, 'id'> & { id?: string },
    passwordInput?: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ): HomeroomTeacher => {
    markMutation();
    const nowIso = new Date().toISOString();
    const normKelas = normalizeClassName(teacherData.kelas);
    const cleanSlug = normKelas.toLowerCase().replace(/[^a-z0-9]/g, '');
    const teacherId = teacherData.id || `wk-${cleanSlug}-${Date.now().toString().slice(-4)}`;
    const cleanUsername = (
      teacherData.username || `wali${cleanSlug}`
    ).toLowerCase().trim();
    const password = passwordInput?.trim() || '123456';
    const jenjang: '7' | '8' | '9' =
      teacherData.jenjang ||
      ((normKelas.startsWith('8') ? '8' : normKelas.startsWith('9') ? '9' : '7') as '7' | '8' | '9');

    const newTeacher: HomeroomTeacher = {
      id: teacherId,
      name: teacherData.name.trim(),
      kelas: normKelas,
      jenjang,
      nik: teacherData.nik?.trim() || 'NIK. 04.0321',
      phone: teacherData.phone?.trim() || '',
      username: cleanUsername,
      updatedAt: teacherData.updatedAt || nowIso,
    };

    // 1. Update homeroomTeachers state and localStorage
    setHomeroomTeachers((prev) => {
      const exists = prev.some((w) => w.id === newTeacher.id);
      const updated = exists ? prev.map((w) => (w.id === newTeacher.id ? newTeacher : w)) : [...prev, newTeacher];
      try {
        localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // 2. Create or sync matching UserAccount
    const userAccountId = `usr-${newTeacher.id}`;
    const newAccount: UserAccount = {
      id: userAccountId,
      name: newTeacher.name,
      username: newTeacher.username,
      password,
      role: UserRole.GURU,
      kelas: normKelas,
      kelasDiampu: normKelas,
      nik: newTeacher.nik,
      nis: newTeacher.nik,
      phone: newTeacher.phone,
      parentPhone: newTeacher.phone,
      halaqah: `Halaqah ${normKelas}`,
      jabatan: `Wali Kelas ${normKelas} / Musyrif Tahfizh & Adab`,
      updatedAt: nowIso,
    };

    setAccounts((prev) => {
      const exists = prev.some(
        (a) => a.id === userAccountId || a.username.toLowerCase() === newAccount.username.toLowerCase()
      );
      const updated = exists
        ? prev.map((a) =>
            a.id === userAccountId || a.username.toLowerCase() === newAccount.username.toLowerCase()
              ? newAccount
              : a
          )
        : [...prev, newAccount];
      try {
        localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // 3. Connect students in this class
    const affectedStudents: StudentProfile[] = [];
    const nextStudents = studentsRef.current.map((st) => {
      if (normalizeClassName(st.kelas) === normKelas) {
        const updatedSt: StudentProfile = {
          ...st,
          musyrifTahfizh: newTeacher.name,
          halaqah: `Halaqah ${normKelas} (${newTeacher.name.split(',')[0]})`,
          updatedAt: nowIso,
        };
        affectedStudents.push(updatedSt);
        return updatedSt;
      }
      return st;
    });
    setStudents(nextStudents);
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(nextStudents));
    } catch {}

    queuePendingUpsert('homeroomTeachers', [newTeacher.id]);
    queuePendingUpsert('accounts', [newAccount.id]);
    if (affectedStudents.length > 0) {
      queuePendingUpsert('students', affectedStudents.map((s) => s.id));
    }

    // 4. Sync directly to Cloud Firebase Firestore with LWW
    if (isOnline) {
      Promise.all([
        syncTeacherLww(newTeacher),
        syncUsersLww([newAccount]),
        affectedStudents.length > 0 ? bulkSyncStudentsLww(affectedStudents) : Promise.resolve(null),
      ])
        .then(([tRes, uRes, sRes]) => {
          if (tRes.ok) clearPendingUpsert('homeroomTeachers', [newTeacher.id]);
          if (uRes.ok) clearPendingUpsert('accounts', [newAccount.id]);
          if (sRes?.ok) clearPendingUpsert('students', affectedStudents.map((s) => s.id));

          let hadConflict = false;
          if (tRes.conflictResolved && tRes.resolvedRecord) {
            hadConflict = true;
            setHomeroomTeachers((prev) =>
              prev.map((w) => (w.id === tRes.resolvedRecord!.id ? tRes.resolvedRecord! : w))
            );
            handleServerLwwConflict('Wali Kelas');
          }
          if (uRes.conflictCount > 0 && uRes.conflicts.length > 0) {
            hadConflict = true;
            const winMap = new Map(uRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
            setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
            handleServerLwwConflict('Akun Guru');
          }
          if (sRes && sRes.conflictCount > 0 && sRes.conflicts.length > 0) {
            hadConflict = true;
            const winMap = new Map(sRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
            setStudents((prev) => prev.map((s) => winMap.get(s.id) || s));
          }

          const allOk = Boolean(tRes.ok && uRes.ok && (!sRes || sRes.ok));
          const errMsg = !allOk
            ? tRes.error ||
              uRes.error ||
              sRes?.error ||
              getLastSyncTransportState().lastError ||
              'Gagal menyinkronkan wali kelas ke Firebase Firestore.'
            : undefined;
          recordSyncOutcome(allOk, errMsg, hadConflict ? undefined : 'Wali Kelas tersinkron Firebase');
          onSyncComplete?.({ ok: allOk, error: errMsg });
        })
        .catch((err) => {
          const errMsg = err instanceof Error ? err.message : String(err);
          recordSyncOutcome(false, errMsg);
          onSyncComplete?.({ ok: false, error: errMsg });
        });
    } else {
      onSyncComplete?.({
        ok: false,
        error: 'Perangkat sedang offline. Data wali kelas masuk antrean sinkronisasi lokal.',
      });
    }

    return newTeacher;
  };

  const updateHomeroomTeacher = (
    updated: HomeroomTeacher,
    newPassword?: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => {
    markMutation();
    const nowIso = new Date().toISOString();
    const normKelas = normalizeClassName(updated.kelas);
    const jenjang: '7' | '8' | '9' =
      updated.jenjang ||
      ((normKelas.startsWith('8') ? '8' : normKelas.startsWith('9') ? '9' : '7') as '7' | '8' | '9');
    const normalizedWk: HomeroomTeacher = {
      ...updated,
      name: updated.name.trim(),
      kelas: normKelas,
      jenjang,
      nik: updated.nik?.trim() || 'NIK. 04.0321',
      phone: updated.phone?.trim() || '',
      username: updated.username.toLowerCase().trim(),
      updatedAt: nowIso,
    };

    const nextHomerooms = homeroomTeachers.map((wk) =>
      wk.id === normalizedWk.id ? normalizedWk : wk
    );
    setHomeroomTeachers(nextHomerooms);
    try {
      localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(nextHomerooms));
    } catch {}

    let matchedExisting = false;
    let syncedAcc: UserAccount | null = null;
    const nextAccounts = accounts.map((acc) => {
      if (
        !matchedExisting &&
        (acc.id === `usr-${normalizedWk.id}` ||
          acc.id === normalizedWk.id ||
          (acc.role === UserRole.GURU &&
            (normalizeClassName(acc.kelasDiampu || acc.kelas || '') === normKelas ||
              acc.username.toLowerCase() === normalizedWk.username.toLowerCase())))
      ) {
        matchedExisting = true;
        syncedAcc = {
          ...acc,
          id: acc.id || `usr-${normalizedWk.id}`,
          name: normalizedWk.name,
          username: normalizedWk.username,
          ...(newPassword?.trim() ? { password: newPassword.trim() } : {}),
          nis: normalizedWk.nik,
          nik: normalizedWk.nik,
          kelas: normKelas,
          kelasDiampu: normKelas,
          phone: normalizedWk.phone,
          parentPhone: normalizedWk.phone,
          halaqah: `Halaqah ${normKelas}`,
          jabatan: `Wali Kelas ${normKelas} / Musyrif Tahfizh & Adab`,
          updatedAt: nowIso,
        };
        return syncedAcc;
      }
      return acc;
    });

    if (!syncedAcc) {
      syncedAcc = {
        id: `usr-${normalizedWk.id}`,
        name: normalizedWk.name,
        username: normalizedWk.username,
        password: newPassword?.trim() || '123456',
        role: UserRole.GURU,
        kelas: normKelas,
        kelasDiampu: normKelas,
        nik: normalizedWk.nik,
        nis: normalizedWk.nik,
        phone: normalizedWk.phone,
        parentPhone: normalizedWk.phone,
        halaqah: `Halaqah ${normKelas}`,
        jabatan: `Wali Kelas ${normKelas} / Musyrif Tahfizh & Adab`,
        updatedAt: nowIso,
      };
      nextAccounts.push(syncedAcc);
    }

    setAccounts(nextAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAccounts));
    } catch {}

    if (currentUser && syncedAcc && (currentUser.id === syncedAcc.id || currentUser.username.toLowerCase() === syncedAcc.username.toLowerCase())) {
      const updatedCur: UserAccount = { ...currentUser, ...syncedAcc };
      setCurrentUser(updatedCur);
      try {
        localStorage.setItem('alazhar21_active_user', JSON.stringify(updatedCur));
      } catch {}
    }

    // Also update musyrifTahfizh on students in that class
    const affectedStudents: StudentProfile[] = [];
    const nextStudents = students.map((st) => {
      if (normalizeClassName(st.kelas) === normKelas) {
        const updatedSt: StudentProfile = {
          ...st,
          kelas: normKelas,
          halaqah: `Halaqah ${normKelas} (${normalizedWk.name.split(',')[0]})`,
          musyrifTahfizh: normalizedWk.name,
          updatedAt: nowIso,
        };
        affectedStudents.push(updatedSt);
        return updatedSt;
      }
      return st;
    });
    setStudents(nextStudents);
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(nextStudents));
    } catch {}

    queuePendingUpsert('homeroomTeachers', [normalizedWk.id]);
    if (syncedAcc) queuePendingUpsert('accounts', [syncedAcc.id]);
    if (affectedStudents.length > 0) {
      queuePendingUpsert('students', affectedStudents.map((s) => s.id));
    }

    if (isOnline) {
      Promise.all([
        syncTeacherLww(normalizedWk),
        syncedAcc ? syncUsersLww([syncedAcc]) : Promise.resolve(null),
        affectedStudents.length > 0 ? bulkSyncStudentsLww(affectedStudents) : Promise.resolve(null),
      ])
        .then(([tRes, uRes, sRes]) => {
          if (tRes?.ok) clearPendingUpsert('homeroomTeachers', [normalizedWk.id]);
          if (uRes?.ok && syncedAcc) clearPendingUpsert('accounts', [syncedAcc.id]);
          if (sRes?.ok) clearPendingUpsert('students', affectedStudents.map((s) => s.id));

          let hadConflict = false;
          if (tRes?.conflictResolved && tRes.resolvedRecord) {
            hadConflict = true;
            setHomeroomTeachers((prev) =>
              prev.map((w) => (w.id === tRes.resolvedRecord!.id ? tRes.resolvedRecord! : w))
            );
          }
          if (uRes && uRes.conflictCount > 0 && uRes.conflicts.length > 0) {
            hadConflict = true;
            const winMap = new Map(uRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
            setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
          }
          if (sRes && sRes.conflictCount > 0 && sRes.conflicts.length > 0) {
            hadConflict = true;
            const winMap = new Map(sRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
            setStudents((prev) => prev.map((s) => winMap.get(s.id) || s));
          }
          if (hadConflict) {
            handleServerLwwConflict('Wali Kelas');
          }
          const allOk = Boolean(tRes?.ok && (!uRes || uRes.ok) && (!sRes || sRes.ok));
          const errMsg = !allOk
            ? tRes?.error ||
              uRes?.error ||
              sRes?.error ||
              getLastSyncTransportState().lastError ||
              'Gagal menyinkronkan pembaruan wali kelas ke Firebase Firestore.'
            : undefined;
          recordSyncOutcome(allOk, errMsg, hadConflict ? undefined : 'Wali Kelas tersinkron Firebase');
          onSyncComplete?.({ ok: allOk, error: errMsg });
        })
        .catch((err) => {
          const errMsg = err instanceof Error ? err.message : String(err);
          recordSyncOutcome(false, errMsg);
          onSyncComplete?.({ ok: false, error: errMsg });
        });
    } else {
      onSyncComplete?.({
        ok: false,
        error: 'Perangkat sedang offline. Perubahan wali kelas masuk antrean sinkronisasi lokal.',
      });
    }
  };

  const deleteHomeroomTeacher = (
    teacherId: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => {
    markMutation();
    const target = homeroomTeachers.find((w) => w.id === teacherId);
    const remaining = homeroomTeachers.filter((w) => w.id !== teacherId);

    setHomeroomTeachers(remaining);
    try {
      localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(remaining));
    } catch {}

    const accId = `usr-${teacherId}`;
    const matchingAccIds = accounts
      .filter(
        (a) =>
          a.id === accId ||
          a.id === teacherId ||
          (target && a.role === UserRole.GURU && a.username.toLowerCase() === target.username.toLowerCase())
      )
      .map((a) => a.id);

    const nextAccounts = accounts.filter((a) => !matchingAccIds.includes(a.id));
    setAccounts(nextAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAccounts));
    } catch {}

    const delIds = Array.from(new Set([accId, teacherId, ...matchingAccIds]));
    queuePendingDelete('homeroomTeachers', [teacherId]);
    queuePendingDelete(
      'accounts',
      [],
      delIds.map((id) => ({ id, username: target?.username }))
    );

    if (isOnline) {
      Promise.all([
        deleteTeacherFromPostgres(teacherId),
        ...delIds.map((idToDel) => deleteUserFromPostgres(idToDel, target?.username)),
      ])
        .then((results) => {
          const teacherOk = Boolean(results[0]);
          const userResults = results.slice(1);
          if (teacherOk) clearPendingDelete('homeroomTeachers', [teacherId]);
          const okAccIds = delIds.filter((_, i) => Boolean(userResults[i]));
          if (okAccIds.length > 0) clearPendingDelete('accounts', okAccIds);
          const allOk = teacherOk && okAccIds.length === delIds.length;
          const errMsg = !allOk
            ? getLastSyncTransportState().lastError || 'Gagal menghapus wali kelas di Firebase Firestore.'
            : undefined;
          recordSyncOutcome(allOk, errMsg, 'Wali Kelas dihapus di Firebase');
          onSyncComplete?.({ ok: allOk, error: errMsg });
        })
        .catch((err) => {
          const errMsg = err instanceof Error ? err.message : String(err);
          recordSyncOutcome(false, errMsg);
          onSyncComplete?.({ ok: false, error: errMsg });
        });
    } else {
      onSyncComplete?.({
        ok: false,
        error: 'Perangkat sedang offline. Penghapusan wali kelas masuk antrean lokal.',
      });
    }
  };

  const syncHomeroomTeachersToFirestore = async (): Promise<{
    success: boolean;
    count: number;
    error?: string;
  }> => {
    if (!isOnline) {
      return {
        success: false,
        count: 0,
        error: 'Perangkat sedang offline. Mohon hubungkan ke internet.',
      };
    }
    setFirebaseSyncStatus('syncing');
    try {
      const teacherAccounts = accounts.filter((a) => a.role === UserRole.GURU);
      const [pgTeachersRes, pgUsersRes] = await Promise.all([
        bulkSyncTeachersLww(homeroomTeachers),
        syncUsersLww(teacherAccounts),
      ]);

      if (pgTeachersRes.ok) {
        clearPendingUpsert('homeroomTeachers', homeroomTeachers.map((w) => w.id));
      }
      if (pgUsersRes.ok) {
        clearPendingUpsert('accounts', teacherAccounts.map((a) => a.id));
      }

      if (pgTeachersRes.conflictCount > 0) {
        const winMap = new Map(pgTeachersRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
        setHomeroomTeachers((prev) => prev.map((w) => winMap.get(w.id) || w));
      }
      if (pgUsersRes.conflictCount > 0) {
        const winMap = new Map(pgUsersRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
        setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
      }

      const ok = pgTeachersRes.ok && pgUsersRes.ok;
      const errMsg = !ok
        ? pgTeachersRes.error ||
          pgUsersRes.error ||
          getLastSyncTransportState().lastError ||
          'Sebagian data wali kelas gagal disinkronkan ke server.'
        : undefined;
      const hadConflict = pgTeachersRes.conflictCount > 0 || pgUsersRes.conflictCount > 0;
      if (hadConflict) {
        handleServerLwwConflict('Wali Kelas');
      }
      recordSyncOutcome(ok, errMsg, hadConflict ? undefined : 'Wali Kelas tersinkron Firebase');
      return {
        success: ok,
        count: homeroomTeachers.length,
        error: errMsg,
      };
    } catch (err: unknown) {
      console.error('syncHomeroomTeachersToFirestore error:', err);
      const msg = err instanceof Error ? err.message : String(err);
      recordSyncOutcome(false, msg);
      return { success: false, count: 0, error: msg };
    }
  };

  const getHomeroomTeacherByClass = (kelas: string): HomeroomTeacher | undefined => {
    const targetNorm = normalizeClassName(kelas);
    return homeroomTeachers.find(
      (wk) => normalizeClassName(wk.kelas) === targetNorm
    );
  };

  const getStudentDateLog = (studentId: string, date: string): DailyLog => {
    const existing = dailyLogs.find((l) => l.studentId === studentId && l.date === date);
    if (existing) return existing;
    return createBlankDailyLog(studentId, date);
  };

  const saveDailyLog = (log: DailyLog, actorDescription?: string) => {
    markMutation();
    const nowIso = new Date().toISOString();
    const updatedLog: DailyLog = {
      ...log,
      updatedAt: nowIso,
      synced: isOnline,
    };

    setDailyLogs((prev) => {
      const exists = prev.some((l) => l.id === updatedLog.id);
      const next = exists
        ? prev.map((l) => (l.id === updatedLog.id ? updatedLog : l))
        : [updatedLog, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(next));
      } catch {}
      return next;
    });

    // Automatically keep student's Tahfizh surahTerakhirTahfizh in sync with latest Tilawah/Tahfizh log
    let updatedStudentForSync: StudentProfile | null = null;
    if (updatedLog.tilawah?.done && updatedLog.tilawah.surah) {
      const latestSurahStr = `${updatedLog.tilawah.surah}${
        updatedLog.tilawah.ayatTerakhir ? ` : ${updatedLog.tilawah.ayatTerakhir}` : ''
      }`;
      const existingStd = students.find((st) => st.id === updatedLog.studentId);
      if (existingStd && existingStd.surahTerakhirTahfizh !== latestSurahStr) {
        updatedStudentForSync = {
          ...existingStd,
          surahTerakhirTahfizh: latestSurahStr,
          updatedAt: nowIso,
        };
      }
      setStudents((prev) =>
        prev.map((st) =>
          st.id === updatedLog.studentId
            ? {
                ...st,
                surahTerakhirTahfizh: latestSurahStr,
                updatedAt: nowIso,
              }
            : st
        )
      );
    }

    queuePendingUpsert('dailyLogs', [updatedLog.id]);
    if (updatedStudentForSync) {
      queuePendingUpsert('students', [updatedStudentForSync.id]);
    }

    if (isOnline) {
      syncDailyLogLww(updatedLog)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('dailyLogs', [updatedLog.id]);
            if (res.conflictResolved && (res.winner === 'firebase' || res.winner === 'supabase') && res.resolvedRecord) {
              const serverWinner: DailyLog = { ...res.resolvedRecord, synced: true };
              setDailyLogs((prev) => {
                const next = prev.map((l) => (l.id === serverWinner.id ? serverWinner : l));
                try {
                  localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(next));
                } catch {}
                return next;
              });
              handleServerLwwConflict('Checklist Ibadah');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Checklist tersinkron Firebase');
            }
          } else {
            setDailyLogs((prev) => {
              const next = prev.map((l) => (l.id === updatedLog.id ? { ...l, synced: false } : l));
              try {
                localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(next));
              } catch {}
              return next;
            });
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          console.warn('Firebase write dailyLog sync error:', err);
          setDailyLogs((prev) => {
            const next = prev.map((l) => (l.id === updatedLog.id ? { ...l, synced: false } : l));
            try {
              localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(next));
            } catch {}
            return next;
          });
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
      if (updatedStudentForSync) {
        const studentSyncId = updatedStudentForSync.id;
        syncStudentLww(updatedStudentForSync)
          .then((sRes) => {
            if (sRes.ok) {
              clearPendingUpsert('students', [studentSyncId]);
              if (sRes.conflictResolved && sRes.resolvedRecord) {
                setStudents((prev) =>
                  prev.map((s) => (s.id === sRes.resolvedRecord!.id ? sRes.resolvedRecord! : s))
                );
              }
            } else {
              recordSyncOutcome(false, sRes.error || getLastSyncTransportState().lastError);
            }
          })
          .catch((err) => {
            recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
          });
      }
    }

    if (!isOnline) {
      const student = students.find((s) => s.id === log.studentId);
      const queueItem: OfflineQueueItem = {
        id: createUniqueId('off'),
        action: actorDescription || `Simpan Checklist Harian (${log.date})`,
        studentName: student?.name || log.studentId,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
        status: 'pending',
      };
      setOfflineQueue((prev) => [queueItem, ...prev]);
    } else if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('alazhar21_realtime_channel');
      channel.postMessage({ type: 'LOG_UPDATED', payload: updatedLog });
      channel.close();
    }
  };

  const syncOfflineDataNow = () => {
    // Pertahankan timestamp updatedAt asli saat edit offline agar LWW akurat terhadap edit dari perangkat lain
    const unsyncedLogs = dailyLogs
      .filter((l) => !l.synced)
      .map((l) => ({ ...l, updatedAt: l.updatedAt || new Date().toISOString(), synced: true }));
    if (isOnline && unsyncedLogs.length > 0) {
      markMutation();
      const logIds = unsyncedLogs.map((l) => l.id);
      queuePendingUpsert('dailyLogs', logIds);
      bulkSyncDailyLogsLww(unsyncedLogs)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('dailyLogs', logIds);
            setOfflineQueue((prev) => prev.map((item) => ({ ...item, status: 'synced' })));
            setDailyLogs((prev) => prev.map((l) => (l.synced ? l : { ...l, synced: true })));
            if (res.conflictCount > 0 && res.conflicts.length > 0) {
              const winMap = new Map(
                res.conflicts.map((c) => [c.resolvedRecord.id, { ...c.resolvedRecord, synced: true }])
              );
              setDailyLogs((prev) => {
                const next = prev.map((l) => winMap.get(l.id) || l);
                try {
                  localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(next));
                } catch {}
                return next;
              });
              handleServerLwwConflict(
                'Checklist Offline',
                `${res.conflictCount} perubahan offline kalah timestamp dibandingkan versi lebih baru di Firebase Firestore (Last-Write-Wins).`
              );
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Catatan offline tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const getStudentExam = (studentId: string): StudentExamRecord => {
    const found = examRecords.find((e) => e.studentId === studentId);
    if (found) return found;
    return {
      studentId,
      evaluatorName: schoolSettings.coordinatorName,
      evaluatedAt: getTodayIsoDate(),
      indicators: DEFAULT_EXAM_INDICATORS,
      generalFeedback: 'Evaluasi ujian praktik bacaan & gerakan sholat serta dzikir ba\'da sholat.',
    };
  };

  const saveStudentExam = (record: StudentExamRecord) => {
    markMutation();
    const stampedRecord: StudentExamRecord = stampUpdatedAt(record);
    setExamRecords((prev) => {
      const exists = prev.some((e) => e.studentId === stampedRecord.studentId);
      const next = exists
        ? prev.map((e) => (e.studentId === stampedRecord.studentId ? stampedRecord : e))
        : [...prev, stampedRecord];
      try {
        localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingUpsert('examRecords', [stampedRecord.studentId]);
    if (isOnline) {
      syncExamRecordLww(stampedRecord)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('examRecords', [stampedRecord.studentId]);
            if (res.conflictResolved && res.resolvedRecord) {
              setExamRecords((prev) => {
                const next = prev.map((e) =>
                  e.studentId === res.resolvedRecord!.studentId ? res.resolvedRecord! : e
                );
                try {
                  localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(next));
                } catch {}
                return next;
              });
              handleServerLwwConflict('Nilai Ujian Praktik');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Nilai Ujian tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const addStudent = (
    studentData: Omit<StudentProfile, 'id'> & { id?: string },
    passwordInput?: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ): StudentProfile => {
    markMutation();
    const nowIso = new Date().toISOString();
    const newId = studentData.id || createUniqueId('std');
    const cleanName = cleanAccountDisplayName(studentData.name, studentData.parentName);
    const normKelas = normalizeClassName(studentData.kelas || '7A Tahfizh');
    const wk = getHomeroomTeacherByClass(normKelas);
    const cleanUsername = (
      studentData.username ||
      studentData.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)
    ).trim();
    const newStudent: StudentProfile = {
      ...studentData,
      id: newId,
      name: cleanName,
      kelas: normKelas,
      username: cleanUsername,
      term: studentData.term || schoolSettings.defaultTerm || 'II (Dua)',
      halaqah: normalizeHalaqahLabel(
        studentData.halaqah,
        normKelas,
        wk ? wk.name.split(',')[0] : undefined
      ),
      musyrifTahfizh:
        studentData.musyrifTahfizh || (wk ? wk.name : schoolSettings.coordinatorName),
      updatedAt: studentData.updatedAt || nowIso,
    };

    // If ID was in deletedStudentIds, remove it
    setDeletedStudentIds((prev) => {
      const nextDel = prev.filter((id) => id !== newId);
      try {
        localStorage.setItem(STORAGE_KEYS.DELETED_STUDENTS, JSON.stringify(nextDel));
      } catch {}
      return nextDel;
    });

    setStudents((prev) => {
      const next = [...prev.filter((s) => s.id !== newId), newStudent];
      try {
        localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      } catch {}
      return next;
    });

    const newAcc: UserAccount = {
      id: `usr-${newId}`,
      name: newStudent.name,
      username: cleanUsername,
      password: passwordInput?.trim() || '123456',
      role: UserRole.MURID,
      studentId: newId,
      nis: newStudent.nis,
      nisn: newStudent.nisn,
      kelas: newStudent.kelas,
      kelasDiampu: newStudent.kelas,
      term: newStudent.term,
      parentName: newStudent.parentName,
      parentPhone: newStudent.parentPhone,
      phone: newStudent.parentPhone,
      halaqah: newStudent.halaqah,
      jabatan: `Murid Kelas ${newStudent.kelas} & Orang Tua (${newStudent.parentName})`,
      nik: `NISN: ${newStudent.nisn}`,
      updatedAt: nowIso,
    };

    setAccounts((prev) => {
      const next = [...prev.filter((a) => a.id !== newAcc.id && a.studentId !== newId), newAcc];
      try {
        localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(next));
      } catch {}
      return next;
    });

    queuePendingUpsert('students', [newStudent.id]);
    queuePendingUpsert('accounts', [newAcc.id]);

    if (isOnline) {
      Promise.all([
        syncStudentLww(newStudent),
        syncUsersLww([newAcc]),
      ])
        .then(([sRes, uRes]) => {
          if (sRes.ok) clearPendingUpsert('students', [newStudent.id]);
          if (uRes.ok) clearPendingUpsert('accounts', [newAcc.id]);

          let hadConflict = false;
          if (sRes.conflictResolved && sRes.resolvedRecord) {
            hadConflict = true;
            setStudents((prev) =>
              prev.map((s) => (s.id === sRes.resolvedRecord!.id ? sRes.resolvedRecord! : s))
            );
            handleServerLwwConflict('Data Siswa');
          }
          if (uRes.conflictCount > 0 && uRes.conflicts.length > 0) {
            hadConflict = true;
            const winMap = new Map(uRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
            setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
            handleServerLwwConflict('Akun Siswa');
          }

          const allOk = sRes.ok && uRes.ok;
          const errMsg = !allOk
            ? sRes.error ||
              uRes.error ||
              getLastSyncTransportState().lastError ||
              'Data siswa gagal disinkronkan ke Firebase Firestore.'
            : undefined;
          recordSyncOutcome(allOk, errMsg, hadConflict ? undefined : 'Siswa & User tersinkron Firebase');
          onSyncComplete?.({ ok: allOk, error: errMsg });
        })
        .catch((err) => {
          const errMsg = err instanceof Error ? err.message : String(err);
          recordSyncOutcome(false, errMsg);
          onSyncComplete?.({ ok: false, error: errMsg });
        });
    } else {
      onSyncComplete?.({
        ok: false,
        error: 'Perangkat sedang offline. Data siswa disimpan di antrean sinkronisasi lokal.',
      });
    }

    return newStudent;
  };

  const addUserAccount = (
    accData: Omit<UserAccount, 'id'>,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ): UserAccount => {
    markMutation();
    const nowIso = new Date().toISOString();
    const newAccId = createUniqueId('usr');
    const resolvedKelas = normalizeClassName(
      accData.kelas || accData.kelasDiampu || '7A Tahfizh'
    );
    const resolvedTerm = accData.term || schoolSettings.defaultTerm || 'II (Dua)';
    const resolvedPhone = accData.parentPhone || accData.phone || '0812-3344-5566';
    const cleanUsername = (accData.username || '').toLowerCase().trim() || `user_${Date.now().toString().slice(-5)}`;

    let linkedStudentId = accData.studentId;
    let studentToSync: StudentProfile | null = null;

    // If role is MURID, ensure a corresponding StudentProfile is also created or updated
    if (accData.role === UserRole.MURID) {
      const existingStd = students.find(
        (s) =>
          (accData.studentId && s.id === accData.studentId) ||
          s.username.toLowerCase() === cleanUsername ||
          s.name.toLowerCase() === accData.name.toLowerCase() ||
          (accData.nisn && s.nisn === accData.nisn) ||
          (accData.nis && s.nis === accData.nis)
      );
      if (existingStd) {
        linkedStudentId = existingStd.id;
        const updatedStd: StudentProfile = {
          ...existingStd,
          name: accData.name,
          username: cleanUsername,
          nis: accData.nis || existingStd.nis,
          nisn: accData.nisn || existingStd.nisn,
          kelas: resolvedKelas,
          term: resolvedTerm,
          parentName: accData.parentName || existingStd.parentName,
          parentPhone: resolvedPhone,
          updatedAt: nowIso,
        };
        studentToSync = updatedStd;
        const nextStudents = students.map((s) => (s.id === existingStd.id ? updatedStd : s));
        setStudents(nextStudents);
        try {
          localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(nextStudents));
        } catch {}
      } else {
        const newStdId = createUniqueId('std');
        linkedStudentId = newStdId;
        const wk = getHomeroomTeacherByClass(resolvedKelas);
        const newStd: StudentProfile = {
          id: newStdId,
          name: accData.name,
          username: cleanUsername,
          nis: accData.nis || `4321-2223${String(students.length + 101).padStart(3, '0')}`,
          nisn: accData.nisn || `0104410${String(students.length + 101).padStart(3, '0')}`,
          kelas: resolvedKelas,
          term: resolvedTerm,
          parentName: accData.parentName || `Wali dari ${accData.name}`,
          parentPhone: resolvedPhone,
          halaqah: `Halaqah ${resolvedKelas}${wk ? ` (${wk.name.split(',')[0]})` : ''}`,
          musyrifTahfizh: wk ? wk.name : schoolSettings.coordinatorName,
          targetJuz: 'Juz 30 & Juz 29',
          capaianJuz: 'Juz 30 Tuntas',
          surahTerakhirTahfizh: 'QS. Al-Mulk : Ayat 1 - 30',
          predikatTahfizh: 'A',
          updatedAt: nowIso,
        };
        studentToSync = newStd;
        const nextStudents = [...students, newStd];
        setStudents(nextStudents);
        try {
          localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(nextStudents));
        } catch {}
      }
    }

    const newAcc: UserAccount = {
      ...accData,
      id: newAccId,
      username: cleanUsername,
      studentId: linkedStudentId,
      kelas: resolvedKelas,
      kelasDiampu: resolvedKelas,
      term: resolvedTerm,
      parentPhone: resolvedPhone,
      phone: resolvedPhone,
      updatedAt: accData.updatedAt || nowIso,
    };
    const nextAccounts = [...accounts, newAcc];
    setAccounts(nextAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAccounts));
    } catch {}

    queuePendingUpsert('accounts', [newAcc.id]);
    if (studentToSync) {
      queuePendingUpsert('students', [studentToSync.id]);
    }

    if (isOnline) {
      Promise.all([
        syncUsersLww([newAcc]),
        studentToSync ? syncStudentLww(studentToSync) : Promise.resolve(null),
      ])
        .then(([uRes, sRes]) => {
          if (uRes.ok) clearPendingUpsert('accounts', [newAcc.id]);
          if (sRes?.ok && studentToSync) clearPendingUpsert('students', [studentToSync.id]);

          let hadConflict = false;
          if (uRes.conflictCount > 0 && uRes.conflicts.length > 0) {
            hadConflict = true;
            const winMap = new Map(uRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
            setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
            handleServerLwwConflict('Akun User');
          }
          if (sRes?.conflictResolved && sRes.resolvedRecord) {
            hadConflict = true;
            setStudents((prev) =>
              prev.map((s) => (s.id === sRes.resolvedRecord!.id ? sRes.resolvedRecord! : s))
            );
            handleServerLwwConflict('Data Siswa');
          }

          const allOk = uRes.ok && (!sRes || sRes.ok);
          const errMsg = !allOk
            ? uRes.error ||
              sRes?.error ||
              getLastSyncTransportState().lastError ||
              'Akun user gagal disinkronkan ke Firebase Firestore.'
            : undefined;
          recordSyncOutcome(allOk, errMsg, hadConflict ? undefined : 'User baru tersinkron Firebase');
          onSyncComplete?.({ ok: allOk, error: errMsg });
        })
        .catch((err) => {
          const errMsg = err instanceof Error ? err.message : String(err);
          recordSyncOutcome(false, errMsg);
          onSyncComplete?.({ ok: false, error: errMsg });
        });
    } else {
      onSyncComplete?.({
        ok: false,
        error: 'Perangkat sedang offline. User baru disimpan di antrean sinkronisasi lokal.',
      });
    }
    return newAcc;
  };

  const updateUserAccount = async (
    updated: UserAccount
  ): Promise<{ success: boolean; error?: string }> => {
    markMutation();
    const nowIso = new Date().toISOString();
    const cleanName = cleanAccountDisplayName(updated.name, updated.parentName);
    const resolvedKelas = normalizeClassName(
      updated.kelas || updated.kelasDiampu || '7A Tahfizh'
    );
    const resolvedPhone = updated.parentPhone || updated.phone || '';
    const resolvedTerm = updated.term || schoolSettings.defaultTerm || 'II (Dua)';
    const cleanUsername = (updated.username || '').toLowerCase().trim() || `user_${String(updated.id).slice(-5)}`;

    const normalizedAcc: UserAccount = {
      ...updated,
      name: cleanName,
      username: cleanUsername,
      kelas: resolvedKelas,
      kelasDiampu: resolvedKelas,
      term: resolvedTerm,
      parentPhone: resolvedPhone,
      phone: resolvedPhone,
      updatedAt: nowIso,
    };

    const nextAccounts = accounts.map((a) => (a.id === normalizedAcc.id ? normalizedAcc : a));
    if (!nextAccounts.some((a) => a.id === normalizedAcc.id)) {
      nextAccounts.push(normalizedAcc);
    }
    setAccounts(nextAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAccounts));
    } catch {}

    const studentSyncHolder: { value: StudentProfile | null } = { value: null };
    const teacherSyncHolder: { value: HomeroomTeacher | null } = { value: null };

    if (normalizedAcc.role === UserRole.MURID || normalizedAcc.studentId) {
      const nextStudents = students.map((s) => {
        if (
          s.id === normalizedAcc.studentId ||
          s.username.toLowerCase() === normalizedAcc.username.toLowerCase()
        ) {
          const updatedStd: StudentProfile = {
            ...s,
            name: cleanName,
            username: normalizedAcc.username,
            nis: normalizedAcc.nis || s.nis,
            nisn: normalizedAcc.nisn || s.nisn,
            kelas: resolvedKelas || s.kelas,
            term: resolvedTerm || s.term,
            parentName: normalizedAcc.parentName || s.parentName,
            parentPhone: resolvedPhone || s.parentPhone,
            updatedAt: nowIso,
          };
          studentSyncHolder.value = updatedStd;
          return updatedStd;
        }
        return s;
      });
      if (studentSyncHolder.value) {
        setStudents(nextStudents);
        try {
          localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(nextStudents));
        } catch {}
      }
    } else if (normalizedAcc.role === UserRole.GURU) {
      const nextHomerooms = homeroomTeachers.map((wk) => {
        if (
          `usr-${wk.id}` === normalizedAcc.id ||
          wk.id === normalizedAcc.id ||
          wk.username.toLowerCase() === normalizedAcc.username.toLowerCase()
        ) {
          const nextWk: HomeroomTeacher = {
            ...wk,
            name: cleanName,
            username: normalizedAcc.username,
            kelas: resolvedKelas || wk.kelas,
            nik: normalizedAcc.nis || normalizedAcc.nik || wk.nik,
            phone: resolvedPhone || wk.phone,
            updatedAt: nowIso,
          };
          teacherSyncHolder.value = nextWk;
          return nextWk;
        }
        return wk;
      });
      if (teacherSyncHolder.value) {
        setHomeroomTeachers(nextHomerooms);
        try {
          localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(nextHomerooms));
        } catch {}
      }
    }

    const updatedStudentToSync = studentSyncHolder.value;
    const updatedTeacherToSync = teacherSyncHolder.value;

    if (currentUser?.id === normalizedAcc.id) {
      setCurrentUser(normalizedAcc);
      try {
        localStorage.setItem('alazhar21_active_user', JSON.stringify(normalizedAcc));
      } catch {}
    }

    queuePendingUpsert('accounts', [normalizedAcc.id]);
    if (updatedStudentToSync) queuePendingUpsert('students', [updatedStudentToSync.id]);
    if (updatedTeacherToSync) queuePendingUpsert('homeroomTeachers', [updatedTeacherToSync.id]);

    if (isOnline) {
      try {
        const [uRes, sRes, tRes] = await Promise.all([
          syncUsersLww([normalizedAcc]),
          updatedStudentToSync ? syncStudentLww(updatedStudentToSync) : Promise.resolve(null),
          updatedTeacherToSync ? syncTeacherLww(updatedTeacherToSync) : Promise.resolve(null),
        ]);

        if (uRes.ok) clearPendingUpsert('accounts', [normalizedAcc.id]);
        if (sRes?.ok && updatedStudentToSync) clearPendingUpsert('students', [updatedStudentToSync.id]);
        if (tRes?.ok && updatedTeacherToSync) clearPendingUpsert('homeroomTeachers', [updatedTeacherToSync.id]);

        let hadConflict = false;
        if (uRes.conflictCount > 0 && uRes.conflicts.length > 0) {
          hadConflict = true;
          const winAcc = uRes.conflicts[0].resolvedRecord;
          setAccounts((prev) => {
            const next = prev.map((a) => (a.id === winAcc.id ? winAcc : a));
            try {
              localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(next));
            } catch {}
            return next;
          });
          if (currentUser?.id === winAcc.id) {
            setCurrentUser(winAcc);
            try {
              localStorage.setItem('alazhar21_active_user', JSON.stringify(winAcc));
            } catch {}
          }
        }
        if (sRes?.conflictResolved && sRes.resolvedRecord) {
          hadConflict = true;
          const winStd = sRes.resolvedRecord;
          setStudents((prev) => {
            const next = prev.map((s) => (s.id === winStd.id ? winStd : s));
            try {
              localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
            } catch {}
            return next;
          });
        }
        if (tRes?.conflictResolved && tRes.resolvedRecord) {
          hadConflict = true;
          const winWk = tRes.resolvedRecord;
          setHomeroomTeachers((prev) => {
            const next = prev.map((w) => (w.id === winWk.id ? winWk : w));
            try {
              localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(next));
            } catch {}
            return next;
          });
        }

        const allOk = uRes.ok && (!sRes || sRes.ok) && (!tRes || tRes.ok);
        const exactErr = !allOk
          ? uRes.error ||
            sRes?.error ||
            tRes?.error ||
            getLastSyncTransportState().lastError ||
            'Perubahan tersimpan di lokal, namun gagal menyinkronkan ke Firebase Firestore.'
          : undefined;
        if (hadConflict) {
          handleServerLwwConflict(`Akun @${normalizedAcc.username}`);
        }
        recordSyncOutcome(
          allOk,
          exactErr,
          hadConflict ? undefined : `User @${normalizedAcc.username} tersinkron Firebase`
        );
        if (!allOk) {
          return {
            success: false,
            error: exactErr,
          };
        }
      } catch (err: any) {
        const errMsg = err?.message || 'Gagal sinkron ke Firebase Firestore.';
        recordSyncOutcome(false, errMsg);
        return { success: false, error: errMsg };
      }
    }

    return { success: true };
  };

  const deleteUserAccount = (
    accountId: string,
    onSyncComplete?: (res: { ok: boolean; error?: string }) => void
  ) => {
    markMutation();
    const targetAcc = accounts.find((a) => a.id === accountId);
    const nextAccounts = accounts.filter((a) => a.id !== accountId);
    setAccounts(nextAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAccounts));
    } catch {}

    let linkedStudentIdToDel: string | undefined;
    if (targetAcc?.studentId) {
      linkedStudentIdToDel = targetAcc.studentId;
    } else if (targetAcc?.role === UserRole.MURID) {
      const matchedStd = students.find(
        (s) =>
          s.username.toLowerCase() === targetAcc.username.toLowerCase() ||
          (targetAcc.nis && s.nis === targetAcc.nis) ||
          (targetAcc.nisn && s.nisn === targetAcc.nisn)
      );
      if (matchedStd) {
        linkedStudentIdToDel = matchedStd.id;
      }
    }

    if (linkedStudentIdToDel) {
      deleteStudent(linkedStudentIdToDel)
        .then((res) => {
          onSyncComplete?.({ ok: !res.error, error: res.error });
        })
        .catch((err) => {
          onSyncComplete?.({ ok: false, error: err instanceof Error ? err.message : String(err) });
        });
      return;
    }

    queuePendingDelete('accounts', [], [{ id: accountId, username: targetAcc?.username }]);

    let matchedWkId: string | undefined;
    if (targetAcc?.role === UserRole.GURU) {
      const matchedWk = homeroomTeachers.find(
        (w) =>
          `usr-${w.id}` === targetAcc.id ||
          w.id === targetAcc.id ||
          w.username.toLowerCase() === targetAcc.username.toLowerCase()
      );
      if (matchedWk) {
        matchedWkId = matchedWk.id;
        const nextHomerooms = homeroomTeachers.filter((w) => w.id !== matchedWk.id);
        setHomeroomTeachers(nextHomerooms);
        try {
          localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(nextHomerooms));
        } catch {}
        queuePendingDelete('homeroomTeachers', [matchedWk.id]);
      }
    }

    if (isOnline) {
      Promise.all([
        deleteUserFromPostgres(accountId, targetAcc?.username),
        matchedWkId ? deleteTeacherFromPostgres(matchedWkId) : Promise.resolve(true),
      ])
        .then(([accOk, wkOk]) => {
          if (accOk) clearPendingDelete('accounts', [accountId]);
          if (matchedWkId && wkOk) clearPendingDelete('homeroomTeachers', [matchedWkId]);
          const allOk = accOk && wkOk;
          const errMsg = !allOk
            ? getLastSyncTransportState().lastError || 'Gagal menghapus akun user di Firebase Firestore.'
            : undefined;
          recordSyncOutcome(allOk, errMsg, 'Akun dihapus di Firebase');
          onSyncComplete?.({ ok: allOk, error: errMsg });
        })
        .catch((err) => {
          const errMsg = err instanceof Error ? err.message : String(err);
          recordSyncOutcome(false, errMsg);
          onSyncComplete?.({ ok: false, error: errMsg });
        });
    } else {
      onSyncComplete?.({
        ok: false,
        error: 'Perangkat sedang offline. Penghapusan akun masuk antrean lokal.',
      });
    }
  };

  const syncUsersWithMasterData = (): {
    totalAccounts: number;
    newlySynced: number;
    totalStudents: number;
    totalTeachers: number;
  } => {
    markMutation();
    const reconciled = reconcileAllUsersAndMasterData(
      students,
      homeroomTeachers,
      accounts,
      schoolSettings
    );

    setStudents(reconciled.students);
    setHomeroomTeachers(reconciled.homeroomTeachers);
    setAccounts(reconciled.accounts);
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(reconciled.students));
      localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(reconciled.homeroomTeachers));
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(reconciled.accounts));
    } catch {}

    if (currentUser) {
      const updatedCurrent = reconciled.accounts.find(
        (a) =>
          a.id === currentUser.id ||
          a.username.toLowerCase() === currentUser.username.toLowerCase()
      );
      if (updatedCurrent) {
        setCurrentUser(updatedCurrent);
      }
    }

    queuePendingUpsert('students', reconciled.students.map((s) => s.id));
    queuePendingUpsert('homeroomTeachers', reconciled.homeroomTeachers.map((w) => w.id));
    queuePendingUpsert('accounts', reconciled.accounts.map((a) => a.id));

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('alazhar21_realtime_channel');
      channel.postMessage({
        type: 'MASTER_USERS_SYNCED',
        payload: {
          students: reconciled.students,
          accounts: reconciled.accounts,
          homeroomTeachers: reconciled.homeroomTeachers,
        },
      });
      channel.close();
    }

    if (isOnline) {
      syncAllToFirestore({
        settings: schoolSettings,
        students: reconciled.students,
        accounts: reconciled.accounts,
        homeroomTeachers: reconciled.homeroomTeachers,
      }).catch((err) => {
        recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
      });
    }

    return {
      totalAccounts: reconciled.accounts.length,
      newlySynced: reconciled.newlySyncedCount,
      totalStudents: reconciled.students.length,
      totalTeachers: reconciled.homeroomTeachers.length,
    };
  };

  const syncTahfizhAndAdabData = (): {
    syncedStudents: number;
    syncedLogs: number;
    syncedReports: number;
  } => {
    const today = getTodayIsoDate();
    let syncedStudents = 0;
    let syncedLogs = 0;
    let syncedReports = 0;

    const nowIso = new Date().toISOString();
    // 1. Align every StudentProfile with its Homeroom/Musyrif Tahfizh, Halaqah, and latest Tilawah/Tahfizh log
    const nextStudents = students.map((st) => {
      const wk = getHomeroomTeacherByClass(st.kelas);
      const studentLogs = dailyLogs
        .filter((l) => l.studentId === st.id && l.tilawah.done)
        .sort((a, b) => b.date.localeCompare(a.date));
      const latestTilawah = studentLogs[0]?.tilawah;
      const tilawah30Count = dailyLogs
        .filter((l) => l.studentId === st.id)
        .slice(0, 30)
        .filter((l) => l.tilawah.done).length;

      const computedGrade: 'A' | 'B' | 'C' =
        tilawah30Count >= 20 ? 'A' : tilawah30Count >= 15 ? 'B' : 'C';

      const defaultTarget = st.kelas.startsWith('7')
        ? 'Juz 30 & Juz 29'
        : st.kelas.startsWith('8')
        ? 'Juz 30, 29 & 28'
        : 'Juz 30, 29, 28 & Juz 1';

      const defaultCapaian = st.kelas.startsWith('7')
        ? 'Juz 30 Tuntas & Juz 29 berjalan'
        : st.kelas.startsWith('8')
        ? '2 Juz Tuntas (Juz 30 & 29)'
        : '3 Juz Tuntas (Juz 30, 29 & 28)';

      const nextSurahTerakhir =
        latestTilawah && latestTilawah.surah
          ? `${latestTilawah.surah}${
              latestTilawah.ayatTerakhir ? ` : ${latestTilawah.ayatTerakhir}` : ''
            }`
          : st.surahTerakhirTahfizh || 'QS. Al-Mulk : Ayat 1 - 30';

      syncedStudents++;
      return {
        ...st,
        halaqah: st.halaqah || `Halaqah ${st.kelas}${wk ? ` (${wk.name.split(',')[0]})` : ''}`,
        musyrifTahfizh: st.musyrifTahfizh || (wk ? wk.name : schoolSettings.coordinatorName),
        targetJuz: st.targetJuz || defaultTarget,
        capaianJuz: st.capaianJuz || defaultCapaian,
        surahTerakhirTahfizh: nextSurahTerakhir,
        predikatTahfizh: computedGrade,
        updatedAt: nowIso,
      };
    });

    // 2. Align today's DailyLog.tilawah with StudentProfile.surahTerakhirTahfizh so Checklist Adab & Tahfizh match 100%
    const nextLogs = [...dailyLogs];
    nextStudents.forEach((st) => {
      const logId = `${st.id}_${today}`;
      const existingIdx = nextLogs.findIndex((l) => l.id === logId);
      const rawSurahInfo = st.surahTerakhirTahfizh || 'QS. Al-Mulk : Ayat 1 - 15';
      const [surahPart, ayatPart] = rawSurahInfo.includes(':')
        ? rawSurahInfo.split(':').map((x) => x.trim())
        : [rawSurahInfo.trim(), 'Ayat 1 - 15'];

      if (existingIdx >= 0) {
        const cur = nextLogs[existingIdx];
        nextLogs[existingIdx] = {
          ...cur,
          updatedAt: nowIso,
          tilawah: {
            ...cur.tilawah,
            done: true,
            surah: surahPart || cur.tilawah.surah || 'QS. Al-Mulk',
            ayatTerakhir: ayatPart || cur.tilawah.ayatTerakhir || 'Ayat 1 - 15',
            jmlHalaman: Math.max(cur.tilawah.jmlHalaman || 2, 2),
            jenisSetoran: cur.tilawah.jenisSetoran || 'Ziyadah Hafalan',
            juz: cur.tilawah.juz || (st.kelas.startsWith('7') ? 30 : st.kelas.startsWith('8') ? 29 : 28),
            catatanTajwid:
              cur.tilawah.catatanTajwid ||
              `Sinkron Tahfizh (${st.capaianJuz || 'Juz 30'}) — ${st.halaqah || `Kelas ${st.kelas}`}`,
          },
        };
        syncedLogs++;
      } else {
        const blank = createBlankDailyLog(st.id, today);
        blank.updatedAt = nowIso;
        blank.tilawah = {
          done: true,
          surah: surahPart || 'QS. Al-Mulk',
          ayatTerakhir: ayatPart || 'Ayat 1 - 15',
          jmlHalaman: 2,
          jenisSetoran: 'Ziyadah Hafalan',
          juz: st.kelas.startsWith('7') ? 30 : st.kelas.startsWith('8') ? 29 : 28,
          catatanTajwid: `Sinkron Tahfizh (${st.capaianJuz || 'Juz 30'})`,
        };
        nextLogs.unshift(blank);
        syncedLogs++;
      }
    });

    // 3. Synchronize ReportOverrides for Tilawah Al-Qur'an row so Raport Adab matches Tahfizh data
    const nextOverrides: Record<string, StudentReportOverride> = { ...reportOverrides };
    nextStudents.forEach((st) => {
      const existingOv = nextOverrides[st.id];
      if (existingOv && existingOv.rows?.tilawah) {
        const grade: AdabGrade =
          st.predikatTahfizh === 'B' ? 'B' : st.predikatTahfizh === 'C' ? 'C' : 'A';
        const prefix =
          grade === 'A'
            ? 'Sangat tertib dan rajin melaksanakan'
            : grade === 'B'
            ? 'Tertib dan rajin melaksanakan'
            : 'Cukup tertib dan rajin melaksanakan';
        nextOverrides[st.id] = {
          ...existingOv,
          updatedAt: nowIso,
          rows: {
            ...existingOv.rows,
            tilawah: {
              ...existingOv.rows.tilawah,
              nilai: grade,
              deskripsi: `${prefix} tilawah al quran`,
            },
          },
        };
        syncedReports++;
      } else {
        syncedReports++;
      }
    });

    // 4. Also keep UserAccount.halaqah & jabatan aligned
    const nextAccounts = accounts.map((acc) => {
      if (acc.studentId) {
        const linked = nextStudents.find((s) => s.id === acc.studentId);
        if (linked) {
          return {
            ...acc,
            kelasDiampu: linked.kelas,
            halaqah: linked.halaqah,
            jabatan: `Murid Kelas ${linked.kelas} · ${linked.halaqah || 'Santri Tahfizh'} & Orang Tua (${linked.parentName})`,
            updatedAt: nowIso,
          };
        }
      }
      return acc;
    });

    setStudents(nextStudents);
    setDailyLogs(nextLogs);
    setReportOverrides(nextOverrides);
    setAccounts(nextAccounts);

    queuePendingUpsert('students', nextStudents.map((s) => s.id));
    queuePendingUpsert('dailyLogs', nextLogs.map((l) => l.id));
    queuePendingUpsert('accounts', nextAccounts.map((a) => a.id));

    if (isOnline) {
      syncAllToFirestore({
        students: nextStudents,
        dailyLogs: nextLogs,
        accounts: nextAccounts,
      }).catch((err) => {
        recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
      });
    }

    return { syncedStudents, syncedLogs, syncedReports };
  };

  const importUsersFromCsv = (
    rows: CsvUserImportRow[],
    mode: 'merge' | 'replace' = 'merge'
  ): { addedAccounts: number; updatedAccounts: number; addedStudents: number } => {
    markMutation();
    let addedAccounts = 0;
    let updatedAccounts = 0;
    let addedStudents = 0;
    const timestampBase = Date.now();
    const nowIso = new Date(timestampBase).toISOString();

    const nextStudents = mode === 'replace' ? [] : [...students];
    // When mode === 'replace', keep at least one admin account if imported rows don't have an admin
    const hasImportedAdmin = rows.some((r) => r.role === UserRole.ADMIN);
    const preservedAdmins =
      mode === 'replace' && !hasImportedAdmin
        ? accounts.filter((a) => a.role === UserRole.ADMIN)
        : [];
    const nextAccounts: UserAccount[] = mode === 'replace' ? [...preservedAdmins] : [...accounts];
    const nextHomerooms = [...homeroomTeachers];

    rows.forEach((row, idx) => {
      const cleanName = row.name.trim();
      if (!cleanName) return;

      const baseUsername = (
        row.username ||
        cleanName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 14) ||
        `user${idx + 1}`
      ).trim();

      const normRowKelas = normalizeClassName(row.kelas || '7A Tahfizh');
      let linkedStudentId: string | undefined = undefined;

      if (row.role === UserRole.MURID) {
        const existingStudentIdx = nextStudents.findIndex(
          (s) =>
            (row.nisn && s.nisn === row.nisn) ||
            (row.nis && s.nis === row.nis) ||
            s.username.toLowerCase() === baseUsername.toLowerCase() ||
            s.name.toLowerCase() === cleanName.toLowerCase()
        );

        if (existingStudentIdx >= 0) {
          const existingStd = nextStudents[existingStudentIdx];
          const targetKelas = row.kelas
            ? normRowKelas
            : normalizeClassName(existingStd.kelas);
          const updatedStd: StudentProfile = {
            ...existingStd,
            name: cleanName,
            nis: row.nis || existingStd.nis,
            nisn: row.nisn || existingStd.nisn,
            kelas: targetKelas,
            term: row.term || existingStd.term,
            parentName: row.parentName || existingStd.parentName,
            parentPhone: row.parentPhone || existingStd.parentPhone,
            username: baseUsername,
            halaqah: normalizeHalaqahLabel(
              row.halaqah || existingStd.halaqah,
              targetKelas
            ),
            musyrifTahfizh: row.musyrifTahfizh || existingStd.musyrifTahfizh,
            targetJuz: row.targetJuz || existingStd.targetJuz,
            capaianJuz: row.capaianJuz || existingStd.capaianJuz,
            surahTerakhirTahfizh: row.surahTerakhirTahfizh || existingStd.surahTerakhirTahfizh,
            predikatTahfizh:
              (row.predikatTahfizh as StudentProfile['predikatTahfizh']) ||
              existingStd.predikatTahfizh,
            updatedAt: nowIso,
          };
          nextStudents[existingStudentIdx] = updatedStd;
          linkedStudentId = updatedStd.id;
        } else {
          const newStdId = `std-thf-${timestampBase}-${idx}`;
          const kls = normRowKelas;
          const wk = nextHomerooms.find((w) => normalizeClassName(w.kelas) === kls);
          const newStd: StudentProfile = {
            id: newStdId,
            name: cleanName,
            nis: row.nis || `4321-22231${String(idx + 10).padStart(2, '0')}`,
            nisn: row.nisn || `01044101${String(idx + 10).padStart(2, '0')}`,
            kelas: kls,
            term: row.term || schoolSettings.defaultTerm || 'II (Dua)',
            parentName: row.parentName || `Wali dari ${cleanName}`,
            parentPhone: row.parentPhone || '0812-3344-5566',
            username: baseUsername,
            halaqah: normalizeHalaqahLabel(
              row.halaqah,
              kls,
              wk ? wk.name.split(',')[0] : undefined
            ),
            musyrifTahfizh: row.musyrifTahfizh || (wk ? wk.name : schoolSettings.coordinatorName),
            targetJuz: row.targetJuz || 'Juz 30 & Juz 29',
            capaianJuz: row.capaianJuz || 'Juz 30 Tuntas',
            surahTerakhirTahfizh: row.surahTerakhirTahfizh || 'QS. Al-Mulk : Ayat 1 - 30',
            predikatTahfizh: (row.predikatTahfizh as StudentProfile['predikatTahfizh']) || 'A',
            updatedAt: nowIso,
          };
          nextStudents.push(newStd);
          linkedStudentId = newStdId;
          addedStudents++;
        }
      } else if (row.role === UserRole.GURU && row.kelas) {
        // Also update homeroom teacher if class matches 7A Tahfizh - 9E Digital
        const wkIdx = nextHomerooms.findIndex(
          (w) => normalizeClassName(w.kelas) === normRowKelas
        );
        if (wkIdx >= 0) {
          nextHomerooms[wkIdx] = {
            ...nextHomerooms[wkIdx],
            kelas: normRowKelas,
            name: cleanName,
            username: baseUsername,
            nik: row.nik || nextHomerooms[wkIdx].nik,
            phone: row.parentPhone || nextHomerooms[wkIdx].phone,
            updatedAt: nowIso,
          };
        }
      }

      const existingAccIdx = nextAccounts.findIndex(
        (a) =>
          a.username.toLowerCase() === baseUsername.toLowerCase() ||
          (linkedStudentId && a.studentId === linkedStudentId) ||
          a.name.toLowerCase() === cleanName.toLowerCase()
      );

      const jabatanLabel =
        row.jabatan ||
        (row.role === UserRole.ADMIN
          ? 'Administrator Sistem (Sinkron Aplikasi Tahfizh)'
          : row.role === UserRole.GURU
          ? `Guru / Pembina Tahfizh & Adab Kelas ${normRowKelas}${
              row.halaqah ? ` (${row.halaqah})` : ''
            }`
          : `Murid Kelas ${normRowKelas}${
              row.halaqah ? ` · ${row.halaqah}` : ''
            } & Orang Tua`);

      if (existingAccIdx >= 0) {
        const mergedAccKelas = row.kelas
          ? normRowKelas
          : normalizeClassName(
              nextAccounts[existingAccIdx].kelas ||
                nextAccounts[existingAccIdx].kelasDiampu ||
                '7A Tahfizh'
            );
        nextAccounts[existingAccIdx] = {
          ...nextAccounts[existingAccIdx],
          name: cleanName,
          username: baseUsername,
          password: row.password || nextAccounts[existingAccIdx].password,
          role: row.role,
          studentId: linkedStudentId || nextAccounts[existingAccIdx].studentId,
          nis: row.nis || nextAccounts[existingAccIdx].nis,
          nisn: row.nisn || nextAccounts[existingAccIdx].nisn,
          kelas: mergedAccKelas,
          kelasDiampu: mergedAccKelas,
          term: row.term || nextAccounts[existingAccIdx].term || schoolSettings.defaultTerm || 'II (Dua)',
          parentName: row.parentName || nextAccounts[existingAccIdx].parentName,
          parentPhone: row.parentPhone || nextAccounts[existingAccIdx].parentPhone || nextAccounts[existingAccIdx].phone,
          halaqah: row.halaqah || nextAccounts[existingAccIdx].halaqah,
          phone: row.parentPhone || nextAccounts[existingAccIdx].phone,
          jabatan: jabatanLabel,
          nik:
            row.nik ||
            (row.role === UserRole.MURID && row.nisn
              ? `NISN: ${row.nisn}`
              : nextAccounts[existingAccIdx].nik),
          updatedAt: nowIso,
        };
        updatedAccounts++;
      } else {
        const newAcc: UserAccount = {
          id: `acc-thf-${timestampBase}-${idx}`,
          name: cleanName,
          username: baseUsername,
          password: row.password,
          role: row.role,
          studentId: linkedStudentId,
          nis: row.nis,
          nisn: row.nisn,
          kelas: normRowKelas,
          kelasDiampu: normRowKelas,
          term: row.term || schoolSettings.defaultTerm || 'II (Dua)',
          parentName: row.parentName,
          parentPhone: row.parentPhone,
          halaqah: row.halaqah,
          phone: row.parentPhone,
          jabatan: jabatanLabel,
          nik:
            row.nik ||
            (row.role === UserRole.MURID && row.nisn ? `NISN: ${row.nisn}` : undefined),
          updatedAt: nowIso,
        };
        nextAccounts.push(newAcc);
        addedAccounts++;
      }
    });

    const reconciled = reconcileAllUsersAndMasterData(
      nextStudents,
      nextHomerooms,
      nextAccounts,
      schoolSettings
    );

    setStudents(reconciled.students);
    setAccounts(reconciled.accounts);
    setHomeroomTeachers(reconciled.homeroomTeachers);

    queuePendingUpsert('students', reconciled.students.map((s) => s.id));
    queuePendingUpsert('accounts', reconciled.accounts.map((a) => a.id));
    queuePendingUpsert('homeroomTeachers', reconciled.homeroomTeachers.map((w) => w.id));

    if (isOnline) {
      syncAllToFirestore({
        students: reconciled.students,
        accounts: reconciled.accounts,
        homeroomTeachers: reconciled.homeroomTeachers,
      }).catch((err) => {
        recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
      });
    }

    return { addedAccounts, updatedAccounts, addedStudents };
  };

  const updateStudent = async (
    updated: StudentProfile,
    previousUsername?: string,
    newPassword?: string
  ): Promise<{ success: boolean; error?: string }> => {
    markMutation();
    const nowIso = new Date().toISOString();
    const cleanName = cleanAccountDisplayName(updated.name, updated.parentName);
    const normKelas = normalizeClassName(updated.kelas || '7A Tahfizh');
    const wk = getHomeroomTeacherByClass(normKelas);
    const normalizedStudent: StudentProfile = {
      ...updated,
      name: cleanName,
      kelas: normKelas,
      username: (updated.username || '').toLowerCase().trim(),
      term: updated.term || schoolSettings.defaultTerm || 'II (Dua)',
      halaqah: normalizeHalaqahLabel(
        updated.halaqah,
        normKelas,
        wk ? wk.name.split(',')[0] : undefined
      ),
      musyrifTahfizh:
        updated.musyrifTahfizh || (wk ? wk.name : schoolSettings.coordinatorName),
      updatedAt: nowIso,
    };

    const nextStudentsList = students.map((s) =>
      s.id === normalizedStudent.id ? normalizedStudent : s
    );
    setStudents(nextStudentsList);
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(nextStudentsList));
    } catch {}

    // Keep linked UserAccount 100% synchronized
    let matchedExistingAcc = false;
    let syncedAcc: UserAccount | null = null;
    const nextAccList = accounts.map((acc) => {
      if (
        !matchedExistingAcc &&
        (acc.studentId === normalizedStudent.id ||
          acc.id === `usr-${normalizedStudent.id}` ||
          (acc.role === UserRole.MURID &&
            (acc.username.toLowerCase() === normalizedStudent.username.toLowerCase() ||
              (previousUsername &&
                acc.username.toLowerCase() === previousUsername.toLowerCase()))))
      ) {
        matchedExistingAcc = true;
        syncedAcc = {
          ...acc,
          id: acc.id || `usr-${normalizedStudent.id}`,
          name: normalizedStudent.name,
          username: normalizedStudent.username,
          ...(newPassword?.trim() ? { password: newPassword.trim() } : {}),
          studentId: normalizedStudent.id,
          nis: normalizedStudent.nis,
          nisn: normalizedStudent.nisn,
          kelas: normalizedStudent.kelas,
          kelasDiampu: normalizedStudent.kelas,
          term: normalizedStudent.term,
          parentName: normalizedStudent.parentName,
          parentPhone: normalizedStudent.parentPhone,
          phone: normalizedStudent.parentPhone,
          halaqah: normalizedStudent.halaqah,
          nik: `NISN: ${normalizedStudent.nisn}`,
          jabatan: `Murid Kelas ${normalizedStudent.kelas} & Orang Tua (${normalizedStudent.parentName})`,
          updatedAt: nowIso,
        };
        return syncedAcc;
      }
      return acc;
    });

    if (!syncedAcc) {
      syncedAcc = {
        id: `usr-${normalizedStudent.id}`,
        name: normalizedStudent.name,
        username: normalizedStudent.username,
        password: newPassword?.trim() || '123456',
        role: UserRole.MURID,
        studentId: normalizedStudent.id,
        nis: normalizedStudent.nis,
        nisn: normalizedStudent.nisn,
        kelas: normalizedStudent.kelas,
        kelasDiampu: normalizedStudent.kelas,
        term: normalizedStudent.term,
        parentName: normalizedStudent.parentName,
        parentPhone: normalizedStudent.parentPhone,
        phone: normalizedStudent.parentPhone,
        halaqah: normalizedStudent.halaqah,
        nik: `NISN: ${normalizedStudent.nisn}`,
        jabatan: `Murid Kelas ${normalizedStudent.kelas} & Orang Tua (${normalizedStudent.parentName})`,
        updatedAt: nowIso,
      };
      nextAccList.push(syncedAcc);
    }

    setAccounts(nextAccList);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAccList));
    } catch {}

    if (
      currentUser &&
      (currentUser.studentId === normalizedStudent.id ||
        currentUser.id === `usr-${normalizedStudent.id}` ||
        currentUser.id === syncedAcc.id)
    ) {
      const updatedCur: UserAccount = {
        ...currentUser,
        name: normalizedStudent.name,
        username: normalizedStudent.username,
        kelas: normalizedStudent.kelas,
        kelasDiampu: normalizedStudent.kelas,
        parentName: normalizedStudent.parentName,
        parentPhone: normalizedStudent.parentPhone,
        updatedAt: nowIso,
      };
      setCurrentUser(updatedCur);
      try {
        localStorage.setItem('alazhar21_active_user', JSON.stringify(updatedCur));
      } catch {}
    }

    queuePendingUpsert('students', [normalizedStudent.id]);
    queuePendingUpsert('accounts', [syncedAcc.id]);

    let finalStudentForBroadcast = normalizedStudent;
    let finalAccForBroadcast = syncedAcc;
    let syncError: string | undefined;
    if (isOnline) {
      try {
        const [sRes, uRes] = await Promise.all([
          syncStudentLww(normalizedStudent),
          syncUsersLww([syncedAcc]),
        ]);
        if (sRes.ok) clearPendingUpsert('students', [normalizedStudent.id]);
        if (uRes.ok) clearPendingUpsert('accounts', [syncedAcc.id]);

        let hadConflict = false;
        if (sRes.conflictResolved && sRes.resolvedRecord) {
          hadConflict = true;
          finalStudentForBroadcast = sRes.resolvedRecord;
          setStudents((prev) => {
            const next = prev.map((s) =>
              s.id === finalStudentForBroadcast.id ? finalStudentForBroadcast : s
            );
            try {
              localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
            } catch {}
            return next;
          });
        }
        if (uRes.conflictCount > 0 && uRes.conflicts.length > 0) {
          hadConflict = true;
          finalAccForBroadcast = uRes.conflicts[0].resolvedRecord;
          setAccounts((prev) => {
            const next = prev.map((a) =>
              a.id === finalAccForBroadcast.id ? finalAccForBroadcast : a
            );
            try {
              localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(next));
            } catch {}
            return next;
          });
          if (currentUser?.id === finalAccForBroadcast.id) {
            setCurrentUser(finalAccForBroadcast);
            try {
              localStorage.setItem('alazhar21_active_user', JSON.stringify(finalAccForBroadcast));
            } catch {}
          }
        }

        const allOk = sRes.ok && uRes.ok;
        if (!allOk) {
          syncError =
            sRes.error ||
            uRes.error ||
            getLastSyncTransportState().lastError ||
            'Sebagian data siswa gagal disinkronkan ke server.';
        } else if (hadConflict) {
          handleServerLwwConflict(`Siswa ${finalStudentForBroadcast.name}`);
        }
        recordSyncOutcome(allOk, syncError, hadConflict ? undefined : 'Siswa & User tersinkron Firebase');
      } catch (err: any) {
        syncError = err?.message || 'Gagal sinkron ke Firebase Firestore.';
        recordSyncOutcome(false, syncError);
      }
    } else {
      syncError = 'Perangkat sedang offline. Perubahan siswa masuk antrean lokal.';
    }

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('alazhar21_realtime_channel');
        channel.postMessage({
          type: 'STUDENT_UPDATED',
          payload: { student: finalStudentForBroadcast, syncedAccount: finalAccForBroadcast },
        });
        channel.close();
      } catch {}
    }

    return { success: true, error: syncError };
  };

  const deleteStudent = async (
    studentId: string
  ): Promise<{ success: boolean; error?: string }> => {
    markMutation();
    const nowIso = new Date().toISOString();
    const targetStudent = students.find((s) => s.id === studentId);
    const toTombstone: string[] = [studentId, studentId.toLowerCase()];
    if (targetStudent) {
      if (targetStudent.username) {
        toTombstone.push(targetStudent.username.toLowerCase().trim());
        toTombstone.push(`usr-${targetStudent.username.toLowerCase().trim()}`);
      }
      if (targetStudent.nis) toTombstone.push(targetStudent.nis.trim());
      if (targetStudent.nisn) toTombstone.push(targetStudent.nisn.trim());
      if (targetStudent.name) toTombstone.push(targetStudent.name.toLowerCase().trim());
    }
    toTombstone.push(`usr-${studentId}`);

    const nextDeletedIds = Array.from(new Set([...deletedStudentIds, ...toTombstone]));
    const delSet = new Set<string>(nextDeletedIds);
    setDeletedStudentIds(nextDeletedIds);
    try {
      localStorage.setItem(STORAGE_KEYS.DELETED_STUDENTS, JSON.stringify(nextDeletedIds));
    } catch {}

    const targetAccs = accounts.filter(
      (a) =>
        a.studentId === studentId ||
        a.id === `usr-${studentId}` ||
        isAccountDeleted(a, delSet) ||
        (targetStudent &&
          a.role === UserRole.MURID &&
          (a.username.toLowerCase() === targetStudent.username.toLowerCase() ||
            (targetStudent.nis && a.nis === targetStudent.nis) ||
            (targetStudent.nisn && a.nisn === targetStudent.nisn)))
    );

    const remainingStudents = students.filter((s) => !isStudentDeleted(s, delSet));
    setStudents(remainingStudents);
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(remainingStudents));
    } catch {}

    const targetAccIds = new Set(targetAccs.map((a) => a.id));
    targetAccIds.add(`usr-${studentId}`);
    targetAccIds.add(studentId);
    if (targetStudent?.username) {
      targetAccIds.add(`usr-${targetStudent.username.toLowerCase()}`);
      targetAccIds.add(targetStudent.username.toLowerCase());
    }

    const remainingAccounts = accounts.filter(
      (a) => !isAccountDeleted(a, delSet) && !targetAccIds.has(a.id)
    );
    setAccounts(remainingAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(remainingAccounts));
    } catch {}

    // Clean up daily logs for deleted student
    setDailyLogs((prev) => {
      const filtered = prev.filter(
        (l) => l.studentId !== studentId && (!targetStudent || l.studentId !== targetStudent.username)
      );
      try {
        localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(filtered));
      } catch {}
      return filtered;
    });

    // Clean up exam records
    setExamRecords((prev) => {
      const filtered = prev.filter(
        (e) => e.studentId !== studentId && (!targetStudent || e.studentId !== targetStudent.username)
      );
      try {
        localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(filtered));
      } catch {}
      return filtered;
    });

    // Clean up report overrides
    setReportOverrides((prev) => {
      const copy = { ...prev };
      delete copy[studentId];
      if (targetStudent?.username) delete copy[targetStudent.username];
      try {
        localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(copy));
      } catch {}
      return copy;
    });

    // Clean up budaya awards, violations, and attendance records locally
    setBudayaAwards((prev) => {
      const filtered = prev.filter((a) => a.studentId !== studentId);
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify(filtered));
      } catch {}
      return filtered;
    });
    setBudayaViolations((prev) => {
      const filtered = prev.filter((v) => v.studentId !== studentId);
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify(filtered));
      } catch {}
      return filtered;
    });
    setAttendanceRecords((prev) => {
      const filtered = prev.filter((r) => r.studentId !== studentId);
      try {
        localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(filtered));
      } catch {}
      return filtered;
    });

    const nextSettingsWithDeleted: SchoolSettings = {
      ...schoolSettings,
      deletedStudentIds: nextDeletedIds,
      updatedAt: nowIso,
    };
    setSchoolSettings(nextSettingsWithDeleted);
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(nextSettingsWithDeleted));
    } catch {}

    if (currentUser && (targetAccIds.has(currentUser.id) || currentUser.studentId === studentId)) {
      setCurrentUser(null);
      try {
        localStorage.removeItem('alazhar21_active_user');
      } catch {}
    }

    if (selectedStudentId === studentId) {
      if (remainingStudents.length > 0) {
        setSelectedStudentIdState(remainingStudents[0].id);
      }
    }

    const accDelList = Array.from(targetAccIds);
    queuePendingDelete('students', [studentId]);
    queuePendingDelete(
      'accounts',
      [],
      accDelList.map((accId) => ({ id: accId, username: targetStudent?.username }))
    );
    queuePendingUpsert('settings', ['main']);

    let deleteError: string | undefined;
    if (isOnline) {
      try {
        const stuDeletePromise = deleteStudentFromPostgres(studentId);
        const accDeletePromises = Promise.all(
          accDelList.map((accId) => deleteUserFromPostgres(accId, targetStudent?.username))
        );
        const settingsPromise = syncSettingsLww(nextSettingsWithDeleted).then((r) => r.ok);

        const [stuOk, accResults, settingsOk] = await Promise.all([
          stuDeletePromise,
          accDeletePromises,
          settingsPromise,
        ]);

        if (stuOk) clearPendingDelete('students', [studentId]);
        const okAccIds = accDelList.filter((_, idx) => Boolean(accResults[idx]));
        if (okAccIds.length > 0) clearPendingDelete('accounts', okAccIds);
        if (settingsOk) clearPendingUpsert('settings', ['main']);

        const allOk = Boolean(stuOk && okAccIds.length === accDelList.length && settingsOk);
        if (!allOk) {
          deleteError =
            getLastSyncTransportState().lastError ||
            'Gagal menghapus data siswa di Firebase Firestore.';
        }
        recordSyncOutcome(allOk, deleteError, 'Siswa dihapus di Firebase');
      } catch (err: any) {
        deleteError = err?.message || 'Gagal sinkron penghapusan ke Firebase Firestore.';
        recordSyncOutcome(false, deleteError);
      }
    } else {
      deleteError = 'Perangkat sedang offline. Penghapusan masuk antrean lokal.';
    }

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('alazhar21_realtime_channel');
        channel.postMessage({
          type: 'STUDENT_DELETED',
          payload: { studentId, remainingStudents, remainingAccounts, deletedStudentIds: nextDeletedIds },
        });
        channel.close();
      } catch {}
    }

    return { success: true, error: deleteError };
  };

  const syncStudentsToFirestore = async (): Promise<{
    success: boolean;
    count: number;
    error?: string;
  }> => {
    if (!isOnline) {
      return {
        success: false,
        count: 0,
        error: 'Perangkat sedang offline. Mohon hubungkan ke internet.',
      };
    }
    setFirebaseSyncStatus('syncing');
    try {
      const studentAccounts = accounts.filter((a) => a.role === UserRole.MURID || Boolean(a.studentId));
      const [pgStudentsRes, pgUsersRes] = await Promise.all([
        bulkSyncStudentsLww(students),
        syncUsersLww(studentAccounts),
      ]);

      if (pgStudentsRes.ok) {
        clearPendingUpsert('students', students.map((s) => s.id));
      }
      if (pgUsersRes.ok) {
        clearPendingUpsert('accounts', studentAccounts.map((a) => a.id));
      }

      if (pgStudentsRes.conflictCount > 0) {
        const winMap = new Map(pgStudentsRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
        setStudents((prev) => prev.map((s) => winMap.get(s.id) || s));
      }
      if (pgUsersRes.conflictCount > 0) {
        const winMap = new Map(pgUsersRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
        setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
      }

      const ok = pgStudentsRes.ok && pgUsersRes.ok;
      const errMsg = !ok
        ? pgStudentsRes.error ||
          pgUsersRes.error ||
          getLastSyncTransportState().lastError ||
          'Sebagian data siswa gagal disinkronkan ke server.'
        : undefined;
      const hadConflict = pgStudentsRes.conflictCount > 0 || pgUsersRes.conflictCount > 0;
      if (hadConflict) {
        handleServerLwwConflict('Data Siswa');
      }
      recordSyncOutcome(ok, errMsg, hadConflict ? undefined : 'Data Siswa tersinkron Firebase');
      return {
        success: ok,
        count: students.length,
        error: errMsg,
      };
    } catch (err: unknown) {
      console.error('syncStudentsToFirestore error:', err);
      const msg = err instanceof Error ? err.message : String(err);
      recordSyncOutcome(false, msg);
      return { success: false, count: 0, error: msg };
    }
  };

  const updateSchoolSettings = (settings: SchoolSettings) => {
    markMutation();
    const nowIso = new Date().toISOString();
    const brandingFallback = loadBrandingFallback();
    const mergedWithFallback: SchoolSettings = {
      ...mergeBrandingWithSettings(settings, brandingFallback),
      updatedAt: nowIso,
    };
    setSchoolSettings(mergedWithFallback);
    saveBrandingFallback(mergedWithFallback);
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(mergedWithFallback));
    } catch (e) {
      console.warn('updateSchoolSettings localStorage note:', e);
    }

    const updatedAdminCoordUsers: UserAccount[] = [];
    const nextAccounts = accounts.map((acc) => {
      if (acc.id === 'usr-admin-1' || acc.username.toLowerCase() === 'admin') {
        const nextAcc: UserAccount = {
          ...acc,
          name: mergedWithFallback.principalName || acc.name,
          nis: mergedWithFallback.principalNik || acc.nis,
          nik: mergedWithFallback.principalNik || acc.nik,
          term: mergedWithFallback.defaultTerm || acc.term,
          updatedAt: nowIso,
        };
        updatedAdminCoordUsers.push(nextAcc);
        return nextAcc;
      }
      if (acc.id === 'usr-guru-1' || acc.username.toLowerCase() === 'nurhadi') {
        const nextAcc: UserAccount = {
          ...acc,
          name: mergedWithFallback.coordinatorName || acc.name,
          nis: mergedWithFallback.coordinatorNik || acc.nis,
          nik: mergedWithFallback.coordinatorNik || acc.nik,
          term: mergedWithFallback.defaultTerm || acc.term,
          updatedAt: nowIso,
        };
        updatedAdminCoordUsers.push(nextAcc);
        return nextAcc;
      }
      return acc;
    });

    setAccounts(nextAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAccounts));
    } catch {}

    queuePendingUpsert('settings', ['main']);
    if (updatedAdminCoordUsers.length > 0) {
      queuePendingUpsert('accounts', updatedAdminCoordUsers.map((a) => a.id));
    }

    if (isOnline) {
      syncSettingsLww(mergedWithFallback)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('settings', ['main']);
            if (res.conflictResolved && res.resolvedRecord) {
              setSchoolSettings(res.resolvedRecord);
              saveBrandingFallback(res.resolvedRecord);
              try {
                localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(res.resolvedRecord));
              } catch {}
              handleServerLwwConflict('Pengaturan Sekolah');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Pengaturan Sekolah tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
      if (updatedAdminCoordUsers.length > 0) {
        const adminIds = updatedAdminCoordUsers.map((a) => a.id);
        syncUsersLww(updatedAdminCoordUsers)
          .then((uRes) => {
            if (uRes.ok) {
              clearPendingUpsert('accounts', adminIds);
              if (uRes.conflictCount > 0 && uRes.conflicts.length > 0) {
                const winMap = new Map(uRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
                setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
              }
            } else {
              recordSyncOutcome(false, uRes.error || getLastSyncTransportState().lastError);
            }
          })
          .catch((err) => {
            recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
          });
      }
    }
  };

  const updateReportOverride = (override: StudentReportOverride) => {
    markMutation();
    const stampedOverride: StudentReportOverride = stampUpdatedAt(override);
    setReportOverrides((prev) => {
      const next = {
        ...prev,
        [stampedOverride.studentId]: stampedOverride,
      };
      try {
        localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingUpsert('reportOverrides', [stampedOverride.studentId]);
    if (isOnline) {
      syncReportOverrideLww(stampedOverride.studentId, stampedOverride)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('reportOverrides', [stampedOverride.studentId]);
            if (res.conflictResolved && res.resolvedRecord) {
              const winOv = res.resolvedRecord;
              setReportOverrides((prev) => {
                const next = { ...prev, [winOv.studentId]: winOv };
                try {
                  localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(next));
                } catch {}
                return next;
              });
              handleServerLwwConflict('Raport Adab');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Raport Adab tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const bulkUpdateReportOverrides = (overrides: StudentReportOverride[]) => {
    if (!overrides || overrides.length === 0) return;
    markMutation();
    const stampedList: StudentReportOverride[] = overrides.map((ov) => stampUpdatedAt(ov));
    setReportOverrides((prev) => {
      const next = { ...prev };
      for (const stamped of stampedList) {
        next[stamped.studentId] = stamped;
      }
      try {
        localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(next));
      } catch {}
      return next;
    });

    const ids = stampedList.map((ov) => ov.studentId);
    queuePendingUpsert('reportOverrides', ids);

    if (isOnline) {
      const CHUNK_SIZE = 10;
      (async () => {
        try {
          const syncedIds: string[] = [];
          const resolvedOverrides: StudentReportOverride[] = [];
          let lastErr: string | undefined;

          for (let i = 0; i < stampedList.length; i += CHUNK_SIZE) {
            const chunk = stampedList.slice(i, i + CHUNK_SIZE);
            const results = await Promise.all(
              chunk.map(async (ov) => ({
                ov,
                res: await syncReportOverrideLww(ov.studentId, ov),
              }))
            );
            for (const { ov, res } of results) {
              if (res.ok) {
                syncedIds.push(ov.studentId);
                if (res.conflictResolved && res.resolvedRecord) {
                  resolvedOverrides.push(res.resolvedRecord);
                }
              } else {
                lastErr = res.error || getLastSyncTransportState().lastError || undefined;
              }
            }
          }

          if (syncedIds.length > 0) {
            clearPendingUpsert('reportOverrides', syncedIds);
          }
          if (resolvedOverrides.length > 0) {
            setReportOverrides((prev) => {
              const next = { ...prev };
              for (const winOv of resolvedOverrides) {
                next[winOv.studentId] = winOv;
              }
              try {
                localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(next));
              } catch {}
              return next;
            });
            handleServerLwwConflict('Leger Raport & Ibadah');
          }

          if (syncedIds.length === stampedList.length) {
            recordSyncOutcome(
              true,
              undefined,
              `${syncedIds.length} data Leger tersinkron ke Firebase Firestore`
            );
          } else {
            recordSyncOutcome(false, lastErr);
          }
        } catch (err) {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        }
      })();
    }
  };

  const computeGradeFromCount = (count: number): AdabGrade => {
    if (count >= 20) return 'A';
    if (count >= 15) return 'B';
    return 'C';
  };

  const computeDescription = (grade: AdabGrade, activityLabel: string): string => {
    if (!grade) return '';
    const prefix =
      grade === 'A'
        ? 'Sangat tertib dan rajin melaksanakan'
        : grade === 'B'
        ? 'Tertib dan rajin melaksanakan'
        : 'Cukup tertib dan rajin melaksanakan';
    return `${prefix} ${activityLabel}`;
  };

  const computeStudentReportRows = (studentId: string): AdabReportRow[] => {
    const sLogs = dailyLogs.filter((l) => l.studentId === studentId).slice(0, 30);

    const shalatWajibCount = sLogs.filter(
      (l) =>
        l.isBerhalangan ||
        (l.sholatWajib.subuh.done &&
          l.sholatWajib.dzuhur.done &&
          l.sholatWajib.ashar.done &&
          l.sholatWajib.maghrib.done &&
          l.sholatWajib.isya.done)
    ).length;
    const shalatDhuhaCount = sLogs.filter((l) => l.isBerhalangan || l.dhuha.done).length;
    const tilawahCount = sLogs.filter((l) => l.tilawah.done).length;
    const dzikirDoaCount = sLogs.filter((l) => l.dzikirDoa.done).length;
    const puasaSunahCount = sLogs.filter((l) => l.puasaSunnah.done).length;
    const belajarMandiriCount = sLogs.filter((l) => l.belajarMandiri.done).length;
    const tugasAdabCount = sLogs.filter((l) => l.tugasAdab.done).length;

    const autoRows: AdabReportRow[] = [
      {
        no: 1,
        key: 'shalatWajib',
        adab: 'Shalat Wajib 5 Waktu',
        monthlyCount: shalatWajibCount,
        nilai: computeGradeFromCount(shalatWajibCount),
        deskripsi: computeDescription(computeGradeFromCount(shalatWajibCount), 'shalat wajib'),
      },
      {
        no: 2,
        key: 'shalatDhuha',
        adab: 'Shalat Dhuha',
        monthlyCount: shalatDhuhaCount,
        nilai: computeGradeFromCount(shalatDhuhaCount),
        deskripsi: computeDescription(computeGradeFromCount(shalatDhuhaCount), 'shalat sunah dhuha'),
      },
      {
        no: 3,
        key: 'tilawah',
        adab: 'Tilawah Al-Qur\'an',
        monthlyCount: tilawahCount,
        nilai: computeGradeFromCount(tilawahCount),
        deskripsi: computeDescription(computeGradeFromCount(tilawahCount), 'tilawah al quran'),
      },
      {
        no: 4,
        key: 'dzikirDoa',
        adab: 'Dzikir & Do\'a Ba\'da Shalat Wajib',
        monthlyCount: dzikirDoaCount,
        nilai: computeGradeFromCount(dzikirDoaCount),
        deskripsi: computeDescription(
          computeGradeFromCount(dzikirDoaCount),
          'dzikir dan doa ba\'da shalat'
        ),
      },
      {
        no: 5,
        key: 'puasaSunah',
        adab: 'Puasa Sunah Senin dan Kamis',
        monthlyCount: puasaSunahCount,
        nilai: computeGradeFromCount(puasaSunahCount),
        deskripsi: computeDescription(
          computeGradeFromCount(puasaSunahCount),
          'puasa sunah senin dan kamis'
        ),
      },
      {
        no: 6,
        key: 'belajarMandiri',
        adab: 'Bangun Pagi, Tidur Cepat',
        monthlyCount: belajarMandiriCount,
        nilai: computeGradeFromCount(belajarMandiriCount),
        deskripsi: computeDescription(
          computeGradeFromCount(belajarMandiriCount),
          'bangun pagi dan tidur cepat tepat waktu'
        ),
      },
      {
        no: 7,
        key: 'tugasAdab',
        adab: 'Tugas Adab',
        monthlyCount: tugasAdabCount,
        nilai: computeGradeFromCount(tugasAdabCount),
        deskripsi: computeDescription(computeGradeFromCount(tugasAdabCount), 'tugas adab'),
      },
    ];

    const override = reportOverrides[studentId];
    if (override && override.useManualOverride) {
      return autoRows.map((row) => {
        const custom = override.rows[row.key];
        if (!custom) return row;
        return {
          ...row,
          monthlyCount: custom.monthlyCount ?? row.monthlyCount,
          nilai: custom.nilai,
          deskripsi: custom.deskripsi,
        };
      });
    }

    return autoRows;
  };

  const addCalendarEvent = (evt: Omit<CalendarEvent, 'id'>) => {
    markMutation();
    const newEvt: CalendarEvent = {
      ...evt,
      id: createUniqueId('evt'),
      updatedAt: evt.updatedAt || new Date().toISOString(),
    };
    setCalendarEvents((prev) => {
      const next = [newEvt, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.CALENDAR, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingUpsert('calendarEvents', [newEvt.id]);
    if (isOnline) {
      syncCalendarLww(newEvt)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('calendarEvents', [newEvt.id]);
            if (res.conflictResolved && res.resolvedRecord) {
              setCalendarEvents((prev) =>
                prev.map((c) => (c.id === res.resolvedRecord!.id ? res.resolvedRecord! : c))
              );
              handleServerLwwConflict('Kalender Kegiatan');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Kalender tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const deleteCalendarEvent = (id: string) => {
    markMutation();
    setCalendarEvents((prev) => {
      const next = prev.filter((e) => e.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.CALENDAR, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingDelete('calendarEvents', [id]);
    if (isOnline) {
      deleteCalendarFromPostgres(id)
        .then((ok) => {
          if (ok) clearPendingDelete('calendarEvents', [id]);
          recordSyncOutcome(ok, ok ? undefined : getLastSyncTransportState().lastError, 'Kegiatan dihapus di Firebase');
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const sendInstantReminder = (studentId: string, customMessage?: string) => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return;

    const newNotif: AppNotification = {
      id: createUniqueId('notif'),
      studentId: student.id,
      targetRole: UserRole.MURID,
      title: `Pengingat Target Ibadah & Adab: ${student.name}`,
      message:
        customMessage ||
        `Assalamu'alaikum Wr. Wb. Mohon perhatian Ayah/Bunda (${student.parentName}) dan Ananda ${student.name} (${student.kelas}), target amalan checklist harian hari ini belum terpenuhi sepenuhnya. Mari segera dilengkapi.`,
      type: 'reminder',
      createdAt:
        'Baru saja · ' +
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
        ' WIB',
      read: false,
      senderName: currentUser?.name || 'Koordinator Program Adab',
    };

    setNotifications((prev) => [newNotif, ...prev]);

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('alazhar21_realtime_channel');
      channel.postMessage({ type: 'NOTIF_ADDED', payload: newNotif });
      channel.close();
    }

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(newNotif.title, { body: newNotif.message, icon: '/pwa-192x192.png' });
    }
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // Compute gentle, non-intrusive Focus Mode alerts specifically for missed prayer deadlines
  // or un-uploaded adab task on the selected day (selectedDate)
  const activeStudentForFocus =
    students.find((s) => s.id === selectedStudentId) || students[0];
  const currentDayLog = activeStudentForFocus
    ? getStudentDateLog(activeStudentForFocus.id, selectedDate)
    : null;

  const effectiveEvalTime = (() => {
    if (focusReferenceTime !== 'AUTO') return focusReferenceTime;
    const todayIso = getTodayIsoDate();
    if (selectedDate < todayIso) return '23:59';
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  })();

  const focusAlerts: FocusAlertItem[] = (() => {
    if (!currentDayLog || !activeStudentForFocus) return [];
    const list: FocusAlertItem[] = [];

    // 1. Check missed prayer deadlines for that specific day
    PRAYER_DEADLINES.forEach(({ key, label, deadline }) => {
      const pStatus = currentDayLog.sholatWajib[key];
      const alertId = `focus-prayer-${activeStudentForFocus.id}-${selectedDate}-${key}`;

      if (!pStatus.done && effectiveEvalTime >= deadline) {
        list.push({
          id: alertId,
          category: 'prayer_deadline',
          prayerKey: key,
          title: `Batas Waktu ${label} (${deadline} WIB) Terlewat`,
          subtitle: `Ananda ${activeStudentForFocus.name} belum mencatat pelaksanaan ${label} pada hari ${selectedDate}.`,
          deadlineTime: `${deadline} WIB`,
          severity: 'gentle_amber',
        });
      } else if (
        pStatus.done &&
        ((key === 'subuh' && !pStatus.onTime) ||
          (pStatus.time && pStatus.time > deadline))
      ) {
        list.push({
          id: `${alertId}-late`,
          category: 'prayer_deadline',
          prayerKey: key,
          title: `Waktu ${label} Melewati Batas Utama (${pStatus.time} > ${deadline} WIB)`,
          subtitle: `Tercatat pukul ${pStatus.time} WIB pada ${selectedDate}. Mari jaga sholat tepat waktu di awal waktu.`,
          deadlineTime: `${deadline} WIB`,
          severity: 'gentle_emerald',
        });
      }
    });

    // 2. Check un-uploaded adab task for that specific day
    if (!currentDayLog.tugasAdab.photoDataUrl || !currentDayLog.tugasAdab.done) {
      const adabAlertId = `focus-adab-${activeStudentForFocus.id}-${selectedDate}`;
      list.push({
        id: adabAlertId,
        category: 'adab_task_unuploaded',
        title: `Tugas Adab Hari Ini Belum Diunggah (${selectedDate})`,
        subtitle: `Dokumentasi foto untuk "${currentDayLog.tugasAdab.judulTugas || 'Tugas Adab Harian'}" Ananda ${activeStudentForFocus.name} belum dilampirkan.`,
        deadlineTime: '20:30 WIB',
        severity: 'gentle_amber',
      });
    }

    return list;
  })();

  const dismissFocusAlert = (id: string) => {
    setDismissedFocusAlertIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const resetDismissedFocusAlerts = () => {
    setDismissedFocusAlertIds([]);
  };

  const sendGentleFocusNotification = (alertItem: FocusAlertItem) => {
    if (!activeStudentForFocus) return;
    const gentleNotif: AppNotification = {
      id: createUniqueId('focus-notif'),
      studentId: activeStudentForFocus.id,
      targetRole: UserRole.MURID,
      title: `[Focus Mode] ${alertItem.title}`,
      message: `${alertItem.subtitle} (Batas waktu: ${alertItem.deadlineTime}). Pesan pengingat lembut ini dikirimkan secara tenang tanpa mengganggu aktivitas belajar.`,
      type: 'reminder',
      createdAt:
        'Focus Mode · ' +
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
        ' WIB',
      read: false,
      senderName: 'Focus Mode · Pengingat Tenang',
    };
    setNotifications((prev) => [gentleNotif, ...prev]);

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('alazhar21_realtime_channel');
      channel.postMessage({ type: 'NOTIF_ADDED', payload: gentleNotif });
      channel.close();
    }
  };

  const addDriveSyncRecord = (record: Omit<DriveSyncRecord, 'id'>) => {
    const item: DriveSyncRecord = {
      ...record,
      id: createUniqueId('sync'),
    };
    setDriveSyncRecords((prev) => [item, ...prev]);
  };

  const addBudayaAward = (award: Omit<BudayaAwardRecord, 'id'>) => {
    markMutation();
    const newItem: BudayaAwardRecord = {
      ...award,
      id: createUniqueId('awd'),
      updatedAt: award.updatedAt || new Date().toISOString(),
    };
    setBudayaAwards((prev) => {
      const next = [newItem, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingUpsert('budayaAwards', [newItem.id]);
    if (isOnline) {
      syncAwardLww(newItem)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('budayaAwards', [newItem.id]);
            if (res.conflictResolved && res.resolvedRecord) {
              setBudayaAwards((prev) =>
                prev.map((a) => (a.id === res.resolvedRecord!.id ? res.resolvedRecord! : a))
              );
              handleServerLwwConflict('Penghargaan Budaya');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Prestasi Budaya tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const updateBudayaAward = (award: BudayaAwardRecord) => {
    markMutation();
    const stampedAward: BudayaAwardRecord = stampUpdatedAt(award);
    setBudayaAwards((prev) => {
      const next = prev.map((a) => (a.id === stampedAward.id ? stampedAward : a));
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingUpsert('budayaAwards', [stampedAward.id]);
    if (isOnline) {
      syncAwardLww(stampedAward)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('budayaAwards', [stampedAward.id]);
            if (res.conflictResolved && res.resolvedRecord) {
              setBudayaAwards((prev) =>
                prev.map((a) => (a.id === res.resolvedRecord!.id ? res.resolvedRecord! : a))
              );
              handleServerLwwConflict('Penghargaan Budaya');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Prestasi Budaya tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const deleteBudayaAward = (id: string) => {
    markMutation();
    setBudayaAwards((prev) => {
      const next = prev.filter((a) => a.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingDelete('budayaAwards', [id]);
    if (isOnline) {
      deleteAwardFromPostgres(id)
        .then((ok) => {
          if (ok) clearPendingDelete('budayaAwards', [id]);
          recordSyncOutcome(ok, ok ? undefined : getLastSyncTransportState().lastError, 'Penghargaan dihapus di Firebase');
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const upsertViolationCode = (item: ViolationCodeMaster) => {
    const normalizedKode = item.kode.trim().toUpperCase();
    const cleaned = { ...item, kode: normalizedKode };
    setViolationCodes((prev) => {
      const exists = prev.some((c) => c.kode.toUpperCase() === normalizedKode);
      if (exists) {
        return prev.map((c) => (c.kode.toUpperCase() === normalizedKode ? cleaned : c));
      }
      return [...prev, cleaned];
    });
  };

  const deleteViolationCode = (kode: string) => {
    setViolationCodes((prev) =>
      prev.filter((c) => c.kode.toUpperCase() !== kode.toUpperCase())
    );
  };

  const addBudayaViolation = (violation: Omit<BudayaViolationRecord, 'id'>) => {
    markMutation();
    const nowIso = new Date().toISOString();
    const cleanKode = violation.kode.trim().toUpperCase();
    const targetSemester = normalizeSemesterLabel(
      violation.semester,
      schoolSettings.semester
    );
    const addedCount = Math.max(1, violation.jumlahKali || 1);

    const matchingRecords = budayaViolations.filter(
      (v) =>
        v.studentId === violation.studentId &&
        normalizeSemesterLabel(v.semester, schoolSettings.semester) ===
          targetSemester &&
        v.kode.trim().toUpperCase() === cleanKode
    );

    if (matchingRecords.length > 0) {
      const primary = matchingRecords[0];
      const previousSum = matchingRecords.reduce(
        (acc, item) => acc + Math.max(1, item.jumlahKali || 1),
        0
      );
      const accumulatedCount = previousSum + addedCount;

      const existingDates = matchingRecords.flatMap((item) =>
        item.riwayatTanggal && item.riwayatTanggal.length > 0
          ? item.riwayatTanggal
          : [item.date]
      );
      const updatedDates = [...existingDates, violation.date];

      let resolvedKategori = violation.kategoriLabel || primary.kategoriLabel;
      const resolvedTingkatan = violation.tingkatan || primary.tingkatan;
      if (resolvedTingkatan === 'Ringan') {
        if (accumulatedCount >= 12) {
          resolvedKategori = 'Sedang 3';
        } else if (accumulatedCount >= 8) {
          resolvedKategori = 'Sedang 2';
        } else if (accumulatedCount >= 4) {
          resolvedKategori = 'Sedang 1';
        }
      }

      const updatedRecord: BudayaViolationRecord = {
        ...primary,
        date: violation.date,
        semester: targetSemester,
        riwayatTanggal: updatedDates,
        kode: cleanKode,
        deskripsi: violation.deskripsi || primary.deskripsi,
        tingkatan: resolvedTingkatan,
        kategoriLabel: resolvedKategori,
        jumlahKali: accumulatedCount,
        catatanTindakLanjut:
          violation.catatanTindakLanjut || primary.catatanTindakLanjut,
        createdBy: violation.createdBy || primary.createdBy,
        updatedAt: nowIso,
      };

      const matchingIds = new Set(matchingRecords.map((m) => m.id));
      const nextViolations = [
        updatedRecord,
        ...budayaViolations.filter((v) => !matchingIds.has(v.id)),
      ];
      setBudayaViolations(nextViolations);
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify(nextViolations));
      } catch {}

      const duplicateIds = matchingRecords.slice(1).map((m) => m.id);
      queuePendingUpsert('budayaViolations', [updatedRecord.id]);
      if (duplicateIds.length > 0) {
        queuePendingDelete('budayaViolations', duplicateIds);
      }

      if (isOnline) {
        Promise.all([
          syncViolationLww(updatedRecord),
          ...duplicateIds.map((dupId) => deleteViolationFromPostgres(dupId)),
        ])
          .then(([vRes, ...dupResults]) => {
            if (vRes.ok) clearPendingUpsert('budayaViolations', [updatedRecord.id]);
            const okDupIds = duplicateIds.filter((_, idx) => Boolean(dupResults[idx]));
            if (okDupIds.length > 0) clearPendingDelete('budayaViolations', okDupIds);

            let hadConflict = false;
            if (vRes.ok && vRes.conflictResolved && vRes.resolvedRecord) {
              hadConflict = true;
              setBudayaViolations((prev) =>
                prev.map((v) => (v.id === vRes.resolvedRecord!.id ? vRes.resolvedRecord! : v))
              );
              handleServerLwwConflict('Catatan Pelanggaran');
            }
            const allOk = vRes.ok && okDupIds.length === duplicateIds.length;
            recordSyncOutcome(
              allOk,
              allOk ? undefined : vRes.error || getLastSyncTransportState().lastError,
              hadConflict ? undefined : 'Pelanggaran Budaya tersinkron Firebase'
            );
          })
          .catch((err) => {
            recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
          });
      }
      return;
    }

    const newItem: BudayaViolationRecord = {
      ...violation,
      id: createUniqueId('vio'),
      kode: cleanKode,
      semester: targetSemester,
      riwayatTanggal: [violation.date],
      jumlahKali: addedCount,
      updatedAt: violation.updatedAt || nowIso,
    };
    const nextViolations = [newItem, ...budayaViolations];
    setBudayaViolations(nextViolations);
    try {
      localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify(nextViolations));
    } catch {}
    queuePendingUpsert('budayaViolations', [newItem.id]);
    if (isOnline) {
      syncViolationLww(newItem)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('budayaViolations', [newItem.id]);
            if (res.conflictResolved && res.resolvedRecord) {
              setBudayaViolations((prev) =>
                prev.map((v) => (v.id === res.resolvedRecord!.id ? res.resolvedRecord! : v))
              );
              handleServerLwwConflict('Catatan Pelanggaran');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Pelanggaran Budaya tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const updateBudayaViolation = (violation: BudayaViolationRecord) => {
    markMutation();
    const stampedViolation: BudayaViolationRecord = stampUpdatedAt(violation);
    setBudayaViolations((prev) => {
      const next = prev.map((v) => (v.id === stampedViolation.id ? stampedViolation : v));
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingUpsert('budayaViolations', [stampedViolation.id]);
    if (isOnline) {
      syncViolationLww(stampedViolation)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('budayaViolations', [stampedViolation.id]);
            if (res.conflictResolved && res.resolvedRecord) {
              setBudayaViolations((prev) =>
                prev.map((v) => (v.id === res.resolvedRecord!.id ? res.resolvedRecord! : v))
              );
              handleServerLwwConflict('Catatan Pelanggaran');
              recordSyncOutcome(true);
            } else {
              recordSyncOutcome(true, undefined, 'Pelanggaran Budaya tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const deleteBudayaViolation = (id: string) => {
    markMutation();
    setBudayaViolations((prev) => {
      const next = prev.filter((v) => v.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingDelete('budayaViolations', [id]);
    if (isOnline) {
      deleteViolationFromPostgres(id)
        .then((ok) => {
          if (ok) clearPendingDelete('budayaViolations', [id]);
          recordSyncOutcome(ok, ok ? undefined : getLastSyncTransportState().lastError, 'Pelanggaran dihapus di Firebase');
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const addUploadedFlipbook = (
    doc: Omit<UploadedFlipbookDocument, 'id' | 'uploadedAt'>
  ) => {
    const newDoc: UploadedFlipbookDocument = {
      ...doc,
      id: createUniqueId('flip'),
      uploadedAt:
        new Date().toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }) +
        ' · ' +
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
    };
    setUploadedFlipbooks((prev) => [newDoc, ...prev]);
  };

  const deleteUploadedFlipbook = (id: string) => {
    setUploadedFlipbooks((prev) => prev.filter((d) => d.id !== id));
  };

  const recordStudentAttendanceScan = ({
    studentId,
    date,
    session,
    method,
    time,
    customStatus,
    autoSendWa = true,
    catatan,
  }: {
    studentId: string;
    date: string;
    session: AttendanceSessionType;
    method: AttendanceMethod;
    time?: string;
    customStatus?: AttendanceStatusLabel;
    autoSendWa?: boolean;
    catatan?: string;
  }): {
    record: StudentAttendanceRecord;
    waLog?: WhatsAppAttendanceNotifLog;
  } => {
    markMutation();
    const nowIso = new Date().toISOString();
    const stu = students.find((s) => s.id === studentId) || students[0];
    if (!stu) {
      throw new Error('Belum ada data siswa yang terdaftar untuk absensi.');
    }
    const nowTime =
      time ||
      new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).replace('.', ':');

    const codes = getStudentDeviceCodes(stu);
    const deviceCode =
      method === 'BARCODE'
        ? codes.barcode
        : method === 'RFID'
        ? codes.rfidUid
        : method === 'FINGERPRINT'
        ? codes.fingerprintId
        : `MAN-${stu.nis}`;

    const recordId = `${stu.id}_${date}`;
    const existing = attendanceRecords.find((r) => r.id === recordId) || {
      id: recordId,
      studentId: stu.id,
      date,
      updatedAt: nowIso,
    };

    let resolvedStatus: AttendanceStatusLabel = customStatus || 'Tepat Waktu';
    if (!customStatus) {
      if (session === 'KEDATANGAN') {
        resolvedStatus = nowTime > '07:00' ? 'Terlambat' : 'Tepat Waktu';
      } else if (session === 'SHOLAT_DZUHUR' || session === 'SHOLAT_ASHAR') {
        resolvedStatus = 'Hadir Berjamaah';
      } else {
        resolvedStatus = 'Pulang Tertib';
      }
    }

    const updatedRecord: StudentAttendanceRecord = {
      ...existing,
      catatan: catatan !== undefined ? catatan : existing.catatan,
      updatedAt: nowIso,
    };

    if (session === 'KEDATANGAN') {
      updatedRecord.kedatangan = {
        time: nowTime,
        method,
        status: resolvedStatus,
        deviceCode,
        waNotifSent: autoSendWa,
        waNotifSentAt: `${nowTime} WIB`,
        waParentPhone: stu.parentPhone,
      };
    } else if (session === 'SHOLAT_DZUHUR') {
      updatedRecord.sholatDzuhur = {
        time: nowTime,
        method,
        status: resolvedStatus,
        deviceCode,
        lokasi: 'Masjid SMP Islam Al Azhar 21',
      };
      // Sync with DailyChecklistView sholatWajib.dzuhur automatically
      const currentLog = getStudentDateLog(stu.id, date);
      saveDailyLog(
        {
          ...currentLog,
          sholatWajib: {
            ...currentLog.sholatWajib,
            dzuhur: {
              done: resolvedStatus === 'Hadir Berjamaah' || resolvedStatus === 'Tepat Waktu',
              time: nowTime,
              mode: 'Berjamaah Sekolah',
              onTime: true,
            },
          },
        },
        `Absensi Sholat Dzuhur (${method})`
      );
    } else if (session === 'SHOLAT_ASHAR') {
      updatedRecord.sholatAshar = {
        time: nowTime,
        method,
        status: resolvedStatus,
        deviceCode,
        lokasi: 'Masjid SMP Islam Al Azhar 21',
      };
      // Sync with DailyChecklistView sholatWajib.ashar automatically
      const currentLog = getStudentDateLog(stu.id, date);
      saveDailyLog(
        {
          ...currentLog,
          sholatWajib: {
            ...currentLog.sholatWajib,
            ashar: {
              done: resolvedStatus === 'Hadir Berjamaah' || resolvedStatus === 'Tepat Waktu',
              time: nowTime,
              mode: 'Berjamaah Sekolah',
              onTime: true,
            },
          },
        },
        `Absensi Sholat Ashar (${method})`
      );
    } else if (session === 'KEPULANGAN') {
      updatedRecord.kepulangan = {
        time: nowTime,
        method,
        status: resolvedStatus,
        deviceCode,
        waNotifSent: autoSendWa,
        waNotifSentAt: `${nowTime} WIB`,
      };
    }

    setAttendanceRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === recordId);
      const next =
        idx >= 0
          ? prev.map((item, i) => (i === idx ? updatedRecord : item))
          : [updatedRecord, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(next));
      } catch {}
      return next;
    });

    queuePendingUpsert('attendanceRecords', [updatedRecord.id]);
    if (isOnline) {
      syncAttendanceLww(updatedRecord)
        .then((res) => {
          if (res.ok) {
            clearPendingUpsert('attendanceRecords', [updatedRecord.id]);
            if (res.resolvedRecord) {
              const srvRec = res.resolvedRecord;
              setAttendanceRecords((prev) => {
                const next = prev.map((r) => (r.id === srvRec.id ? srvRec : r));
                try {
                  localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(next));
                } catch {}
                return next;
              });
              if (res.conflictResolved) {
                handleServerLwwConflict('Absensi Siswa');
                recordSyncOutcome(true);
              } else {
                recordSyncOutcome(true, undefined, 'Absensi tersinkron Firebase');
              }
            } else {
              recordSyncOutcome(true, undefined, 'Absensi tersinkron Firebase');
            }
          } else {
            recordSyncOutcome(false, res.error || getLastSyncTransportState().lastError);
          }
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }

    // Generate WhatsApp Parent Notification automatically on Arrival / Departure / Prayer if autoSendWa is true
    let createdWaLog: WhatsAppAttendanceNotifLog | undefined;
    if (autoSendWa) {
      const sessionTitle =
        session === 'KEDATANGAN'
          ? 'Absensi Kedatangan Sekolah'
          : session === 'KEPULANGAN'
          ? 'Absensi Kepulangan Sekolah'
          : session === 'SHOLAT_DZUHUR'
          ? 'Absensi Sholat Dzuhur Berjamaah di Sekolah'
          : 'Absensi Sholat Ashar Berjamaah di Sekolah';

      const messageText =
        session === 'KEDATANGAN'
          ? `Assalamu'alaikum Wr. Wb.\nYth. Bapak/Ibu *${stu.parentName}*,\n\nMenginformasikan bahwa Ananda *${stu.name}* (Kelas *${stu.kelas}* · NIS *${stu.nis}*) telah tiba dan melakukan *Absensi Kedatangan* di *SMP Islam Al Azhar 21 Sukoharjo* pada tanggal *${date}* pukul *${nowTime} WIB* dengan status *${resolvedStatus}* melalui pemindaian *${method}* (${deviceCode}).\n\nSemoga Ananda senantiasa diberikan kemudahan dan keberkahan ilmu hari ini. Terima kasih.\n_Sistem Absensi & Pantauan Adab Al Azhar 21_`
          : session === 'KEPULANGAN'
          ? `Assalamu'alaikum Wr. Wb.\nYth. Bapak/Ibu *${stu.parentName}*,\n\nMenginformasikan bahwa Ananda *${stu.name}* (Kelas *${stu.kelas}* · NIS *${stu.nis}*) telah melakukan *Absensi Kepulangan Sekolah* pada tanggal *${date}* pukul *${nowTime} WIB* (${resolvedStatus}) melalui *${method}*.\n\nSemoga Ananda selamat sampai di rumah. Terima kasih.\n_Sistem Absensi & Pantauan Adab Al Azhar 21_`
          : `Assalamu'alaikum Wr. Wb.\nYth. Bapak/Ibu *${stu.parentName}*,\n\nAlhamdulillah, Ananda *${stu.name}* (Kelas *${stu.kelas}*) telah melaksanakan *${sessionTitle}* pada tanggal *${date}* pukul *${nowTime} WIB* (${resolvedStatus}) melalui scan *${method}*.\n\nTerima kasih.\n_Sistem Absensi & Pantauan Adab Al Azhar 21_`;

      const waPhone = formatPhoneToWa62(stu.parentPhone);
      createdWaLog = {
        id: createUniqueId('wa-log'),
        studentId: stu.id,
        studentName: stu.name,
        kelas: stu.kelas,
        parentName: stu.parentName,
        parentPhone: stu.parentPhone,
        session,
        scanTime: nowTime,
        date,
        method,
        status: resolvedStatus,
        messageText,
        waUrl: `https://wa.me/${waPhone}?text=${encodeURIComponent(messageText)}`,
        deliveryMode: 'AUTO_GATEWAY',
        sentStatus: 'Terkirim Otomatis',
        createdAt: `${date} · ${nowTime} WIB`,
      };

      setWaAttendanceLogs((prev) => [createdWaLog!, ...prev]);

      // Also push to in-app notification center for parent/student/teacher
      const newNotif: AppNotification = {
        id: createUniqueId('notif-att'),
        studentId: stu.id,
        targetRole: 'all',
        title: `WA Ortu Terkirim: ${sessionTitle} (${stu.name})`,
        message: `${stu.name} (${stu.kelas}) tercatat ${resolvedStatus} pukul ${nowTime} WIB via ${method}. Notifikasi WA otomatis dikirim ke ${stu.parentName} (${stu.parentPhone}).`,
        type: 'verified',
        createdAt: `Baru saja · ${nowTime} WIB`,
        read: false,
        senderName: 'Mesin Absensi & WA Gateway Al Azhar 21',
      };
      setNotifications((prev) => [newNotif, ...prev]);
    }

    return { record: updatedRecord, waLog: createdWaLog };
  };

  const deleteAttendanceRecord = (id: string) => {
    markMutation();
    setAttendanceRecords((prev) => {
      const next = prev.filter((r) => r.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(next));
      } catch {}
      return next;
    });
    queuePendingDelete('attendanceRecords', [id]);
    if (isOnline) {
      deleteAttendanceFromPostgres(id)
        .then((ok) => {
          if (ok) clearPendingDelete('attendanceRecords', [id]);
          recordSyncOutcome(ok, ok ? undefined : getLastSyncTransportState().lastError, 'Absensi dihapus di Firebase');
        })
        .catch((err) => {
          recordSyncOutcome(false, err instanceof Error ? err.message : String(err));
        });
    }
  };

  const importFullStateBackup = (backup: {
    students?: StudentProfile[];
    dailyLogs?: DailyLog[];
    examRecords?: StudentExamRecord[];
    schoolSettings?: SchoolSettings;
  }) => {
    if (backup.students) setStudents(backup.students);
    if (backup.dailyLogs) setDailyLogs(backup.dailyLogs);
    if (backup.examRecords) setExamRecords(backup.examRecords);
    if (backup.schoolSettings) setSchoolSettings(backup.schoolSettings);
  };

  const signInWithGoogle = async () => {
    setFirebaseSyncStatus('syncing');
    try {
      const user = await firebaseLoginWithGoogle();
      if (user) {
        setFirebaseUser(user);
        setFirebaseSyncStatus('connected');
        const emailLower = (user.email || '').toLowerCase();
        const isAdmin =
          emailLower === 'muhxavian07@gmail.com' ||
          emailLower === 'muhxavian07@smpialazhar21.sch.id' ||
          emailLower.includes('admin') ||
          emailLower.includes('alazhar21');
        const newAcc: UserAccount = {
          id: `usr-fb-${user.uid}`,
          name: user.displayName || 'Pengguna Google Al Azhar 21',
          username: emailLower.split('@')[0] || 'google_user',
          role: isAdmin ? UserRole.ADMIN : UserRole.MURID,
          jabatan: isAdmin
            ? 'Administrator Sistem & Koordinator Adab (Firebase Auth)'
            : 'Siswa / Orang Tua Siswa (Firebase Auth)',
        };
        setCurrentUser(newAcc);
        setIsLoginPageOpen(false);
      }
    } catch (err) {
      console.error('Firebase Google sign-in failed:', err);
      setFirebaseSyncStatus('error');
      throw err;
    }
  };

  const signOutFirebase = async () => {
    try {
      await firebaseLogout();
      setFirebaseUser(null);
      setFirebaseSyncStatus('idle');
      logout();
    } catch (err) {
      console.error('Firebase logout failed:', err);
    }
  };

  const syncAllToFirestore = async (customPayload?: {
    settings?: SchoolSettings;
    students?: StudentProfile[];
    accounts?: UserAccount[];
    homeroomTeachers?: HomeroomTeacher[];
    dailyLogs?: DailyLog[];
    examRecords?: StudentExamRecord[];
    budayaAwards?: BudayaAwardRecord[];
    budayaViolations?: BudayaViolationRecord[];
    attendanceRecords?: StudentAttendanceRecord[];
  }): Promise<{
    success: boolean;
    count: number;
    error?: string;
  }> => {
    setFirebaseSyncStatus('syncing');
    let count = 0;
    try {
      const targetSettings = customPayload?.settings || schoolSettings;
      const targetStudents = customPayload?.students || students;
      const targetHomerooms = customPayload?.homeroomTeachers || homeroomTeachers;
      const targetAccounts = customPayload?.accounts || accounts;
      const targetDailyLogs = customPayload?.dailyLogs || dailyLogs;
      const targetExamRecords = customPayload?.examRecords || examRecords;
      const targetBudayaAwards = customPayload?.budayaAwards || budayaAwards;
      const targetBudayaViolations = customPayload?.budayaViolations || budayaViolations;
      const targetAttendanceRecords = customPayload?.attendanceRecords || attendanceRecords;

      const [
        pgSettingsRes,
        pgUsersRes,
        pgStudentsRes,
        pgTeachersRes,
        pgLogsRes,
      ] = await Promise.all([
        syncSettingsLww(targetSettings),
        syncUsersLww(targetAccounts),
        bulkSyncStudentsLww(targetStudents),
        bulkSyncTeachersLww(targetHomerooms),
        bulkSyncDailyLogsLww(targetDailyLogs),
      ]);

      // Sync operational items in parallel batches with LWW resolution
      const opResults = await Promise.all([
        Promise.all(targetExamRecords.map((ex) => syncExamRecordLww(ex))),
        Promise.all(targetBudayaAwards.map((aw) => syncAwardLww(aw))),
        Promise.all(targetBudayaViolations.map((vio) => syncViolationLww(vio))),
        Promise.all(targetAttendanceRecords.map((att) => syncAttendanceLww(att))),
        Promise.all(calendarEvents.map((evt) => syncCalendarLww(evt))),
        Promise.all(
          Object.entries(reportOverrides).map(([sid, ov]) => syncReportOverrideLww(sid, ov))
        ),
      ]);

      let totalConflicts =
        (pgSettingsRes.conflictResolved ? 1 : 0) +
        pgUsersRes.conflictCount +
        pgStudentsRes.conflictCount +
        pgTeachersRes.conflictCount +
        pgLogsRes.conflictCount;

      if (pgSettingsRes.conflictResolved && pgSettingsRes.resolvedRecord) {
        setSchoolSettings(pgSettingsRes.resolvedRecord);
      }
      if (pgUsersRes.conflictCount > 0) {
        const winMap = new Map(pgUsersRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
        setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
      }
      if (pgStudentsRes.conflictCount > 0) {
        const winMap = new Map(pgStudentsRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
        setStudents((prev) => prev.map((s) => winMap.get(s.id) || s));
      }
      if (pgTeachersRes.conflictCount > 0) {
        const winMap = new Map(pgTeachersRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
        setHomeroomTeachers((prev) => prev.map((w) => winMap.get(w.id) || w));
      }
      if (pgLogsRes.conflictCount > 0) {
        const winMap = new Map(
          pgLogsRes.conflicts.map((c) => [c.resolvedRecord.id, { ...c.resolvedRecord, synced: true }])
        );
        setDailyLogs((prev) => prev.map((l) => winMap.get(l.id) || l));
      }

      const [examResList, awardResList, vioResList, attResList, calResList, ovResList] = opResults;
      const examWinners = new Map(
        examResList
          .filter((r) => r.ok && r.conflictResolved && r.resolvedRecord)
          .map((r) => [r.resolvedRecord!.studentId, r.resolvedRecord!])
      );
      if (examWinners.size > 0) {
        totalConflicts += examWinners.size;
        setExamRecords((prev) => prev.map((e) => examWinners.get(e.studentId) || e));
      }

      const awardWinners = new Map(
        awardResList
          .filter((r) => r.ok && r.conflictResolved && r.resolvedRecord)
          .map((r) => [r.resolvedRecord!.id, r.resolvedRecord!])
      );
      if (awardWinners.size > 0) {
        totalConflicts += awardWinners.size;
        setBudayaAwards((prev) => prev.map((a) => awardWinners.get(a.id) || a));
      }

      const vioWinners = new Map(
        vioResList
          .filter((r) => r.ok && r.conflictResolved && r.resolvedRecord)
          .map((r) => [r.resolvedRecord!.id, r.resolvedRecord!])
      );
      if (vioWinners.size > 0) {
        totalConflicts += vioWinners.size;
        setBudayaViolations((prev) => prev.map((v) => vioWinners.get(v.id) || v));
      }

      const attWinners = new Map(
        attResList
          .filter((r) => r.ok && r.resolvedRecord)
          .map((r) => [r.resolvedRecord!.id, r.resolvedRecord!])
      );
      const attConflictCount = attResList.filter((r) => r.ok && r.conflictResolved).length;
      if (attWinners.size > 0) {
        totalConflicts += attConflictCount;
        setAttendanceRecords((prev) => prev.map((att) => attWinners.get(att.id) || att));
      }

      const calWinners = new Map(
        calResList
          .filter((r) => r.ok && r.conflictResolved && r.resolvedRecord)
          .map((r) => [r.resolvedRecord!.id, r.resolvedRecord!])
      );
      if (calWinners.size > 0) {
        totalConflicts += calWinners.size;
        setCalendarEvents((prev) => prev.map((c) => calWinners.get(c.id) || c));
      }

      const ovWinners = ovResList.filter((r) => r.ok && r.conflictResolved && r.resolvedRecord);
      if (ovWinners.length > 0) {
        totalConflicts += ovWinners.length;
        setReportOverrides((prev) => {
          const next = { ...prev };
          ovWinners.forEach((r) => {
            next[r.resolvedRecord!.studentId] = r.resolvedRecord!;
          });
          return next;
        });
      }

      count =
        targetStudents.length +
        targetAccounts.length +
        targetHomerooms.length +
        targetDailyLogs.length +
        targetExamRecords.length +
        targetBudayaAwards.length +
        targetBudayaViolations.length +
        targetAttendanceRecords.length +
        calendarEvents.length +
        Object.keys(reportOverrides).length;

      const allCoreOk =
        pgSettingsRes.ok && pgUsersRes.ok && pgStudentsRes.ok && pgTeachersRes.ok && pgLogsRes.ok;
      const allExamOk = examResList.every((r) => r.ok);
      const allAwardOk = awardResList.every((r) => r.ok);
      const allVioOk = vioResList.every((r) => r.ok);
      const allAttOk = attResList.every((r) => r.ok);
      const allCalOk = calResList.every((r) => r.ok);
      const allOvOk = ovResList.every((r) => r.ok);

      if (pgSettingsRes.ok) clearPendingUpsert('settings', ['main']);
      if (pgUsersRes.ok) clearPendingUpsert('accounts', targetAccounts.map((a) => a.id));
      if (pgStudentsRes.ok) clearPendingUpsert('students', targetStudents.map((s) => s.id));
      if (pgTeachersRes.ok) clearPendingUpsert('homeroomTeachers', targetHomerooms.map((w) => w.id));
      if (pgLogsRes.ok) clearPendingUpsert('dailyLogs', targetDailyLogs.map((l) => l.id));
      if (allExamOk) clearPendingUpsert('examRecords', targetExamRecords.map((e) => e.studentId));
      if (allAwardOk) clearPendingUpsert('budayaAwards', targetBudayaAwards.map((a) => a.id));
      if (allVioOk) clearPendingUpsert('budayaViolations', targetBudayaViolations.map((v) => v.id));
      if (allAttOk) clearPendingUpsert('attendanceRecords', targetAttendanceRecords.map((a) => a.id));
      if (allCalOk) clearPendingUpsert('calendarEvents', calendarEvents.map((c) => c.id));
      if (allOvOk) clearPendingUpsert('reportOverrides', Object.keys(reportOverrides));

      const allOpOk = allExamOk && allAwardOk && allVioOk && allAttOk && allCalOk && allOvOk;
      const allOk = allCoreOk && allOpOk;

      const opBad =
        examResList.find((r) => !r.ok) ||
        awardResList.find((r) => !r.ok) ||
        vioResList.find((r) => !r.ok) ||
        attResList.find((r) => !r.ok) ||
        calResList.find((r) => !r.ok) ||
        ovResList.find((r) => !r.ok);

      const firstError = !allOk
        ? pgSettingsRes.error ||
          pgUsersRes.error ||
          pgStudentsRes.error ||
          pgTeachersRes.error ||
          pgLogsRes.error ||
          opBad?.error ||
          getLastSyncTransportState().lastError ||
          'Sebagian data gagal disinkronkan ke Cloud Firebase Firestore.'
        : undefined;

      if (totalConflicts > 0) {
        handleServerLwwConflict(
          'Sinkronisasi Massal',
          `${totalConflicts} data diselesaikan menggunakan versi terbaru di Firebase Firestore (Last-Write-Wins).`
        );
      }
      recordSyncOutcome(
        allOk,
        firstError,
        totalConflicts > 0 ? undefined : 'Tersinkron Firebase'
      );
      return {
        success: allOk,
        count,
        error: firstError,
      };
    } catch (err: unknown) {
      console.error('syncAllToFirestore error:', err);
      const msg = err instanceof Error ? err.message : String(err);
      recordSyncOutcome(false, msg);
      return { success: false, count, error: msg };
    }
  };

  const syncAllDataNow = async (): Promise<{
    totalAccounts: number;
    totalStudents: number;
    totalTeachers: number;
    syncedLogs: number;
    cloudCount: number;
    cloudSuccess: boolean;
    cloudSynced: boolean;
    error?: string;
  }> => {
    // 1. Reconcile all Users, Students, Homeroom Teachers & School Settings
    const reconciled = reconcileAllUsersAndMasterData(
      students,
      homeroomTeachers,
      accounts,
      schoolSettings
    );
    setStudents(reconciled.students);
    setHomeroomTeachers(reconciled.homeroomTeachers);
    setAccounts(reconciled.accounts);

    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(reconciled.students));
      localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify(reconciled.homeroomTeachers));
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(reconciled.accounts));
    } catch {}

    // 2. Align Tahfizh & Adab Daily Logs & Report Overrides
    const tahfizhRes = syncTahfizhAndAdabData();

    // 3. Flush offline queue
    syncOfflineDataNow();

    // 4. Broadcast across tabs
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('alazhar21_realtime_channel');
      channel.postMessage({
        type: 'MASTER_USERS_SYNCED',
        payload: {
          students: reconciled.students,
          accounts: reconciled.accounts,
          homeroomTeachers: reconciled.homeroomTeachers,
        },
      });
      channel.close();
    }

    // 5. Sync all collections to Cloud Firebase Firestore with the fresh reconciled payload
    let cloudCount = 0;
    let cloudSuccess = false;
    let cloudError: string | undefined;
    if (isOnline) {
      const cloudRes = await syncAllToFirestore({
        settings: schoolSettings,
        students: reconciled.students,
        accounts: reconciled.accounts,
        homeroomTeachers: reconciled.homeroomTeachers,
        dailyLogs,
        examRecords,
        budayaAwards,
        budayaViolations,
        attendanceRecords,
      });
      cloudCount = cloudRes.count;
      cloudSuccess = cloudRes.success;
      cloudError = cloudRes.error;
    }

    return {
      totalAccounts: reconciled.accounts.length,
      totalStudents: reconciled.students.length,
      totalTeachers: reconciled.homeroomTeachers.length,
      syncedLogs: tahfizhRes.syncedLogs,
      cloudCount,
      cloudSuccess,
      cloudSynced: cloudSuccess,
      error: cloudError,
    };
  };

  // Dedicated Reset Operational Data (Mulai dari Nol): Clears transaction data, NEVER touches users or students
  const resetOperationalData = async (options: {
    clearDailyLogs?: boolean;
    clearExams?: boolean;
    clearAttendance?: boolean;
    clearViolations?: boolean;
    clearAwards?: boolean;
  }): Promise<{ success: boolean; clearedCount: number; message: string; error?: string }> => {
    markMutation();
    let clearedCount = 0;
    const clearedCategories: string[] = [];

    // 1. Clear Daily Logs (Checklist Harian Ibadah & Adab)
    if (options.clearDailyLogs) {
      clearedCount += dailyLogs.length;
      setDailyLogs([]);
      try {
        localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([]));
      } catch {}
      clearedCategories.push('Checklist Ibadah');
    }

    // 2. Clear Exam Records (Nilai Ujian Praktik Sholat & Dzikir)
    if (options.clearExams) {
      clearedCount += examRecords.length;
      setExamRecords([]);
      try {
        localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify([]));
      } catch {}
      clearedCategories.push('Ujian Praktik');
    }

    // 3. Clear Attendance & WA Logs (Presensi & Log WA)
    if (options.clearAttendance) {
      clearedCount += attendanceRecords.length + waAttendanceLogs.length;
      setAttendanceRecords([]);
      setWaAttendanceLogs([]);
      try {
        localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify([]));
        localStorage.setItem(STORAGE_KEYS.WA_ATTENDANCE_LOGS, JSON.stringify([]));
      } catch {}
      clearedCategories.push('Presensi & Log WA');
    }

    // 4. Clear Budaya Violations (Pelanggaran Tata Tertib)
    if (options.clearViolations) {
      clearedCount += budayaViolations.length;
      setBudayaViolations([]);
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify([]));
      } catch {}
      clearedCategories.push('Pelanggaran Disiplin');
    }

    // 5. Clear Budaya Awards (Penghargaan & Prestasi)
    if (options.clearAwards) {
      clearedCount += budayaAwards.length;
      setBudayaAwards([]);
      try {
        localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify([]));
      } catch {}
      clearedCategories.push('Penghargaan Prestasi');
    }

    // Record local reset epoch timestamp
    const resetEpoch = Date.now();
    try {
      localStorage.setItem(STORAGE_KEYS.RESET_EPOCH, String(resetEpoch));
    } catch {}

    // 6. Reset Operational Data directly on Firebase Firestore
    let firestoreError: string | undefined;
    if (isOnline) {
      setFirebaseSyncStatus('syncing');
      try {
        const ok = await resetOperationalPostgres({
          ...options,
          resetEpoch,
          resetBy: currentUser?.name || 'Administrator',
        });
        if (ok) {
          if (options.clearDailyLogs) pendingSyncsRef.current.upserts.dailyLogs = [];
          if (options.clearExams) pendingSyncsRef.current.upserts.examRecords = [];
          if (options.clearAttendance) {
            pendingSyncsRef.current.upserts.attendanceRecords = [];
            pendingSyncsRef.current.deletes.attendanceRecords = [];
          }
          if (options.clearViolations) {
            pendingSyncsRef.current.upserts.budayaViolations = [];
            pendingSyncsRef.current.deletes.budayaViolations = [];
          }
          if (options.clearAwards) {
            pendingSyncsRef.current.upserts.budayaAwards = [];
            pendingSyncsRef.current.deletes.budayaAwards = [];
          }
          persistPendingSyncs();
          recordSyncOutcome(true, undefined, 'Data operasional dikosongkan di Firebase');
        } else {
          firestoreError =
            getLastSyncTransportState().lastError ||
            'Sebagian data gagal dihapus di Cloud Firebase Firestore.';
          recordSyncOutcome(false, firestoreError);
        }
      } catch (err) {
        console.warn('resetOperationalData Firebase note:', err);
        firestoreError = err instanceof Error ? err.message : String(err);
        recordSyncOutcome(false, firestoreError);
      }
    }

    // Broadcast reset event to all other tabs/windows
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('alazhar21_realtime_channel');
        channel.postMessage({
          type: 'OPERATIONAL_DATA_RESET',
          payload: { ...options, resetEpoch },
        });
        channel.close();
      } catch {}
    }

    const message = `✓ Berhasil mengosongkan ${clearedCount} data operasional (${clearedCategories.join(', ') || 'Semua'}). Seluruh Akun Pengguna & Data Siswa pokok tetap aman 100%!`;
    return {
      success: true,
      clearedCount,
      message,
      error: firestoreError,
    };
  };

  // Cross-tab listener for operational reset
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('alazhar21_realtime_channel');
    channel.onmessage = (event) => {
      const data = event.data;
      if (data?.type === 'OPERATIONAL_DATA_RESET') {
        const opts = data.payload || {};
        if (opts.clearDailyLogs) {
          setDailyLogs([]);
          try { localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([])); } catch {}
        }
        if (opts.clearExams) {
          setExamRecords([]);
          try { localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify([])); } catch {}
        }
        if (opts.clearAttendance) {
          setAttendanceRecords([]);
          setWaAttendanceLogs([]);
          try {
            localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify([]));
            localStorage.setItem(STORAGE_KEYS.WA_ATTENDANCE_LOGS, JSON.stringify([]));
          } catch {}
        }
        if (opts.clearViolations) {
          setBudayaViolations([]);
          try { localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify([])); } catch {}
        }
        if (opts.clearAwards) {
          setBudayaAwards([]);
          try { localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify([])); } catch {}
        }
      } else if (data?.type === 'FULL_MASTER_RESET') {
        const opts = data.payload || {};
        if (opts.resetEpoch) {
          try {
            localStorage.setItem(STORAGE_KEYS.RESET_EPOCH, String(opts.resetEpoch));
            localStorage.setItem(STORAGE_KEYS.FULL_RESET_EPOCH, String(opts.resetEpoch));
          } catch {}
        }
        setStudents([]);
        setHomeroomTeachers([]);
        setDailyLogs([]);
        setExamRecords([]);
        setAttendanceRecords([]);
        setWaAttendanceLogs([]);
        setBudayaViolations([]);
        setBudayaAwards([]);
        setCalendarEvents([]);
        setReportOverrides({});
        setDeletedStudentIds([]);
        setAccounts((prev) => {
          const admins = prev.filter((a) => a.role === UserRole.ADMIN || a.id === 'usr-admin-1');
          return admins.length > 0 ? admins : [DEFAULT_ADMIN_ONLY_ACCOUNT];
        });
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  // Full Reset Master & Operational Data (wipes Siswa, Wali Kelas, User Non-Admin, Kalender, & seluruh data operasional ke 0)
  const resetAllMasterAndOperationalData = async (): Promise<{
    success: boolean;
    clearedCount: number;
    message: string;
    error?: string;
  }> => {
    markMutation();
    const clearedCount =
      students.length +
      homeroomTeachers.length +
      accounts.filter((a) => a.role !== UserRole.ADMIN && a.id !== 'usr-admin-1').length +
      dailyLogs.length +
      examRecords.length +
      attendanceRecords.length +
      budayaViolations.length +
      budayaAwards.length +
      calendarEvents.length;

    const resetEpoch = Date.now();
    const nowIso = new Date(resetEpoch).toISOString();
    const keptAdmins = accounts.filter(
      (a) => a.role === UserRole.ADMIN || a.id === 'usr-admin-1'
    );
    const nextAdmins = keptAdmins.length > 0 ? keptAdmins : [DEFAULT_ADMIN_ONLY_ACCOUNT];

    setStudents([]);
    setHomeroomTeachers([]);
    setAccounts(nextAdmins);
    setDailyLogs([]);
    setExamRecords([]);
    setAttendanceRecords([]);
    setWaAttendanceLogs([]);
    setBudayaViolations([]);
    setBudayaAwards([]);
    setCalendarEvents([]);
    setReportOverrides({});
    setDeletedStudentIds([]);
    setSchoolSettings((prev) => {
      const nextSettings: SchoolSettings = {
        ...prev,
        deletedStudentIds: [],
        lastOperationalResetEpoch: resetEpoch,
        lastOperationalResetAt: nowIso,
        lastOperationalResetBy: currentUser?.name || 'Administrator',
        lastFullResetEpoch: resetEpoch,
        updatedAt: nowIso,
      };
      try {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(nextSettings));
      } catch {}
      return nextSettings;
    });

    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.HOMEROOM, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAdmins));
      localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.WA_ATTENDANCE_LOGS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.BUDAYA_VIOLATIONS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.BUDAYA_AWARDS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.CALENDAR, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify({}));
      localStorage.setItem(STORAGE_KEYS.DELETED_STUDENTS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.RESET_EPOCH, String(resetEpoch));
      localStorage.setItem(STORAGE_KEYS.FULL_RESET_EPOCH, String(resetEpoch));
    } catch {}

    let serverError: string | undefined;
    if (isOnline) {
      setFirebaseSyncStatus('syncing');
      const res = await resetAllMasterPostgres({
        resetEpoch,
        resetBy: currentUser?.name || 'Administrator',
      });
      if (res.ok) {
        pendingSyncsRef.current = {
          upserts: {
            students: [],
            homeroomTeachers: [],
            accounts: [],
            dailyLogs: [],
            examRecords: [],
            budayaAwards: [],
            budayaViolations: [],
            calendarEvents: [],
            attendanceRecords: [],
            reportOverrides: [],
            settings: [],
          },
          deletes: {
            students: [],
            homeroomTeachers: [],
            accounts: [],
            budayaAwards: [],
            budayaViolations: [],
            calendarEvents: [],
            attendanceRecords: [],
          },
        };
        persistPendingSyncs();
        recordSyncOutcome(true, undefined, 'Reset Total Master & Operasional di Firebase');
      } else {
        serverError =
          res.error ||
          getLastSyncTransportState().lastError ||
          'Gagal melakukan reset total di Cloud Firebase Firestore.';
        recordSyncOutcome(false, serverError);
      }
    }

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('alazhar21_realtime_channel');
        channel.postMessage({
          type: 'FULL_MASTER_RESET',
          payload: { resetEpoch },
        });
        channel.close();
      } catch {}
    }

    return {
      success: !serverError,
      clearedCount,
      message: !serverError
        ? `✓ Reset Total berhasil! ${clearedCount} data master & operasional dikosongkan menjadi 0 di seluruh sistem & Firebase Firestore (Akun Admin & Logo tetap aman).`
        : `Sebagian data lokal dibersihkan, namun cloud melaporkan: ${serverError}`,
      error: serverError,
    };
  };

  // Standardize student credentials using their NIS (contoh: 4321-2627298)
  const standardizeStudentCredentialsWithNis = async (
    classFilter?: string,
    options?: {
      format?: 'with-hyphen' | 'digits-only';
      passwordMode?: 'same-as-nis' | 'custom';
      customPassword?: string;
    }
  ): Promise<{
    success: boolean;
    updatedCount: number;
    message: string;
    error?: string;
  }> => {
    markMutation();
    const isAll = !classFilter || classFilter === 'ALL';
    const targetStudents = isAll
      ? [...students]
      : students.filter((s) => normalizeClassName(s.kelas) === normalizeClassName(classFilter));

    if (targetStudents.length === 0) {
      return {
        success: false,
        updatedCount: 0,
        message: 'Tidak ada data siswa yang cocok dengan filter kelas yang dipilih.',
      };
    }

    const format = options?.format || 'with-hyphen';
    const passwordMode = options?.passwordMode || 'same-as-nis';
    const customPassword = options?.customPassword?.trim();

    const nowIso = new Date().toISOString();
    const updatedStudentMap = new Map<string, StudentProfile>();
    const studentUsernameMap = new Map<string, { oldUsername: string; newUsername: string; newPassword: string }>();

    targetStudents.forEach((st, idx) => {
      let rawNis = (st.nis || '').trim();
      if (!rawNis) {
        const seq = String(idx + 1).padStart(3, '0');
        rawNis = `4321-2627${seq}`;
      }
      const newUsername = format === 'digits-only' ? rawNis.replace(/[^0-9]/g, '') : rawNis;
      const newPassword =
        passwordMode === 'custom' && customPassword
          ? customPassword
          : newUsername;

      const updatedSt: StudentProfile = {
        ...st,
        nis: rawNis,
        username: newUsername,
        updatedAt: nowIso,
      };
      updatedStudentMap.set(st.id, updatedSt);
      studentUsernameMap.set(st.id, {
        oldUsername: st.username,
        newUsername,
        newPassword,
      });
    });

    // 1. Update students state & storage
    const nextStudents = students.map((s) => updatedStudentMap.get(s.id) || s);
    setStudents(nextStudents);
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(nextStudents));
    } catch {}

    // 2. Update linked UserAccounts state & storage
    const nextAccounts = accounts.map((acc) => {
      if (acc.studentId && studentUsernameMap.has(acc.studentId)) {
        const cred = studentUsernameMap.get(acc.studentId)!;
        const st = updatedStudentMap.get(acc.studentId)!;
        return {
          ...acc,
          name: st.name,
          username: cred.newUsername,
          password: cred.newPassword,
          nis: st.nis,
          nisn: st.nisn,
          kelas: st.kelas,
          parentName: st.parentName,
          parentPhone: st.parentPhone,
          updatedAt: nowIso,
        };
      }
      return acc;
    });

    // Ensure all target students have an associated account in nextAccounts
    targetStudents.forEach((st) => {
      const cred = studentUsernameMap.get(st.id)!;
      const exists = nextAccounts.some(
        (a) => a.studentId === st.id || a.username.toLowerCase() === cred.newUsername.toLowerCase()
      );
      if (!exists) {
        nextAccounts.push({
          id: `usr-${st.id}`,
          name: st.name,
          username: cred.newUsername,
          password: cred.newPassword,
          role: UserRole.MURID,
          studentId: st.id,
          nis: st.nis,
          nisn: st.nisn,
          kelas: st.kelas,
          kelasDiampu: st.kelas,
          term: st.term,
          parentName: st.parentName,
          parentPhone: st.parentPhone,
          phone: st.parentPhone,
          nik: `NISN: ${st.nisn}`,
          jabatan: `Murid Kelas ${st.kelas} & Orang Tua (${st.parentName})`,
          updatedAt: nowIso,
        });
      }
    });

    setAccounts(nextAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(nextAccounts));
    } catch {}

    if (currentUser && currentUser.studentId && studentUsernameMap.has(currentUser.studentId)) {
      const cred = studentUsernameMap.get(currentUser.studentId)!;
      const updatedCur: UserAccount = {
        ...currentUser,
        username: cred.newUsername,
        password: cred.newPassword,
        updatedAt: nowIso,
      };
      setCurrentUser(updatedCur);
      try {
        localStorage.setItem('alazhar21_active_user', JSON.stringify(updatedCur));
      } catch {}
    }

    const updatedStudentsList = Array.from(updatedStudentMap.values());
    const updatedAccountsList = nextAccounts.filter(
      (a) => a.studentId && updatedStudentMap.has(a.studentId)
    );
    queuePendingUpsert('students', updatedStudentsList.map((s) => s.id));
    queuePendingUpsert('accounts', updatedAccountsList.map((a) => a.id));

    // 3. Sync to Cloud Firebase Firestore
    let syncError: string | undefined;
    if (isOnline) {
      setFirebaseSyncStatus('syncing');
      try {
        const [pgStudentsRes, pgUsersRes] = await Promise.all([
          bulkSyncStudentsLww(updatedStudentsList),
          syncUsersLww(updatedAccountsList),
        ]);
        if (pgStudentsRes.ok) clearPendingUpsert('students', updatedStudentsList.map((s) => s.id));
        if (pgUsersRes.ok) clearPendingUpsert('accounts', updatedAccountsList.map((a) => a.id));

        if (pgStudentsRes.conflictCount > 0) {
          const winMap = new Map(pgStudentsRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
          setStudents((prev) => prev.map((s) => winMap.get(s.id) || s));
        }
        if (pgUsersRes.conflictCount > 0) {
          const winMap = new Map(pgUsersRes.conflicts.map((c) => [c.resolvedRecord.id, c.resolvedRecord]));
          setAccounts((prev) => prev.map((a) => winMap.get(a.id) || a));
        }
        const ok = pgStudentsRes.ok && pgUsersRes.ok;
        const hadConflict = pgStudentsRes.conflictCount > 0 || pgUsersRes.conflictCount > 0;
        if (!ok) {
          syncError =
            pgStudentsRes.error ||
            pgUsersRes.error ||
            getLastSyncTransportState().lastError ||
            'Sebagian kredensial gagal disinkronkan ke cloud.';
        } else if (hadConflict) {
          handleServerLwwConflict('Kredensial Siswa');
        }
        recordSyncOutcome(ok, syncError, hadConflict ? undefined : 'Kredensial Siswa tersinkron Firebase');
      } catch (err: any) {
        console.warn('standardizeStudentCredentialsWithNis sync error:', err);
        syncError = err?.message || String(err);
        recordSyncOutcome(false, syncError);
      }
    } else {
      syncError = 'Perangkat sedang offline. Perubahan kredensial masuk antrean lokal.';
    }

    // 4. Broadcast across open tabs
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('alazhar21_realtime_channel');
        channel.postMessage({
          type: 'MASTER_USERS_SYNCED',
          payload: {
            students: nextStudents,
            accounts: nextAccounts,
            homeroomTeachers,
          },
        });
        channel.close();
      } catch {}
    }

    const targetLabel = isAll ? 'seluruh siswa (7A–9E)' : `siswa di Kelas ${classFilter}`;
    const exampleNis = targetStudents[0]?.nis || '4321-2627298';
    const message = `✓ Berhasil mengubah Username & Password ${targetStudents.length} ${targetLabel} menjadi NIS (contoh: ${exampleNis}). Seluruh akun otomatis tersinkron ke Firebase Firestore!`;

    return {
      success: true,
      updatedCount: targetStudents.length,
      message,
      error: syncError,
    };
  };

  // Set single student credentials to NIS
  const setSingleStudentCredentialsToNis = async (
    studentId: string,
    options?: {
      format?: 'with-hyphen' | 'digits-only';
      customPassword?: string;
    }
  ): Promise<{ success: boolean; message: string; error?: string }> => {
    const student = students.find((s) => s.id === studentId);
    if (!student) {
      return { success: false, message: 'Data siswa tidak ditemukan.' };
    }

    const format = options?.format || 'with-hyphen';
    const rawNis = (student.nis || '').trim() || '4321-2627001';
    const newUsername = format === 'digits-only' ? rawNis.replace(/[^0-9]/g, '') : rawNis;
    const newPassword = options?.customPassword?.trim() || newUsername;

    const res = await updateStudent(
      { ...student, username: newUsername, nis: rawNis },
      student.username,
      newPassword
    );

    if (res.success) {
      return {
        success: true,
        message: `✓ Berhasil mengatur Username dan Password ${student.name} menjadi NIS (${newUsername}).`,
      };
    }
    return {
      success: false,
      message: res.error || 'Gagal memperbarui kredensial siswa.',
      error: res.error,
    };
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        accounts,
        isLoginPageOpen,
        setIsLoginPageOpen,
        loginWithAccount,
        loginWithCredentials,
        logout,
        homeroomTeachers,
        addHomeroomTeacher,
        updateHomeroomTeacher,
        deleteHomeroomTeacher,
        getHomeroomTeacherByClass,
        syncHomeroomTeachersToFirestore,
        syncStudentsToFirestore,
        students,
        deletedStudentIds,
        selectedStudentId,
        setSelectedStudentId,
        selectedDate,
        setSelectedDate,
        addStudent,
        updateStudent,
        deleteStudent,
        addUserAccount,
        updateUserAccount,
        deleteUserAccount,
        syncUsersWithMasterData,
        syncTahfizhAndAdabData,
        syncAllDataNow,
        importUsersFromCsv,
        dailyLogs,
        getStudentDateLog,
        getDailyLog: getStudentDateLog,
        saveDailyLog,
        examRecords,
        getStudentExam,
        saveStudentExam,
        schoolSettings,
        updateSchoolSettings,
        reportOverrides,
        updateReportOverride,
        bulkUpdateReportOverrides,
        computeStudentReportRows,
        calendarEvents,
        addCalendarEvent,
        deleteCalendarEvent,
        notifications,
        sendInstantReminder,
        markNotificationRead,
        markAllNotificationsRead,
        focusModeEnabled,
        setFocusModeEnabled,
        focusReferenceTime,
        setFocusReferenceTime,
        focusAlerts,
        dismissedFocusAlertIds,
        dismissFocusAlert,
        resetDismissedFocusAlerts,
        sendGentleFocusNotification,
        isOnline,
        simulatedOffline,
        setSimulatedOffline,
        offlineQueue,
        syncOfflineDataNow,
        darkMode,
        setDarkMode,
        colorTheme,
        setColorTheme,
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
        uploadedFlipbooks,
        addUploadedFlipbook,
        deleteUploadedFlipbook,
        attendanceRecords,
        waAttendanceLogs,
        recordStudentAttendanceScan,
        deleteAttendanceRecord,
        driveSyncRecords,
        addDriveSyncRecord,
        importFullStateBackup,
        firebaseUser,
        firebaseSyncStatus,
        firebaseDatabaseId,
        lastSyncTime,
        syncTransportMode,
        lastSyncError,
        pendingSyncCount,
        flushPendingSyncs,
        signInWithGoogle,
        signOutFirebase,
        syncAllToFirestore,
        pullAllDataFromFirestore,
        resetOperationalData,
        resetAllMasterAndOperationalData,
        standardizeStudentCredentialsWithNis,
        setSingleStudentCredentialsToNis,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};
