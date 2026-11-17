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
import { isSupabaseConfigured } from './supabaseClient.ts';
import * as supabaseDirect from './supabaseSync.ts';

export interface PostgresBootstrapData {
  students: StudentProfile[];
  homeroomTeachers: HomeroomTeacher[];
  dailyLogs: DailyLog[];
  schoolSettings: SchoolSettings | null;
  examRecords: StudentExamRecord[];
  budayaAwards: BudayaAwardRecord[];
  budayaViolations: BudayaViolationRecord[];
  calendarEvents: CalendarEvent[];
  studentAttendances: StudentAttendanceRecord[];
  reportOverrides: Record<string, any>;
  users: UserAccount[];
}

export interface SyncWriteResult<T = any> {
  ok: boolean;
  conflictResolved?: boolean;
  winner?: 'supabase' | 'client';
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
    winner: 'supabase';
    serverUpdatedAt?: string;
    resolvedRecord: T;
  }>;
  resolvedRecords: T[];
  error?: string;
  noBackend?: boolean;
}

export type SyncTransportMode = 'api' | 'supabase-direct' | 'no-backend' | 'offline';

let lastSyncTransportState: {
  mode: SyncTransportMode;
  lastError: string | null;
} = {
  mode: 'api',
  lastError: null,
};

export function getLastSyncTransportState() {
  return { ...lastSyncTransportState };
}

function resolveApiUrl(path: string): string {
  const configuredBase = ((import.meta as any).env?.VITE_API_BASE_URL as string | undefined) || '';
  const cleanBase = configuredBase.trim().replace(/\/+$/, '');
  return cleanBase ? `${cleanBase}${path}` : path;
}

const NO_BACKEND_ERROR_MSG =
  'Server API (/api/*) tidak tersedia pada hosting statis ini dan VITE_SUPABASE_ANON_KEY belum dikonfigurasi. Data baru hanya tersimpan di browser ini (localStorage) dan belum masuk ke Supabase.';

async function parseApiJsonResponse(res: Response): Promise<{
  ok: boolean;
  noBackend: boolean;
  json: any;
  error?: string;
}> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json');

  if (!isJson) {
    // Hostinger .htaccess SPA fallback returns HTTP 200 text/html for unknown /api/* paths
    return {
      ok: false,
      noBackend: true,
      json: null,
      error: NO_BACKEND_ERROR_MSG,
    };
  }

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    return {
      ok: false,
      noBackend: true,
      json: null,
      error: NO_BACKEND_ERROR_MSG,
    };
  }

  if (!res.ok || !json || json.success === false) {
    return {
      ok: false,
      noBackend: res.status === 404,
      json,
      error: json?.error || `HTTP ${res.status}`,
    };
  }

  return { ok: true, noBackend: false, json };
}

function updateTransportOnSuccess(mode: 'api' | 'supabase-direct') {
  lastSyncTransportState = { mode, lastError: null };
}

function updateTransportOnFailure(noBackend: boolean, error: string) {
  lastSyncTransportState = {
    mode: noBackend ? 'no-backend' : 'offline',
    lastError: error,
  };
}

async function postJsonWithLww<T>(
  path: string,
  payload: unknown,
  directFallback?: () => Promise<SyncWriteResult<T>>
): Promise<SyncWriteResult<T>> {
  try {
    const res = await fetch(resolveApiUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await parseApiJsonResponse(res);
    if (parsed.ok) {
      updateTransportOnSuccess('api');
      return {
        ok: true,
        conflictResolved: Boolean(parsed.json?.conflictResolved),
        winner: parsed.json?.winner,
        serverUpdatedAt: parsed.json?.serverUpdatedAt,
        resolvedRecord: parsed.json?.resolvedRecord,
      };
    }

    if (parsed.noBackend && isSupabaseConfigured && directFallback) {
      const fbRes = await directFallback();
      if (fbRes.ok) {
        updateTransportOnSuccess('supabase-direct');
        return fbRes;
      }
      updateTransportOnFailure(false, fbRes.error || 'Gagal menulis langsung ke Supabase');
      return fbRes;
    }

    const errMsg = parsed.error || `HTTP ${res.status}`;
    updateTransportOnFailure(parsed.noBackend, errMsg);
    return {
      ok: false,
      noBackend: parsed.noBackend,
      error: errMsg,
    };
  } catch (err: any) {
    if (isSupabaseConfigured && directFallback) {
      const fbRes = await directFallback();
      if (fbRes.ok) {
        updateTransportOnSuccess('supabase-direct');
        return fbRes;
      }
      updateTransportOnFailure(false, fbRes.error || 'Gagal menulis langsung ke Supabase');
      return fbRes;
    }
    const errMsg = err?.message || String(err);
    updateTransportOnFailure(false, errMsg);
    return { ok: false, error: errMsg };
  }
}

async function deleteViaApiWithFallback(
  path: string,
  directFallback?: () => Promise<boolean>
): Promise<{ ok: boolean; noBackend?: boolean; error?: string }> {
  try {
    const res = await fetch(resolveApiUrl(path), { method: 'DELETE' });
    const parsed = await parseApiJsonResponse(res);
    if (parsed.ok) {
      updateTransportOnSuccess('api');
      return { ok: true };
    }
    if (parsed.noBackend && isSupabaseConfigured && directFallback) {
      const ok = await directFallback();
      if (ok) {
        updateTransportOnSuccess('supabase-direct');
        return { ok: true };
      }
      updateTransportOnFailure(false, 'Gagal menghapus data di Supabase');
      return { ok: false, error: 'Gagal menghapus data di Supabase' };
    }
    const errMsg = parsed.error || `HTTP ${res.status}`;
    updateTransportOnFailure(parsed.noBackend, errMsg);
    return { ok: false, noBackend: parsed.noBackend, error: errMsg };
  } catch (err: any) {
    if (isSupabaseConfigured && directFallback) {
      const ok = await directFallback();
      if (ok) {
        updateTransportOnSuccess('supabase-direct');
        return { ok: true };
      }
    }
    const errMsg = err?.message || String(err);
    updateTransportOnFailure(false, errMsg);
    return { ok: false, error: errMsg };
  }
}

export async function fetchBootstrapFromPostgres(): Promise<PostgresBootstrapData | null> {
  try {
    const res = await fetch(resolveApiUrl('/api/bootstrap'), { cache: 'no-store' });
    const parsed = await parseApiJsonResponse(res);
    if (parsed.ok && parsed.json?.data) {
      updateTransportOnSuccess('api');
      return parsed.json.data;
    }

    if (parsed.noBackend && isSupabaseConfigured) {
      const sbData = await supabaseDirect.fetchBootstrapFromSupabase();
      if (sbData) {
        updateTransportOnSuccess('supabase-direct');
        return sbData;
      }
    }

    updateTransportOnFailure(parsed.noBackend, parsed.error || 'Gagal memuat data bootstrap');
    return null;
  } catch (err: any) {
    if (isSupabaseConfigured) {
      const sbData = await supabaseDirect.fetchBootstrapFromSupabase();
      if (sbData) {
        updateTransportOnSuccess('supabase-direct');
        return sbData;
      }
    }
    updateTransportOnFailure(false, err?.message || String(err));
    return null;
  }
}

export async function syncDailyLogLww(log: DailyLog): Promise<SyncWriteResult<DailyLog>> {
  return postJsonWithLww<DailyLog>('/api/daily-logs', log, () =>
    supabaseDirect.syncDailyLogToSupabase(log)
  );
}

export async function syncDailyLogToPostgres(log: DailyLog): Promise<boolean> {
  const res = await syncDailyLogLww(log);
  return res.ok;
}

export async function bulkSyncDailyLogsLww(logs: DailyLog[]): Promise<BulkSyncWriteResult<DailyLog>> {
  if (!logs || logs.length === 0) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  try {
    const CHUNK = 150;
    const allConflicts: BulkSyncWriteResult<DailyLog>['conflicts'] = [];
    const allResolved: DailyLog[] = [];
    for (let i = 0; i < logs.length; i += CHUNK) {
      const slice = logs.slice(i, i + CHUNK);
      const res = await fetch(resolveApiUrl('/api/daily-logs/bulk'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ logs: slice }),
      });
      const parsed = await parseApiJsonResponse(res);
      if (!parsed.ok) {
        if (parsed.noBackend && isSupabaseConfigured) {
          const fbRes = await supabaseDirect.bulkSyncDailyLogsToSupabase(logs);
          if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
          else updateTransportOnFailure(false, fbRes.error || 'Gagal bulk sync log ke Supabase');
          return fbRes;
        }
        const errMsg = parsed.error || `HTTP ${res.status}`;
        updateTransportOnFailure(parsed.noBackend, errMsg);
        return {
          ok: false,
          noBackend: parsed.noBackend,
          conflictCount: allConflicts.length,
          conflicts: allConflicts,
          resolvedRecords: allResolved,
          error: errMsg,
        };
      }
      if (Array.isArray(parsed.json?.conflicts)) allConflicts.push(...parsed.json.conflicts);
      if (Array.isArray(parsed.json?.resolvedRecords)) allResolved.push(...parsed.json.resolvedRecords);
    }
    updateTransportOnSuccess('api');
    return {
      ok: true,
      conflictCount: allConflicts.length,
      conflicts: allConflicts,
      resolvedRecords: allResolved,
    };
  } catch (err: any) {
    if (isSupabaseConfigured) {
      const fbRes = await supabaseDirect.bulkSyncDailyLogsToSupabase(logs);
      if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
      return fbRes;
    }
    const errMsg = err?.message || String(err);
    updateTransportOnFailure(false, errMsg);
    return {
      ok: false,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: [],
      error: errMsg,
    };
  }
}

export async function bulkSyncDailyLogsToPostgres(logs: DailyLog[]): Promise<boolean> {
  const res = await bulkSyncDailyLogsLww(logs);
  return res.ok;
}

export async function syncStudentLww(student: StudentProfile): Promise<SyncWriteResult<StudentProfile>> {
  return postJsonWithLww<StudentProfile>('/api/students', student, () =>
    supabaseDirect.syncStudentToSupabase(student)
  );
}

export async function syncStudentToPostgres(student: StudentProfile): Promise<boolean> {
  const res = await syncStudentLww(student);
  return res.ok;
}

export async function bulkSyncStudentsLww(
  students: StudentProfile[]
): Promise<BulkSyncWriteResult<StudentProfile>> {
  if (!students || students.length === 0) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  try {
    const CHUNK = 150;
    const allConflicts: BulkSyncWriteResult<StudentProfile>['conflicts'] = [];
    const allResolved: StudentProfile[] = [];
    for (let i = 0; i < students.length; i += CHUNK) {
      const chunk = students.slice(i, i + CHUNK);
      const res = await fetch(resolveApiUrl('/api/students/bulk'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: chunk }),
      });
      const parsed = await parseApiJsonResponse(res);
      if (!parsed.ok) {
        if (parsed.noBackend && isSupabaseConfigured) {
          const fbRes = await supabaseDirect.bulkSyncStudentsToSupabase(students);
          if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
          else updateTransportOnFailure(false, fbRes.error || 'Gagal bulk sync siswa ke Supabase');
          return fbRes;
        }
        const errMsg = parsed.error || `HTTP ${res.status}`;
        updateTransportOnFailure(parsed.noBackend, errMsg);
        return {
          ok: false,
          noBackend: parsed.noBackend,
          conflictCount: allConflicts.length,
          conflicts: allConflicts,
          resolvedRecords: allResolved,
          error: errMsg,
        };
      }
      if (Array.isArray(parsed.json?.conflicts)) allConflicts.push(...parsed.json.conflicts);
      if (Array.isArray(parsed.json?.resolvedRecords)) allResolved.push(...parsed.json.resolvedRecords);
    }
    updateTransportOnSuccess('api');
    return {
      ok: true,
      conflictCount: allConflicts.length,
      conflicts: allConflicts,
      resolvedRecords: allResolved,
    };
  } catch (err: any) {
    if (isSupabaseConfigured) {
      const fbRes = await supabaseDirect.bulkSyncStudentsToSupabase(students);
      if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
      return fbRes;
    }
    const errMsg = err?.message || String(err);
    updateTransportOnFailure(false, errMsg);
    return {
      ok: false,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: [],
      error: errMsg,
    };
  }
}

export async function bulkSyncStudentsToPostgres(students: StudentProfile[]): Promise<boolean> {
  const res = await bulkSyncStudentsLww(students);
  return res.ok;
}

export async function deleteStudentFromPostgres(id: string): Promise<boolean> {
  const res = await deleteViaApiWithFallback(
    `/api/students/${encodeURIComponent(id)}`,
    () => supabaseDirect.deleteStudentFromSupabase(id)
  );
  return res.ok;
}

export async function syncTeacherLww(teacher: HomeroomTeacher): Promise<SyncWriteResult<HomeroomTeacher>> {
  return postJsonWithLww<HomeroomTeacher>('/api/teachers', teacher, () =>
    supabaseDirect.syncTeacherToSupabase(teacher)
  );
}

export async function syncTeacherToPostgres(teacher: HomeroomTeacher): Promise<boolean> {
  const res = await syncTeacherLww(teacher);
  return res.ok;
}

export async function bulkSyncTeachersLww(
  teachers: HomeroomTeacher[]
): Promise<BulkSyncWriteResult<HomeroomTeacher>> {
  if (!teachers || teachers.length === 0) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  try {
    const res = await fetch(resolveApiUrl('/api/teachers/bulk'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teachers }),
    });
    const parsed = await parseApiJsonResponse(res);
    if (!parsed.ok) {
      if (parsed.noBackend && isSupabaseConfigured) {
        const fbRes = await supabaseDirect.bulkSyncTeachersToSupabase(teachers);
        if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
        else updateTransportOnFailure(false, fbRes.error || 'Gagal bulk sync wali kelas ke Supabase');
        return fbRes;
      }
      const errMsg = parsed.error || `HTTP ${res.status}`;
      updateTransportOnFailure(parsed.noBackend, errMsg);
      return {
        ok: false,
        noBackend: parsed.noBackend,
        conflictCount: 0,
        conflicts: [],
        resolvedRecords: [],
        error: errMsg,
      };
    }
    updateTransportOnSuccess('api');
    return {
      ok: true,
      conflictCount: Number(parsed.json?.conflictCount || 0),
      conflicts: Array.isArray(parsed.json?.conflicts) ? parsed.json.conflicts : [],
      resolvedRecords: Array.isArray(parsed.json?.resolvedRecords) ? parsed.json.resolvedRecords : [],
    };
  } catch (err: any) {
    if (isSupabaseConfigured) {
      const fbRes = await supabaseDirect.bulkSyncTeachersToSupabase(teachers);
      if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
      return fbRes;
    }
    const errMsg = err?.message || String(err);
    updateTransportOnFailure(false, errMsg);
    return {
      ok: false,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: [],
      error: errMsg,
    };
  }
}

export async function bulkSyncTeachersToPostgres(teachers: HomeroomTeacher[]): Promise<boolean> {
  const res = await bulkSyncTeachersLww(teachers);
  return res.ok;
}

export async function deleteTeacherFromPostgres(id: string): Promise<boolean> {
  const res = await deleteViaApiWithFallback(
    `/api/teachers/${encodeURIComponent(id)}`,
    () => supabaseDirect.deleteTeacherFromSupabase(id)
  );
  return res.ok;
}

export async function syncSettingsLww(settings: SchoolSettings): Promise<SyncWriteResult<SchoolSettings>> {
  return postJsonWithLww<SchoolSettings>('/api/settings', settings, () =>
    supabaseDirect.syncSettingsToSupabase(settings)
  );
}

export async function syncSettingsToPostgres(settings: SchoolSettings): Promise<boolean> {
  const res = await syncSettingsLww(settings);
  return res.ok;
}

export async function syncExamRecordLww(record: StudentExamRecord): Promise<SyncWriteResult<StudentExamRecord>> {
  return postJsonWithLww<StudentExamRecord>('/api/exam-records', record, () =>
    supabaseDirect.syncExamRecordToSupabase(record)
  );
}

export async function syncExamRecordToPostgres(record: StudentExamRecord): Promise<boolean> {
  const res = await syncExamRecordLww(record);
  return res.ok;
}

export async function syncAwardLww(award: BudayaAwardRecord): Promise<SyncWriteResult<BudayaAwardRecord>> {
  return postJsonWithLww<BudayaAwardRecord>('/api/budaya/awards', award, () =>
    supabaseDirect.syncBudayaAwardToSupabase(award)
  );
}

export async function syncAwardToPostgres(award: BudayaAwardRecord): Promise<boolean> {
  const res = await syncAwardLww(award);
  return res.ok;
}

export async function deleteAwardFromPostgres(id: string): Promise<boolean> {
  const res = await deleteViaApiWithFallback(
    `/api/budaya/awards/${encodeURIComponent(id)}`,
    () => supabaseDirect.deleteBudayaAwardFromSupabase(id)
  );
  return res.ok;
}

export async function syncViolationLww(
  violation: BudayaViolationRecord
): Promise<SyncWriteResult<BudayaViolationRecord>> {
  return postJsonWithLww<BudayaViolationRecord>('/api/budaya/violations', violation, () =>
    supabaseDirect.syncBudayaViolationToSupabase(violation)
  );
}

export async function syncViolationToPostgres(violation: BudayaViolationRecord): Promise<boolean> {
  const res = await syncViolationLww(violation);
  return res.ok;
}

export async function deleteViolationFromPostgres(id: string): Promise<boolean> {
  const res = await deleteViaApiWithFallback(
    `/api/budaya/violations/${encodeURIComponent(id)}`,
    () => supabaseDirect.deleteBudayaViolationFromSupabase(id)
  );
  return res.ok;
}

export async function syncCalendarLww(event: CalendarEvent): Promise<SyncWriteResult<CalendarEvent>> {
  return postJsonWithLww<CalendarEvent>('/api/calendar', event, () =>
    supabaseDirect.syncCalendarToSupabase(event)
  );
}

export async function syncCalendarToPostgres(event: CalendarEvent): Promise<boolean> {
  const res = await syncCalendarLww(event);
  return res.ok;
}

export async function deleteCalendarFromPostgres(id: string): Promise<boolean> {
  const res = await deleteViaApiWithFallback(
    `/api/calendar/${encodeURIComponent(id)}`,
    () => supabaseDirect.deleteCalendarFromSupabase(id)
  );
  return res.ok;
}

export async function resetOperationalPostgres(options: {
  clearDailyLogs?: boolean;
  clearExams?: boolean;
  clearAttendance?: boolean;
  clearViolations?: boolean;
  clearAwards?: boolean;
  resetEpoch?: number;
  resetBy?: string;
}): Promise<boolean> {
  try {
    const res = await fetch(resolveApiUrl('/api/operational/reset'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
    });
    const parsed = await parseApiJsonResponse(res);
    if (parsed.ok) {
      updateTransportOnSuccess('api');
      return true;
    }
    if (parsed.noBackend && isSupabaseConfigured) {
      const ok = await supabaseDirect.resetOperationalInSupabase(options);
      if (ok) updateTransportOnSuccess('supabase-direct');
      return ok;
    }
    updateTransportOnFailure(parsed.noBackend, parsed.error || 'Gagal reset operasional');
    return false;
  } catch (err: any) {
    if (isSupabaseConfigured) {
      return await supabaseDirect.resetOperationalInSupabase(options);
    }
    updateTransportOnFailure(false, err?.message || String(err));
    return false;
  }
}

export async function resetAllMasterPostgres(options: {
  resetEpoch?: number;
  resetBy?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(resolveApiUrl('/api/master/reset'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
    });
    const parsed = await parseApiJsonResponse(res);
    if (parsed.ok) {
      updateTransportOnSuccess('api');
      return { ok: true };
    }
    if (parsed.noBackend && isSupabaseConfigured) {
      const fbRes = await supabaseDirect.resetAllMasterInSupabase(options);
      if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
      return fbRes;
    }
    const errMsg = parsed.error || `HTTP ${res.status}`;
    updateTransportOnFailure(parsed.noBackend, errMsg);
    return { ok: false, error: errMsg };
  } catch (err: any) {
    if (isSupabaseConfigured) {
      return await supabaseDirect.resetAllMasterInSupabase(options);
    }
    const errMsg = err?.message || String(err);
    updateTransportOnFailure(false, errMsg);
    return { ok: false, error: errMsg };
  }
}

export async function syncAttendanceLww(
  att: StudentAttendanceRecord
): Promise<SyncWriteResult<StudentAttendanceRecord>> {
  return postJsonWithLww<StudentAttendanceRecord>('/api/attendance', att, () =>
    supabaseDirect.syncAttendanceToSupabase(att)
  );
}

export async function syncAttendanceToPostgres(att: StudentAttendanceRecord): Promise<boolean> {
  const res = await syncAttendanceLww(att);
  return res.ok;
}

export async function deleteAttendanceFromPostgres(id: string): Promise<boolean> {
  const res = await deleteViaApiWithFallback(
    `/api/attendance/${encodeURIComponent(id)}`,
    () => supabaseDirect.deleteAttendanceFromSupabase(id)
  );
  return res.ok;
}

export async function syncReportOverrideLww(
  studentId: string,
  data: StudentReportOverride | any
): Promise<SyncWriteResult<StudentReportOverride>> {
  return postJsonWithLww<StudentReportOverride>(
    '/api/report-overrides',
    {
      studentId,
      data,
      updatedAt: data?.updatedAt,
    },
    () => supabaseDirect.syncReportOverrideToSupabase(studentId, data)
  );
}

export async function syncReportOverrideToPostgres(studentId: string, data: any): Promise<boolean> {
  const res = await syncReportOverrideLww(studentId, data);
  return res.ok;
}

export async function syncUsersLww(userAccounts: UserAccount[]): Promise<BulkSyncWriteResult<UserAccount>> {
  if (!userAccounts || userAccounts.length === 0) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  try {
    const CHUNK = 150;
    const allConflicts: BulkSyncWriteResult<UserAccount>['conflicts'] = [];
    const allResolved: UserAccount[] = [];
    for (let i = 0; i < userAccounts.length; i += CHUNK) {
      const chunk = userAccounts.slice(i, i + CHUNK);
      const res = await fetch(resolveApiUrl('/api/users/sync'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ users: chunk }),
      });
      const parsed = await parseApiJsonResponse(res);
      if (!parsed.ok) {
        if (parsed.noBackend && isSupabaseConfigured) {
          const fbRes = await supabaseDirect.bulkSyncUsersToSupabase(userAccounts);
          if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
          else updateTransportOnFailure(false, fbRes.error || 'Gagal sync user ke Supabase');
          return fbRes;
        }
        const errMsg = parsed.error || `HTTP ${res.status}`;
        updateTransportOnFailure(parsed.noBackend, errMsg);
        return {
          ok: false,
          noBackend: parsed.noBackend,
          conflictCount: allConflicts.length,
          conflicts: allConflicts,
          resolvedRecords: allResolved,
          error: errMsg,
        };
      }
      if (Array.isArray(parsed.json?.conflicts)) allConflicts.push(...parsed.json.conflicts);
      if (Array.isArray(parsed.json?.resolvedRecords)) {
        allResolved.push(...parsed.json.resolvedRecords);
      } else if (Array.isArray(parsed.json?.users)) {
        allResolved.push(...parsed.json.users);
      }
    }
    updateTransportOnSuccess('api');
    return {
      ok: true,
      conflictCount: allConflicts.length,
      conflicts: allConflicts,
      resolvedRecords: allResolved,
    };
  } catch (err: any) {
    if (isSupabaseConfigured) {
      const fbRes = await supabaseDirect.bulkSyncUsersToSupabase(userAccounts);
      if (fbRes.ok) updateTransportOnSuccess('supabase-direct');
      return fbRes;
    }
    const errMsg = err?.message || String(err);
    updateTransportOnFailure(false, errMsg);
    return {
      ok: false,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: [],
      error: errMsg,
    };
  }
}

export async function syncUsersToPostgres(userAccounts: UserAccount[]): Promise<boolean> {
  const res = await syncUsersLww(userAccounts);
  return res.ok;
}

export async function deleteUserFromPostgres(uid: string, username?: string): Promise<boolean> {
  if (!uid) return false;
  const qs = username ? `?username=${encodeURIComponent(username)}` : '';
  const res = await deleteViaApiWithFallback(
    `/api/users/${encodeURIComponent(uid)}${qs}`,
    () => supabaseDirect.deleteUserFromSupabase(uid, username)
  );
  return res.ok;
}
