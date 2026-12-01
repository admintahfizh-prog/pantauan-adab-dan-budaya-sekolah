import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  cleanForFirestore,
  db,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../firebase';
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
import { parseTimestampMs } from './conflictResolution.ts';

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

export interface SyncWriteResult<T = any> {
  ok: boolean;
  conflictResolved?: boolean;
  winner?: 'firebase' | 'supabase' | 'client';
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
    winner: 'firebase' | 'supabase';
    serverUpdatedAt?: string;
    resolvedRecord: T;
  }>;
  resolvedRecords: T[];
  error?: string;
  noBackend?: boolean;
}

export type SyncTransportMode = 'firestore' | 'offline';

let lastSyncTransportState: {
  mode: SyncTransportMode;
  lastError: string | null;
} = {
  mode: 'firestore',
  lastError: null,
};

// Track whether dedicated collections return permission-denied on current deployed rules
// so we can seamlessly mirror through settings/homeroomTeachers and settings/reportOverrides.
let useSettingsFallbackForTeachers = false;
let useSettingsFallbackForOverrides = false;

export function getLastSyncTransportState() {
  return { ...lastSyncTransportState };
}

function updateTransportOnSuccess() {
  lastSyncTransportState = { mode: 'firestore', lastError: null };
}

function updateTransportOnFailure(error: string) {
  const isOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  lastSyncTransportState = {
    mode: isOffline ? 'offline' : 'firestore',
    lastError: error,
  };
}

export function safeFirestoreDocId(rawId: string, fallbackPrefix = 'doc'): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_');
  const finalId = cleaned || `${fallbackPrefix}_${Date.now()}`;
  return finalId.slice(0, 128);
}

function isPermissionDeniedError(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    code.includes('permission-denied') ||
    msg.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions')
  );
}

function resolveEffectiveIso(incomingUpdatedAt?: unknown): { iso: string; ms: number } {
  const nowMs = Date.now();
  const parsed = parseTimestampMs(incomingUpdatedAt);
  if (parsed > 0 && parsed <= nowMs + 60_000) {
    return { iso: new Date(parsed).toISOString(), ms: parsed };
  }
  return { iso: new Date(nowMs).toISOString(), ms: nowMs };
}

function mapStudentFromDoc(id: string, d: any): StudentProfile {
  return {
    id: d?.id || id,
    name: d?.name || '',
    nis: d?.nis || '',
    nisn: d?.nisn || '',
    kelas: d?.kelas || '7A Tahfizh',
    term: d?.term || 'II (Dua)',
    parentName: d?.parentName || '',
    parentPhone: d?.parentPhone || '',
    username: d?.username || '',
    halaqah: d?.halaqah || undefined,
    musyrifTahfizh: d?.musyrifTahfizh || undefined,
    targetJuz: d?.targetJuz || undefined,
    capaianJuz: d?.capaianJuz || undefined,
    surahTerakhirTahfizh: d?.surahTerakhirTahfizh || undefined,
    predikatTahfizh: d?.predikatTahfizh || undefined,
    updatedAt: d?.updatedAt || undefined,
  };
}

function mapTeacherFromDoc(id: string, d: any): HomeroomTeacher {
  return {
    id: d?.id || id,
    kelas: d?.kelas || '',
    jenjang: (d?.jenjang === '8' || d?.jenjang === '9' ? d.jenjang : '7') as '7' | '8' | '9',
    name: d?.name || '',
    nik: d?.nik || '',
    phone: d?.phone || '',
    username: d?.username || '',
    updatedAt: d?.updatedAt || undefined,
  };
}

function mapUserFromDoc(id: string, d: any): UserAccount {
  return {
    id: String(d?.id || d?.uid || id),
    name: d?.name || '',
    username: d?.username || '',
    password: d?.password || undefined,
    role: d?.role,
    studentId: d?.studentId || undefined,
    nis: d?.nis || undefined,
    nisn: d?.nisn || undefined,
    kelas: d?.kelas || undefined,
    kelasDiampu: d?.kelasDiampu || undefined,
    term: d?.term || undefined,
    parentName: d?.parentName || undefined,
    parentPhone: d?.parentPhone || undefined,
    halaqah: d?.halaqah || undefined,
    phone: d?.phone || undefined,
    nik: d?.nik || undefined,
    jabatan: d?.jabatan || undefined,
    updatedAt: d?.updatedAt || undefined,
  };
}

function mapAttendanceFromDocs(docs: Array<{ id: string; data: any }>): StudentAttendanceRecord[] {
  const map = new Map<string, StudentAttendanceRecord>();
  for (const { id, data } of docs) {
    if (!data) continue;
    const studentId = data.studentId;
    const date = data.date;
    if (!studentId || !date) continue;
    const recId = data.id || id || `${studentId}_${date}`;

    if (data.kedatangan || data.sholatDzuhur || data.sholatAshar || data.kepulangan || !data.session) {
      const existing = map.get(recId);
      if (!existing || parseTimestampMs(data.updatedAt) >= parseTimestampMs(existing.updatedAt)) {
        map.set(recId, {
          ...data,
          id: recId,
          studentId,
          date,
        });
      }
      continue;
    }

    // Legacy flat row shape fallback
    const baseId = `${studentId}_${date}`;
    const existing: StudentAttendanceRecord = map.get(baseId) || {
      id: baseId,
      studentId,
      date,
      updatedAt: '',
    };
    const sessionKey =
      data.session === 'KEDATANGAN'
        ? 'kedatangan'
        : data.session === 'SHOLAT_DZUHUR'
        ? 'sholatDzuhur'
        : data.session === 'SHOLAT_ASHAR'
        ? 'sholatAshar'
        : data.session === 'KEPULANGAN'
        ? 'kepulangan'
        : null;
    if (sessionKey) {
      (existing as any)[sessionKey] = {
        status: data.status,
        method: data.method,
        time: data.time,
        deviceCode: data.deviceCode || 'System',
      };
    }
    if (parseTimestampMs(data.updatedAt) > parseTimestampMs(existing.updatedAt)) {
      existing.updatedAt = data.updatedAt;
    }
    map.set(baseId, existing);
  }
  return Array.from(map.values());
}

function logFirestoreErrorSafely(err: unknown, op: OperationType, path: string): string {
  try {
    handleFirestoreError(err, op, path);
  } catch (wrapped: any) {
    return wrapped?.message || String(err);
  }
  return String(err);
}

export async function fetchBootstrapFromFirestore(): Promise<FirestoreBootstrapData | null> {
  try {
    await testConnection();

    const [
      settingsSnap,
      mainSettingsSnap,
      deletedSnap,
      usersSnap,
      studentsSnap,
      dailyLogsSnap,
      examRecordsSnap,
      awardsSnap,
      violationsSnap,
      calendarSnap,
      attendanceSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'settings', 'schoolSettings')).catch((err) => {
        logFirestoreErrorSafely(err, OperationType.GET, 'settings/schoolSettings');
        return null;
      }),
      getDoc(doc(db, 'settings', 'main')).catch(() => null),
      getDoc(doc(db, 'settings', 'deletedStudents')).catch(() => null),
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'students')),
      getDocs(collection(db, 'dailyLogs')),
      getDocs(collection(db, 'examRecords')),
      getDocs(collection(db, 'budayaAwards')),
      getDocs(collection(db, 'budayaViolations')),
      getDocs(collection(db, 'calendarEvents')),
      getDocs(collection(db, 'attendanceRecords')),
    ]);

    // Homeroom Teachers: try dedicated collection first, fallback to settings/homeroomTeachers
    let homeroomTeachers: HomeroomTeacher[] = [];
    let homeroomTeachersInitialized = false;
    try {
      const teachersSnap = await getDocs(collection(db, 'homeroomTeachers'));
      useSettingsFallbackForTeachers = false;
      homeroomTeachersInitialized = !teachersSnap.empty;
      teachersSnap.forEach((d) => {
        homeroomTeachers.push(mapTeacherFromDoc(d.id, d.data()));
      });
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        useSettingsFallbackForTeachers = true;
        try {
          const fallbackSnap = await getDoc(doc(db, 'settings', 'homeroomTeachers'));
          if (fallbackSnap.exists()) {
            const items = fallbackSnap.data()?.items;
            if (Array.isArray(items)) {
              homeroomTeachers = items.map((t: any) => mapTeacherFromDoc(t?.id || '', t));
              homeroomTeachersInitialized = true;
            }
          }
        } catch {}
      } else {
        logFirestoreErrorSafely(err, OperationType.LIST, 'homeroomTeachers');
      }
    }

    // Report Overrides: try dedicated collection first, fallback to settings/reportOverrides
    const reportOverrides: Record<string, StudentReportOverride> = {};
    let reportOverridesInitialized = false;
    try {
      const overridesSnap = await getDocs(collection(db, 'reportOverrides'));
      useSettingsFallbackForOverrides = false;
      reportOverridesInitialized = !overridesSnap.empty;
      overridesSnap.forEach((d) => {
        const data = d.data();
        const sid = String(data?.studentId || d.id);
        reportOverrides[sid] = {
          ...(data as any),
          studentId: sid,
        };
      });
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        useSettingsFallbackForOverrides = true;
        try {
          const fallbackSnap = await getDoc(doc(db, 'settings', 'reportOverrides'));
          if (fallbackSnap.exists()) {
            const ovMap = fallbackSnap.data()?.overrides;
            if (ovMap && typeof ovMap === 'object') {
              reportOverridesInitialized = true;
              for (const [sid, ov] of Object.entries(ovMap)) {
                if (ov && typeof ov === 'object') {
                  reportOverrides[sid] = { ...(ov as any), studentId: (ov as any).studentId || sid };
                }
              }
            }
          }
        } catch {}
      } else {
        logFirestoreErrorSafely(err, OperationType.LIST, 'reportOverrides');
      }
    }

    let schoolSettings: SchoolSettings | null = null;
    if (settingsSnap && settingsSnap.exists()) {
      schoolSettings = settingsSnap.data() as SchoolSettings;
    } else if (mainSettingsSnap && mainSettingsSnap.exists()) {
      schoolSettings = mainSettingsSnap.data() as SchoolSettings;
    }

    if (deletedSnap && deletedSnap.exists()) {
      const extraDeletedIds = Array.isArray(deletedSnap.data()?.ids) ? deletedSnap.data()!.ids : [];
      if (schoolSettings) {
        const mergedDel = Array.from(
          new Set([...(schoolSettings.deletedStudentIds || []), ...extraDeletedIds])
        );
        schoolSettings = { ...schoolSettings, deletedStudentIds: mergedDel };
      }
    }

    const users: UserAccount[] = [];
    usersSnap.forEach((d) => users.push(mapUserFromDoc(d.id, d.data())));

    const students: StudentProfile[] = [];
    studentsSnap.forEach((d) => students.push(mapStudentFromDoc(d.id, d.data())));

    const dailyLogs: DailyLog[] = [];
    dailyLogsSnap.forEach((d) => {
      const data = d.data();
      dailyLogs.push({
        ...(data as DailyLog),
        id: data?.id || d.id,
        synced: true,
      });
    });

    const examRecords: StudentExamRecord[] = [];
    examRecordsSnap.forEach((d) => {
      const data = d.data();
      examRecords.push({
        ...(data as StudentExamRecord),
        studentId: data?.studentId || d.id,
      });
    });

    const budayaAwards: BudayaAwardRecord[] = [];
    awardsSnap.forEach((d) => {
      const data = d.data();
      budayaAwards.push({
        ...(data as BudayaAwardRecord),
        id: data?.id || d.id,
      });
    });

    const budayaViolations: BudayaViolationRecord[] = [];
    violationsSnap.forEach((d) => {
      const data = d.data();
      budayaViolations.push({
        ...(data as BudayaViolationRecord),
        id: data?.id || d.id,
      });
    });

    const calendarEvents: CalendarEvent[] = [];
    calendarSnap.forEach((d) => {
      const data = d.data();
      calendarEvents.push({
        ...(data as CalendarEvent),
        id: data?.id || d.id,
      });
    });

    const rawAttDocs: Array<{ id: string; data: any }> = [];
    attendanceSnap.forEach((d) => rawAttDocs.push({ id: d.id, data: d.data() }));
    const studentAttendances = mapAttendanceFromDocs(rawAttDocs);

    updateTransportOnSuccess();
    return {
      students,
      homeroomTeachers,
      homeroomTeachersInitialized,
      dailyLogs,
      schoolSettings,
      examRecords,
      budayaAwards,
      budayaViolations,
      calendarEvents,
      studentAttendances,
      reportOverrides,
      reportOverridesInitialized,
      users,
    };
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.GET, 'bootstrap');
    updateTransportOnFailure(errMsg);
    return null;
  }
}

async function syncSingleDocLww<T extends Record<string, any>>(
  collectionName: string,
  docId: string,
  payload: T,
  ensureFields?: (p: T, iso: string) => Record<string, any>
): Promise<SyncWriteResult<T>> {
  const safeId = safeFirestoreDocId(docId);
  const docPath = `${collectionName}/${safeId}`;
  try {
    const ref = doc(db, collectionName, safeId);
    const { iso, ms: incomingMs } = resolveEffectiveIso(payload.updatedAt);
    const hasClientTs = parseTimestampMs(payload.updatedAt) > 0;

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const existing = snap.data() as T;
        const existingMs = parseTimestampMs(existing?.updatedAt);
        if (hasClientTs && existingMs > incomingMs) {
          updateTransportOnSuccess();
          return {
            ok: true,
            conflictResolved: true,
            winner: 'firebase',
            serverUpdatedAt: existing.updatedAt,
            resolvedRecord: existing,
          };
        }
      }
    } catch {
      // Proceed to write attempt
    }

    const baseDoc = ensureFields ? ensureFields(payload, iso) : { ...payload, updatedAt: iso };
    const cleanDoc = cleanForFirestore(baseDoc);
    await setDoc(ref, cleanDoc, { merge: true });
    updateTransportOnSuccess();
    return {
      ok: true,
      conflictResolved: false,
      winner: 'client',
      serverUpdatedAt: iso,
      resolvedRecord: cleanDoc as T,
    };
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.WRITE, docPath);
    updateTransportOnFailure(errMsg);
    return { ok: false, error: errMsg };
  }
}

async function deleteDocById(collectionName: string, docId: string): Promise<boolean> {
  const safeId = safeFirestoreDocId(docId);
  const docPath = `${collectionName}/${safeId}`;
  try {
    await deleteDoc(doc(db, collectionName, safeId));
    updateTransportOnSuccess();
    return true;
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.DELETE, docPath);
    updateTransportOnFailure(errMsg);
    return false;
  }
}

async function bulkWriteDocsChunked<T extends Record<string, any>>(
  collectionName: string,
  items: T[],
  getId: (item: T) => string,
  mapToDoc: (item: T, iso: string) => Record<string, any>
): Promise<BulkSyncWriteResult<T>> {
  if (!items || items.length === 0) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  try {
    const CHUNK = 350;
    const resolvedRecords: T[] = [];
    for (let i = 0; i < items.length; i += CHUNK) {
      const slice = items.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const item of slice) {
        const rawId = getId(item);
        const safeId = safeFirestoreDocId(rawId);
        const { iso } = resolveEffectiveIso(item.updatedAt);
        const cleanDoc = cleanForFirestore(mapToDoc(item, iso));
        batch.set(doc(db, collectionName, safeId), cleanDoc, { merge: true });
        resolvedRecords.push(cleanDoc as T);
      }
      await batch.commit();
    }
    updateTransportOnSuccess();
    return {
      ok: true,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords,
    };
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.WRITE, collectionName);
    updateTransportOnFailure(errMsg);
    return {
      ok: false,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: [],
      error: errMsg,
    };
  }
}

export async function syncSettingsToFirestore(
  settings: SchoolSettings
): Promise<SyncWriteResult<SchoolSettings>> {
  const res = await syncSingleDocLww<SchoolSettings>(
    'settings',
    'schoolSettings',
    settings,
    (s, iso) => ({
      ...s,
      schoolName: s.schoolName || 'SMP ISLAM AL AZHAR 21 SUKOHARJO',
      semester: s.semester || '1 (Satu)',
      tahunPelajaran: s.tahunPelajaran || '2026/2027',
      updatedAt: iso,
    })
  );
  if (res.ok && Array.isArray(settings.deletedStudentIds)) {
    try {
      await setDoc(
        doc(db, 'settings', 'deletedStudents'),
        {
          ids: settings.deletedStudentIds,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {}
  }
  return res;
}

export async function syncDailyLogToFirestore(log: DailyLog): Promise<SyncWriteResult<DailyLog>> {
  const logId = log.id || `${log.studentId}_${log.date}`;
  return syncSingleDocLww<DailyLog>('dailyLogs', logId, log, (l, iso) => ({
    ...l,
    id: logId,
    studentId: l.studentId,
    date: l.date,
    synced: true,
    updatedAt: iso,
  }));
}

export async function bulkSyncDailyLogsToFirestore(
  logs: DailyLog[]
): Promise<BulkSyncWriteResult<DailyLog>> {
  return bulkWriteDocsChunked(
    'dailyLogs',
    logs,
    (l) => l.id || `${l.studentId}_${l.date}`,
    (l, iso) => ({
      ...l,
      id: l.id || `${l.studentId}_${l.date}`,
      synced: true,
      updatedAt: iso,
    })
  );
}

export async function syncStudentToFirestore(
  student: StudentProfile
): Promise<SyncWriteResult<StudentProfile>> {
  return syncSingleDocLww<StudentProfile>('students', student.id, student, (s, iso) => ({
    ...s,
    id: s.id,
    name: s.name || '',
    kelas: s.kelas || '7A Tahfizh',
    updatedAt: iso,
  }));
}

export async function bulkSyncStudentsToFirestore(
  students: StudentProfile[]
): Promise<BulkSyncWriteResult<StudentProfile>> {
  return bulkWriteDocsChunked(
    'students',
    students,
    (s) => s.id,
    (s, iso) => ({
      ...s,
      id: s.id,
      name: s.name || '',
      kelas: s.kelas || '7A Tahfizh',
      updatedAt: iso,
    })
  );
}

export async function deleteStudentFromFirestore(id: string): Promise<boolean> {
  return deleteDocById('students', id);
}

async function saveTeachersToSettingsFallback(
  incomingTeachers: HomeroomTeacher[],
  replaceAll = false
): Promise<BulkSyncWriteResult<HomeroomTeacher>> {
  try {
    const ref = doc(db, 'settings', 'homeroomTeachers');
    const snap = await getDoc(ref);
    const existingList: HomeroomTeacher[] =
      snap.exists() && Array.isArray(snap.data()?.items) ? snap.data()!.items : [];
    const map = new Map<string, HomeroomTeacher>();
    if (!replaceAll) {
      existingList.forEach((t) => {
        if (t?.id) map.set(t.id, t);
      });
    }
    const resolvedRecords: HomeroomTeacher[] = [];
    for (const t of incomingTeachers) {
      const { iso } = resolveEffectiveIso(t.updatedAt);
      const normalized: HomeroomTeacher = {
        ...t,
        id: t.id,
        name: t.name || '',
        kelas: t.kelas || '',
        username: t.username || '',
        updatedAt: iso,
      };
      map.set(t.id, normalized);
      resolvedRecords.push(normalized);
    }
    const finalItems = Array.from(map.values());
    await setDoc(
      ref,
      cleanForFirestore({
        items: finalItems,
        updatedAt: new Date().toISOString(),
      })
    );
    updateTransportOnSuccess();
    return {
      ok: true,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords,
    };
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.WRITE, 'settings/homeroomTeachers');
    updateTransportOnFailure(errMsg);
    return {
      ok: false,
      conflictCount: 0,
      conflicts: [],
      resolvedRecords: [],
      error: errMsg,
    };
  }
}

export async function syncTeacherToFirestore(
  teacher: HomeroomTeacher
): Promise<SyncWriteResult<HomeroomTeacher>> {
  if (!useSettingsFallbackForTeachers) {
    try {
      const safeId = safeFirestoreDocId(teacher.id);
      const { iso } = resolveEffectiveIso(teacher.updatedAt);
      const normalized = cleanForFirestore({
        ...teacher,
        id: teacher.id,
        name: teacher.name || '',
        kelas: teacher.kelas || '',
        username: teacher.username || '',
        updatedAt: iso,
      });
      await setDoc(doc(db, 'homeroomTeachers', safeId), normalized, { merge: true });
      updateTransportOnSuccess();
      return { ok: true, winner: 'client', serverUpdatedAt: iso, resolvedRecord: normalized };
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        useSettingsFallbackForTeachers = true;
      } else {
        const errMsg = logFirestoreErrorSafely(err, OperationType.WRITE, `homeroomTeachers/${teacher.id}`);
        updateTransportOnFailure(errMsg);
        return { ok: false, error: errMsg };
      }
    }
  }
  const fbRes = await saveTeachersToSettingsFallback([teacher], false);
  return {
    ok: fbRes.ok,
    winner: 'client',
    resolvedRecord: fbRes.resolvedRecords[0],
    error: fbRes.error,
  };
}

export async function bulkSyncTeachersToFirestore(
  teachers: HomeroomTeacher[]
): Promise<BulkSyncWriteResult<HomeroomTeacher>> {
  if (!teachers || teachers.length === 0) {
    return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  }
  if (!useSettingsFallbackForTeachers) {
    try {
      const batch = writeBatch(db);
      const resolvedRecords: HomeroomTeacher[] = [];
      for (const t of teachers) {
        const safeId = safeFirestoreDocId(t.id);
        const { iso } = resolveEffectiveIso(t.updatedAt);
        const normalized = cleanForFirestore({
          ...t,
          id: t.id,
          name: t.name || '',
          kelas: t.kelas || '',
          username: t.username || '',
          updatedAt: iso,
        });
        batch.set(doc(db, 'homeroomTeachers', safeId), normalized, { merge: true });
        resolvedRecords.push(normalized);
      }
      await batch.commit();
      updateTransportOnSuccess();
      return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords };
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        useSettingsFallbackForTeachers = true;
      } else {
        const errMsg = logFirestoreErrorSafely(err, OperationType.WRITE, 'homeroomTeachers');
        updateTransportOnFailure(errMsg);
        return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: errMsg };
      }
    }
  }
  return saveTeachersToSettingsFallback(teachers, false);
}

export async function deleteTeacherFromFirestore(id: string): Promise<boolean> {
  let deletedFromCollection = false;
  if (!useSettingsFallbackForTeachers) {
    try {
      await deleteDoc(doc(db, 'homeroomTeachers', safeFirestoreDocId(id)));
      deletedFromCollection = true;
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        useSettingsFallbackForTeachers = true;
      } else {
        const errMsg = logFirestoreErrorSafely(err, OperationType.DELETE, `homeroomTeachers/${id}`);
        updateTransportOnFailure(errMsg);
        return false;
      }
    }
  }
  try {
    const ref = doc(db, 'settings', 'homeroomTeachers');
    const snap = await getDoc(ref);
    if (snap.exists() && Array.isArray(snap.data()?.items)) {
      const nextItems = snap.data()!.items.filter((t: any) => t?.id !== id);
      await setDoc(ref, { items: nextItems, updatedAt: new Date().toISOString() });
    }
    updateTransportOnSuccess();
    return true;
  } catch (err) {
    return deletedFromCollection;
  }
}

export async function syncUsersBatchToFirestore(
  userAccounts: UserAccount[]
): Promise<BulkSyncWriteResult<UserAccount>> {
  return bulkWriteDocsChunked(
    'users',
    userAccounts,
    (u) => u.id,
    (u, iso) => ({
      ...u,
      id: u.id,
      name: u.name || '',
      username: u.username || '',
      role: u.role,
      updatedAt: iso,
    })
  );
}

export async function deleteUserFromFirestore(uid: string): Promise<boolean> {
  return deleteDocById('users', uid);
}

export async function syncExamRecordToFirestore(
  record: StudentExamRecord
): Promise<SyncWriteResult<StudentExamRecord>> {
  return syncSingleDocLww<StudentExamRecord>('examRecords', record.studentId, record, (r, iso) => ({
    ...r,
    studentId: r.studentId,
    evaluatorName: r.evaluatorName || 'Guru Ibadah',
    evaluatedAt: r.evaluatedAt || iso,
    updatedAt: iso,
  }));
}

export async function syncAwardToFirestore(
  award: BudayaAwardRecord
): Promise<SyncWriteResult<BudayaAwardRecord>> {
  return syncSingleDocLww<BudayaAwardRecord>('budayaAwards', award.id, award, (a, iso) => ({
    ...a,
    id: a.id,
    studentId: a.studentId,
    date: a.date,
    jenisLomba: a.jenisLomba || '',
    updatedAt: iso,
  }));
}

export async function deleteAwardFromFirestore(id: string): Promise<boolean> {
  return deleteDocById('budayaAwards', id);
}

export async function syncViolationToFirestore(
  violation: BudayaViolationRecord
): Promise<SyncWriteResult<BudayaViolationRecord>> {
  return syncSingleDocLww<BudayaViolationRecord>(
    'budayaViolations',
    violation.id,
    violation,
    (v, iso) => ({
      ...v,
      id: v.id,
      studentId: v.studentId,
      date: v.date,
      kode: v.kode || '',
      updatedAt: iso,
    })
  );
}

export async function deleteViolationFromFirestore(id: string): Promise<boolean> {
  return deleteDocById('budayaViolations', id);
}

export async function syncCalendarToFirestore(
  event: CalendarEvent
): Promise<SyncWriteResult<CalendarEvent>> {
  return syncSingleDocLww<CalendarEvent>('calendarEvents', event.id, event, (c, iso) => ({
    ...c,
    id: c.id,
    title: c.title || '',
    date: c.date,
    updatedAt: iso,
  }));
}

export async function deleteCalendarFromFirestore(id: string): Promise<boolean> {
  return deleteDocById('calendarEvents', id);
}

export async function syncAttendanceToFirestore(
  att: StudentAttendanceRecord
): Promise<SyncWriteResult<StudentAttendanceRecord>> {
  const recId = att.id || `${att.studentId}_${att.date}`;
  const safeId = safeFirestoreDocId(recId);
  try {
    const ref = doc(db, 'attendanceRecords', safeId);
    const { iso, ms: incomingMs } = resolveEffectiveIso(att.updatedAt);
    let merged: StudentAttendanceRecord = { ...att, id: recId, updatedAt: iso };
    let conflictResolved = false;
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const srv = snap.data() as StudentAttendanceRecord;
        const srvMs = parseTimestampMs(srv?.updatedAt);
        const srvNewer = srvMs > incomingMs;
        if (srvNewer) conflictResolved = true;
        merged = {
          ...srv,
          ...att,
          id: recId,
          kedatangan: srvNewer ? srv.kedatangan || att.kedatangan : att.kedatangan || srv.kedatangan,
          sholatDzuhur: srvNewer
            ? srv.sholatDzuhur || att.sholatDzuhur
            : att.sholatDzuhur || srv.sholatDzuhur,
          sholatAshar: srvNewer ? srv.sholatAshar || att.sholatAshar : att.sholatAshar || srv.sholatAshar,
          kepulangan: srvNewer ? srv.kepulangan || att.kepulangan : att.kepulangan || srv.kepulangan,
          updatedAt: srvNewer ? srv.updatedAt : iso,
        };
      }
    } catch {}
    const cleanDoc = cleanForFirestore(merged);
    await setDoc(ref, cleanDoc, { merge: true });
    updateTransportOnSuccess();
    return {
      ok: true,
      conflictResolved,
      winner: conflictResolved ? 'firebase' : 'client',
      serverUpdatedAt: cleanDoc.updatedAt,
      resolvedRecord: cleanDoc,
    };
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.WRITE, `attendanceRecords/${safeId}`);
    updateTransportOnFailure(errMsg);
    return { ok: false, error: errMsg };
  }
}

export async function deleteAttendanceFromFirestore(id: string): Promise<boolean> {
  return deleteDocById('attendanceRecords', id);
}

export async function syncReportOverrideToFirestore(
  studentId: string,
  data: StudentReportOverride | any
): Promise<SyncWriteResult<StudentReportOverride>> {
  const { iso } = resolveEffectiveIso(data?.updatedAt);
  const normalized = cleanForFirestore({
    ...(data || {}),
    studentId,
    updatedAt: iso,
  }) as StudentReportOverride;

  if (!useSettingsFallbackForOverrides) {
    try {
      const safeId = safeFirestoreDocId(studentId);
      await setDoc(doc(db, 'reportOverrides', safeId), normalized, { merge: true });
      updateTransportOnSuccess();
      return { ok: true, winner: 'client', serverUpdatedAt: iso, resolvedRecord: normalized };
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        useSettingsFallbackForOverrides = true;
      } else {
        const errMsg = logFirestoreErrorSafely(err, OperationType.WRITE, `reportOverrides/${studentId}`);
        updateTransportOnFailure(errMsg);
        return { ok: false, error: errMsg };
      }
    }
  }

  try {
    await setDoc(
      doc(db, 'settings', 'reportOverrides'),
      cleanForFirestore({
        overrides: {
          [studentId]: normalized,
        },
        updatedAt: iso,
      }),
      { merge: true }
    );
    updateTransportOnSuccess();
    return { ok: true, winner: 'client', serverUpdatedAt: iso, resolvedRecord: normalized };
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.WRITE, 'settings/reportOverrides');
    updateTransportOnFailure(errMsg);
    return { ok: false, error: errMsg };
  }
}

async function deleteAllDocsInCollection(
  collectionName: string,
  filterFn?: (id: string, data: any) => boolean
): Promise<void> {
  const snap = await getDocs(collection(db, collectionName));
  const idsToDelete: string[] = [];
  snap.forEach((d) => {
    if (!filterFn || filterFn(d.id, d.data())) {
      idsToDelete.push(d.id);
    }
  });
  const CHUNK = 350;
  for (let i = 0; i < idsToDelete.length; i += CHUNK) {
    const batch = writeBatch(db);
    idsToDelete.slice(i, i + CHUNK).forEach((docId) => {
      batch.delete(doc(db, collectionName, docId));
    });
    await batch.commit();
  }
}

export async function resetOperationalInFirestore(options: {
  clearDailyLogs?: boolean;
  clearExams?: boolean;
  clearAttendance?: boolean;
  clearViolations?: boolean;
  clearAwards?: boolean;
  resetEpoch?: number;
  resetBy?: string;
}): Promise<boolean> {
  try {
    const ops: Promise<void>[] = [];
    if (options.clearDailyLogs) ops.push(deleteAllDocsInCollection('dailyLogs'));
    if (options.clearExams) ops.push(deleteAllDocsInCollection('examRecords'));
    if (options.clearAttendance) ops.push(deleteAllDocsInCollection('attendanceRecords'));
    if (options.clearViolations) ops.push(deleteAllDocsInCollection('budayaViolations'));
    if (options.clearAwards) ops.push(deleteAllDocsInCollection('budayaAwards'));
    await Promise.all(ops);

    const epoch = options.resetEpoch || Date.now();
    const nowIso = new Date(epoch).toISOString();
    await setDoc(
      doc(db, 'settings', 'schoolSettings'),
      {
        lastOperationalResetEpoch: epoch,
        lastOperationalResetAt: nowIso,
        lastOperationalResetBy: options.resetBy || 'Administrator',
        updatedAt: nowIso,
      },
      { merge: true }
    );
    updateTransportOnSuccess();
    return true;
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.DELETE, 'operationalReset');
    updateTransportOnFailure(errMsg);
    return false;
  }
}

export async function resetAllMasterInFirestore(options: {
  resetEpoch?: number;
  resetBy?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    await Promise.all([
      deleteAllDocsInCollection('dailyLogs'),
      deleteAllDocsInCollection('examRecords'),
      deleteAllDocsInCollection('attendanceRecords'),
      deleteAllDocsInCollection('budayaViolations'),
      deleteAllDocsInCollection('budayaAwards'),
      deleteAllDocsInCollection('calendarEvents'),
      deleteAllDocsInCollection('students'),
      deleteAllDocsInCollection('users', (id, data) => data?.role !== 'admin' && id !== 'usr-admin-1'),
      deleteAllDocsInCollection('homeroomTeachers').catch(() => {}),
      deleteAllDocsInCollection('reportOverrides').catch(() => {}),
      setDoc(
        doc(db, 'settings', 'homeroomTeachers'),
        { items: [], updatedAt: new Date().toISOString() },
        { merge: false }
      ).catch(() => {}),
      setDoc(
        doc(db, 'settings', 'reportOverrides'),
        { overrides: {}, updatedAt: new Date().toISOString() },
        { merge: false }
      ).catch(() => {}),
    ]);

    const epoch = options.resetEpoch || Date.now();
    const nowIso = new Date(epoch).toISOString();
    await setDoc(
      doc(db, 'settings', 'schoolSettings'),
      {
        deletedStudentIds: [],
        lastOperationalResetEpoch: epoch,
        lastOperationalResetAt: nowIso,
        lastOperationalResetBy: options.resetBy || 'Administrator',
        lastFullResetEpoch: epoch,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    updateTransportOnSuccess();
    return { ok: true };
  } catch (err: any) {
    const errMsg = logFirestoreErrorSafely(err, OperationType.DELETE, 'masterReset');
    updateTransportOnFailure(errMsg);
    return { ok: false, error: errMsg };
  }
}
