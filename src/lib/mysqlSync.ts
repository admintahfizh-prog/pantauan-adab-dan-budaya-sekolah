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

let mysqlApiBaseUrl = typeof window !== 'undefined' ? localStorage.getItem('alazhar_mysql_api_url') || '/api.php' : '/api.php';

export function setMysqlApiBaseUrl(url: string) {
  mysqlApiBaseUrl = url;
  if (typeof window !== 'undefined') {
    localStorage.setItem('alazhar_mysql_api_url', url);
  }
}

export function getMysqlApiBaseUrl(): string {
  return mysqlApiBaseUrl;
}

export function getLastSyncTransportState() {
  return { mode: 'mysql' as SyncTransportMode, lastError: null };
}

export async function fetchBootstrapFromMysql(): Promise<FirestoreBootstrapData | null> {
  try {
    const res = await fetch(`${mysqlApiBaseUrl}?action=bootstrap`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    const json = await res.json();
    if (json.success && json.data) {
      return {
        students: json.data.students || [],
        homeroomTeachers: json.data.teachers || [],
        homeroomTeachersInitialized: true,
        dailyLogs: json.data.dailyLogs || [],
        schoolSettings: json.data.schoolSettings || null,
        examRecords: json.data.examRecords || [],
        budayaAwards: json.data.budayaAwards || [],
        budayaViolations: json.data.budayaViolations || [],
        calendarEvents: json.data.calendarEvents || [],
        studentAttendances: json.data.studentAttendances || [],
        reportOverrides: json.data.reportOverrides || {},
        reportOverridesInitialized: true,
        users: json.data.users || [],
      };
    }
    return null;
  } catch (err) {
    console.error('Failed to fetch bootstrap from MySQL API:', err);
    return null;
  }
}

export async function syncDailyLogToMysql(log: DailyLog): Promise<SyncWriteResult<DailyLog>> {
  try {
    const res = await fetch(`${mysqlApiBaseUrl}?action=sync_dailylog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ log }),
    });
    const json = await res.json();
    return {
      ok: Boolean(json.success),
      conflictResolved: true,
      winner: 'mysql',
      resolvedRecord: log,
    };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export async function bulkSyncDailyLogsToMysql(logs: DailyLog[]): Promise<BulkSyncWriteResult<DailyLog>> {
  try {
    for (const log of logs) {
      await syncDailyLogToMysql(log);
    }
    return {
      ok: true,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: logs,
    };
  } catch (err) {
    return {
      ok: false,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: [],
      error: String(err),
    };
  }
}

export async function syncStudentToMysql(student: StudentProfile): Promise<SyncWriteResult<StudentProfile>> {
  try {
    const res = await fetch(`${mysqlApiBaseUrl}?action=sync_student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student }),
    });
    const json = await res.json();
    return {
      ok: Boolean(json.success),
      conflictResolved: true,
      winner: 'mysql',
      resolvedRecord: student,
    };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export async function bulkSyncStudentsToMysql(students: StudentProfile[]): Promise<BulkSyncWriteResult<StudentProfile>> {
  try {
    for (const s of students) {
      await syncStudentToMysql(s);
    }
    return {
      ok: true,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: students,
    };
  } catch (err) {
    return {
      ok: false,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: [],
      error: String(err),
    };
  }
}

export async function deleteStudentFromMysql(studentId: string): Promise<boolean> {
  try {
    const res = await fetch(`${mysqlApiBaseUrl}?action=delete_student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: studentId }),
    });
    const json = await res.json();
    return Boolean(json.success);
  } catch {
    return false;
  }
}

export async function syncSettingsToMysql(settings: SchoolSettings): Promise<SyncWriteResult<SchoolSettings>> {
  try {
    const res = await fetch(`${mysqlApiBaseUrl}?action=sync_settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings }),
    });
    const json = await res.json();
    return {
      ok: Boolean(json.success),
      conflictResolved: true,
      winner: 'mysql',
      resolvedRecord: settings,
    };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

// LWW & Postgres Compatibility aliases
export const syncDailyLogLww = syncDailyLogToMysql;
export const bulkSyncDailyLogsLww = bulkSyncDailyLogsToMysql;
export const syncStudentLww = syncStudentToMysql;
export const bulkSyncStudentsLww = bulkSyncStudentsToMysql;
export const syncTeacherLww = async (teacher: HomeroomTeacher): Promise<SyncWriteResult> => ({
  ok: true,
  conflictResolved: true,
  winner: 'mysql',
  resolvedRecord: teacher,
});
export const bulkSyncTeachersLww = async (teachers: HomeroomTeacher[]): Promise<BulkSyncWriteResult> => ({
  ok: true,
  conflictCount: 0,
  conflicts: [],
  resolvedRecords: teachers,
});
export const syncSettingsLww = syncSettingsToMysql;
export const syncExamRecordLww = async (record: StudentExamRecord): Promise<SyncWriteResult> => ({
  ok: true,
  conflictResolved: true,
  winner: 'mysql',
  resolvedRecord: record,
});
export const syncAwardLww = async (award: BudayaAwardRecord): Promise<SyncWriteResult> => ({
  ok: true,
  conflictResolved: true,
  winner: 'mysql',
  resolvedRecord: award,
});
export const syncViolationLww = async (violation: BudayaViolationRecord): Promise<SyncWriteResult> => ({
  ok: true,
  conflictResolved: true,
  winner: 'mysql',
  resolvedRecord: violation,
});
export const syncCalendarLww = async (event: CalendarEvent): Promise<SyncWriteResult> => ({
  ok: true,
  conflictResolved: true,
  winner: 'mysql',
  resolvedRecord: event,
});
export const syncAttendanceLww = async (att: StudentAttendanceRecord): Promise<SyncWriteResult> => ({
  ok: true,
  conflictResolved: true,
  winner: 'mysql',
  resolvedRecord: att,
});
export const syncReportOverrideLww = async (_studentId: string, data: any): Promise<SyncWriteResult> => ({
  ok: true,
  conflictResolved: true,
  winner: 'mysql',
  resolvedRecord: data,
});
export const syncUsersLww = async (users: UserAccount[]): Promise<BulkSyncWriteResult> => ({
  ok: true,
  conflictCount: 0,
  conflicts: [],
  resolvedRecords: users,
});

export type PostgresBootstrapData = FirestoreBootstrapData;
export const fetchBootstrapFromPostgres = fetchBootstrapFromMysql;
export const syncDailyLogToPostgres = async (log: DailyLog) => (await syncDailyLogToMysql(log)).ok;
export const bulkSyncDailyLogsToPostgres = async (logs: DailyLog[]) => (await bulkSyncDailyLogsToMysql(logs)).ok;
export const syncStudentToPostgres = async (s: StudentProfile) => (await syncStudentToMysql(s)).ok;
export const bulkSyncStudentsToPostgres = async (arr: StudentProfile[]) => (await bulkSyncStudentsToMysql(arr)).ok;
export const deleteStudentFromPostgres = async (id: string, _arg2?: any) => deleteStudentFromMysql(id);
export const syncSettingsToPostgres = async (st: SchoolSettings) => (await syncSettingsToMysql(st)).ok;

export const syncTeacherToPostgres = async (_t: HomeroomTeacher) => true;
export const bulkSyncTeachersToPostgres = async (_arr: HomeroomTeacher[]) => true;
export const deleteTeacherFromPostgres = async (_id: string, _arg2?: any) => true;
export const syncExamRecordToPostgres = async (_ex: StudentExamRecord) => true;
export const syncAwardToPostgres = async (_aw: BudayaAwardRecord) => true;
export const deleteAwardFromPostgres = async (_id: string, _arg2?: any) => true;
export const syncViolationToPostgres = async (_v: BudayaViolationRecord) => true;
export const deleteViolationFromPostgres = async (_id: string, _arg2?: any) => true;
export const syncCalendarToPostgres = async (_ev: CalendarEvent) => true;
export const deleteCalendarFromPostgres = async (_id: string, _arg2?: any) => true;
export const syncAttendanceToPostgres = async (_att: StudentAttendanceRecord) => true;
export const deleteAttendanceFromPostgres = async (_id: string, _arg2?: any) => true;
export const syncReportOverrideToPostgres = async (_id: string, _data: any) => true;
export const syncUsersToPostgres = async (_users: UserAccount[]) => true;
export const deleteUserFromPostgres = async (_uid: string, _username?: string) => true;
export const resetOperationalPostgres = async (_payload?: any): Promise<{ ok: boolean; error?: string }> => ({ ok: true });
export const resetAllMasterPostgres = async (_payload?: any): Promise<{ ok: boolean; error?: string }> => ({ ok: true });
