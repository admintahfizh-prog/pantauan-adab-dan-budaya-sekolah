/**
 * Hostinger MySQL Frontend Sync Service
 * Connects the React application directly to the Hostinger PHP MySQL API (/api.php)
 * Firebase is fully disconnected.
 */

import {
  BudayaAwardRecord,
  BudayaViolationRecord,
  CalendarEvent,
  DailyLog,
  HomeroomTeacher,
  SchoolSettings,
  StudentAttendanceRecord,
  StudentExamRecord,
  StudentProfile,
  StudentReportOverride,
  UserAccount,
} from '../types';

export type SyncTransportMode = 'mysql' | 'firestore' | 'offline';

export interface SyncWriteResult<T = any> {
  ok: boolean;
  conflictResolved?: boolean;
  winner?: 'firebase' | 'supabase' | 'client' | 'mysql';
  serverUpdatedAt?: string;
  resolvedRecord?: T;
  error?: string;
  noBackend?: boolean;
}

export interface BulkSyncWriteResult<T = any> {
  ok: boolean;
  conflictCount: number;
  conflicts: Array<{
    id: string;
    winner: 'firebase' | 'supabase' | 'mysql';
    serverUpdatedAt?: string;
    resolvedRecord: T;
  }>;
  resolvedRecords: T[];
  error?: string;
  noBackend?: boolean;
}

export interface FirestoreBootstrapData {
  students: StudentProfile[];
  homeroomTeachers: HomeroomTeacher[];
  homeroomTeachersInitialized?: boolean;
  dailyLogs: DailyLog[];
  schoolSettings: SchoolSettings | null;
  examRecords: StudentExamRecord[];
  budayaAwards: BudayaAwardRecord[];
  budayaViolations: BudayaViolationRecord[];
  calendarEvents: CalendarEvent[];
  studentAttendances: StudentAttendanceRecord[];
  reportOverrides: Record<string, StudentReportOverride>;
  reportOverridesInitialized?: boolean;
  users: UserAccount[];
}

const DEFAULT_API_PATH = '/api.php';
let mysqlApiBaseUrl =
  typeof window !== 'undefined'
    ? localStorage.getItem('alazhar_mysql_api_url') || DEFAULT_API_PATH
    : DEFAULT_API_PATH;

let lastSyncTransportState: {
  mode: SyncTransportMode;
  lastError: string | null;
  phpNotActive?: boolean;
} = {
  mode: 'offline',
  lastError: null,
  phpNotActive: false,
};

export function setMysqlApiBaseUrl(url: string) {
  const cleaned = url.trim() || DEFAULT_API_PATH;
  mysqlApiBaseUrl = cleaned;
  lastSyncTransportState = {
    mode: 'offline',
    lastError: null,
    phpNotActive: false,
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem('alazhar_mysql_api_url', cleaned);
  }
}

export function getMysqlApiBaseUrl(): string {
  return mysqlApiBaseUrl;
}

export function getLastSyncTransportState() {
  return { ...lastSyncTransportState };
}

interface SafeApiResponse {
  ok: boolean;
  json: any | null;
  noPhpRuntime?: boolean;
  error?: string;
}

async function callMysqlApi(
  action: string,
  method: 'GET' | 'POST' = 'GET',
  payload?: unknown
): Promise<SafeApiResponse> {
  try {
    const separator = mysqlApiBaseUrl.includes('?') ? '&' : '?';
    const url = `${mysqlApiBaseUrl}${separator}action=${encodeURIComponent(action)}`;
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      ...(method === 'POST' ? { body: JSON.stringify(payload ?? {}) } : {}),
    });

    const rawText = await res.text();
    const trimmed = rawText.trim();

    // Detect non-executed PHP file or HTML SPA fallback (e.g., Vite/Node preview server)
    if (
      !trimmed ||
      trimmed.startsWith('<?php') ||
      trimmed.startsWith('<?') ||
      trimmed.startsWith('<')
    ) {
      const msg =
        'Server preview berjalan di Node.js (PHP MySQL aktif setelah upload dist + api.php ke Hostinger). Data tersimpan aman di browser ini.';
      lastSyncTransportState = { mode: 'offline', lastError: msg, phpNotActive: true };
      return { ok: false, json: null, noPhpRuntime: true, error: msg };
    }

    let parsed: any = null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      const msg = `Respons server bukan JSON yang valid (HTTP ${res.status}).`;
      lastSyncTransportState = { mode: 'offline', lastError: msg, phpNotActive: true };
      return { ok: false, json: null, noPhpRuntime: true, error: msg };
    }

    if (parsed?.phpNotActive) {
      const msg =
        parsed.error ||
        'Preview ini berjalan di server Node.js (PHP MySQL aktif otomatis setelah diunggah ke Hostinger).';
      lastSyncTransportState = { mode: 'offline', lastError: msg, phpNotActive: true };
      return { ok: false, json: parsed, noPhpRuntime: true, error: msg };
    }

    if (!res.ok || !parsed?.success) {
      const msg = parsed?.error || `HTTP ${res.status} dari server MySQL Hostinger.`;
      lastSyncTransportState = { mode: 'mysql', lastError: msg, phpNotActive: false };
      return { ok: false, json: parsed, error: msg };
    }

    lastSyncTransportState = { mode: 'mysql', lastError: null, phpNotActive: false };
    return { ok: true, json: parsed };
  } catch (err) {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const msg = isOffline
      ? 'Perangkat sedang offline.'
      : err instanceof Error
      ? err.message
      : String(err);
    lastSyncTransportState = { mode: 'offline', lastError: msg, phpNotActive: false };
    return { ok: false, json: null, error: msg };
  }
}

export async function fetchBootstrapFromMysql(): Promise<FirestoreBootstrapData | null> {
  const res = await callMysqlApi('bootstrap', 'GET');
  if (res.ok && res.json?.data) {
    const d = res.json.data;
    return {
      students: Array.isArray(d.students) ? d.students : [],
      homeroomTeachers: Array.isArray(d.teachers)
        ? d.teachers
        : Array.isArray(d.homeroomTeachers)
        ? d.homeroomTeachers
        : [],
      homeroomTeachersInitialized: true,
      dailyLogs: Array.isArray(d.dailyLogs) ? d.dailyLogs : [],
      schoolSettings: d.schoolSettings || null,
      examRecords: Array.isArray(d.examRecords) ? d.examRecords : [],
      budayaAwards: Array.isArray(d.budayaAwards) ? d.budayaAwards : [],
      budayaViolations: Array.isArray(d.budayaViolations) ? d.budayaViolations : [],
      calendarEvents: Array.isArray(d.calendarEvents) ? d.calendarEvents : [],
      studentAttendances: Array.isArray(d.studentAttendances) ? d.studentAttendances : [],
      reportOverrides: d.reportOverrides && typeof d.reportOverrides === 'object' ? d.reportOverrides : {},
      reportOverridesInitialized: true,
      users: Array.isArray(d.users) ? d.users : [],
    };
  }
  return null;
}

export async function syncDailyLogToMysql(log: DailyLog): Promise<SyncWriteResult<DailyLog>> {
  const res = await callMysqlApi('sync_dailylog', 'POST', { log });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: log,
    error: res.error,
  };
}

export async function bulkSyncDailyLogsToMysql(
  logs: DailyLog[]
): Promise<BulkSyncWriteResult<DailyLog>> {
  if (!logs.length) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  const res = await callMysqlApi('bulk_sync_dailylogs', 'POST', { logs });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictCount: 0,
    conflicts: [],
    resolvedRecords: res.ok ? logs : [],
    error: res.error,
  };
}

export async function syncStudentToMysql(
  student: StudentProfile
): Promise<SyncWriteResult<StudentProfile>> {
  const res = await callMysqlApi('sync_student', 'POST', { student });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: student,
    error: res.error,
  };
}

export async function bulkSyncStudentsToMysql(
  students: StudentProfile[]
): Promise<BulkSyncWriteResult<StudentProfile>> {
  if (!students.length) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  const res = await callMysqlApi('bulk_sync_students', 'POST', { students });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictCount: 0,
    conflicts: [],
    resolvedRecords: res.ok ? students : [],
    error: res.error,
  };
}

export async function deleteStudentFromMysql(studentId: string): Promise<boolean> {
  const res = await callMysqlApi('delete_student', 'POST', { id: studentId });
  return res.ok;
}

export async function syncSettingsToMysql(
  settings: SchoolSettings
): Promise<SyncWriteResult<SchoolSettings>> {
  const res = await callMysqlApi('sync_settings', 'POST', { settings });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: settings,
    error: res.error,
  };
}

export async function syncTeacherToMysql(
  teacher: HomeroomTeacher
): Promise<SyncWriteResult<HomeroomTeacher>> {
  const res = await callMysqlApi('sync_teacher', 'POST', { teacher });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: teacher,
    error: res.error,
  };
}

export async function bulkSyncTeachersToMysql(
  teachers: HomeroomTeacher[]
): Promise<BulkSyncWriteResult<HomeroomTeacher>> {
  if (!teachers.length) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  const res = await callMysqlApi('bulk_sync_teachers', 'POST', { teachers });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictCount: 0,
    conflicts: [],
    resolvedRecords: res.ok ? teachers : [],
    error: res.error,
  };
}

export async function syncExamRecordToMysql(
  record: StudentExamRecord
): Promise<SyncWriteResult<StudentExamRecord>> {
  const res = await callMysqlApi('sync_exam', 'POST', { record });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: record,
    error: res.error,
  };
}

export async function syncAwardToMysql(
  award: BudayaAwardRecord
): Promise<SyncWriteResult<BudayaAwardRecord>> {
  const res = await callMysqlApi('sync_award', 'POST', { award });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: award,
    error: res.error,
  };
}

export async function syncViolationToMysql(
  violation: BudayaViolationRecord
): Promise<SyncWriteResult<BudayaViolationRecord>> {
  const res = await callMysqlApi('sync_violation', 'POST', { violation });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: violation,
    error: res.error,
  };
}

export async function syncCalendarToMysql(
  event: CalendarEvent
): Promise<SyncWriteResult<CalendarEvent>> {
  const res = await callMysqlApi('sync_calendar', 'POST', { event });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: event,
    error: res.error,
  };
}

export async function syncAttendanceToMysql(
  attendance: StudentAttendanceRecord
): Promise<SyncWriteResult<StudentAttendanceRecord>> {
  const res = await callMysqlApi('sync_attendance', 'POST', { attendance });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: attendance,
    error: res.error,
  };
}

export async function syncReportOverrideToMysql(
  studentId: string,
  data: StudentReportOverride | any
): Promise<SyncWriteResult<StudentReportOverride>> {
  const res = await callMysqlApi('sync_report_override', 'POST', { studentId, data });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictResolved: res.ok,
    winner: 'mysql',
    resolvedRecord: data,
    error: res.error,
  };
}

export async function syncUsersToMysql(
  users: UserAccount[]
): Promise<BulkSyncWriteResult<UserAccount>> {
  if (!users.length) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  const res = await callMysqlApi('sync_users', 'POST', { users });
  return {
    ok: res.ok,
    noBackend: res.noPhpRuntime,
    conflictCount: 0,
    conflicts: [],
    resolvedRecords: res.ok ? users : [],
    error: res.error,
  };
}

// LWW & Postgres Compatibility aliases
export const syncDailyLogLww = syncDailyLogToMysql;
export const bulkSyncDailyLogsLww = bulkSyncDailyLogsToMysql;
export const syncStudentLww = syncStudentToMysql;
export const bulkSyncStudentsLww = bulkSyncStudentsToMysql;
export const syncTeacherLww = syncTeacherToMysql;
export const bulkSyncTeachersLww = bulkSyncTeachersToMysql;
export const syncSettingsLww = syncSettingsToMysql;
export const syncExamRecordLww = syncExamRecordToMysql;
export const syncAwardLww = syncAwardToMysql;
export const syncViolationLww = syncViolationToMysql;
export const syncCalendarLww = syncCalendarToMysql;
export const syncAttendanceLww = syncAttendanceToMysql;
export const syncReportOverrideLww = syncReportOverrideToMysql;
export const syncUsersLww = syncUsersToMysql;

export type PostgresBootstrapData = FirestoreBootstrapData;
export const fetchBootstrapFromPostgres = fetchBootstrapFromMysql;
export const syncDailyLogToPostgres = async (log: DailyLog) => (await syncDailyLogToMysql(log)).ok;
export const bulkSyncDailyLogsToPostgres = async (logs: DailyLog[]) =>
  (await bulkSyncDailyLogsToMysql(logs)).ok;
export const syncStudentToPostgres = async (s: StudentProfile) => (await syncStudentToMysql(s)).ok;
export const bulkSyncStudentsToPostgres = async (arr: StudentProfile[]) =>
  (await bulkSyncStudentsToMysql(arr)).ok;
export const deleteStudentFromPostgres = async (id: string, _arg2?: any) =>
  deleteStudentFromMysql(id);
export const syncSettingsToPostgres = async (st: SchoolSettings) =>
  (await syncSettingsToMysql(st)).ok;

export const syncTeacherToPostgres = async (t: HomeroomTeacher) =>
  (await syncTeacherToMysql(t)).ok;
export const bulkSyncTeachersToPostgres = async (arr: HomeroomTeacher[]) =>
  (await bulkSyncTeachersToMysql(arr)).ok;
export const deleteTeacherFromPostgres = async (id: string, _arg2?: any) =>
  (await callMysqlApi('delete_teacher', 'POST', { id })).ok;
export const syncExamRecordToPostgres = async (ex: StudentExamRecord) =>
  (await syncExamRecordToMysql(ex)).ok;
export const syncAwardToPostgres = async (aw: BudayaAwardRecord) =>
  (await syncAwardToMysql(aw)).ok;
export const deleteAwardFromPostgres = async (id: string, _arg2?: any) =>
  (await callMysqlApi('delete_award', 'POST', { id })).ok;
export const syncViolationToPostgres = async (v: BudayaViolationRecord) =>
  (await syncViolationToMysql(v)).ok;
export const deleteViolationFromPostgres = async (id: string, _arg2?: any) =>
  (await callMysqlApi('delete_violation', 'POST', { id })).ok;
export const syncCalendarToPostgres = async (ev: CalendarEvent) =>
  (await syncCalendarToMysql(ev)).ok;
export const deleteCalendarFromPostgres = async (id: string, _arg2?: any) =>
  (await callMysqlApi('delete_calendar', 'POST', { id })).ok;
export const syncAttendanceToPostgres = async (att: StudentAttendanceRecord) =>
  (await syncAttendanceToMysql(att)).ok;
export const deleteAttendanceFromPostgres = async (id: string, _arg2?: any) =>
  (await callMysqlApi('delete_attendance', 'POST', { id })).ok;
export const syncReportOverrideToPostgres = async (id: string, data: any) =>
  (await syncReportOverrideToMysql(id, data)).ok;
export const syncUsersToPostgres = async (users: UserAccount[]) =>
  (await syncUsersToMysql(users)).ok;
export const deleteUserFromPostgres = async (uid: string, username?: string) =>
  (await callMysqlApi('delete_user', 'POST', { uid, username })).ok;
export const resetOperationalPostgres = async (
  payload?: any
): Promise<{ ok: boolean; error?: string }> => {
  const res = await callMysqlApi('reset_operational', 'POST', payload);
  return { ok: res.ok, error: res.error };
};
export const resetAllMasterPostgres = async (
  payload?: any
): Promise<{ ok: boolean; error?: string }> => {
  const res = await callMysqlApi('reset_master', 'POST', payload);
  return { ok: res.ok, error: res.error };
};
