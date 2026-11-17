import { supabase, isSupabaseConfigured } from './supabaseClient.ts';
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

export interface SupabaseDirectWriteResult<T = any> {
  ok: boolean;
  conflictResolved?: boolean;
  winner?: 'supabase' | 'client';
  serverUpdatedAt?: string;
  resolvedRecord?: T;
  error?: string;
}

export interface SupabaseDirectBulkResult<T = any> {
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
}

export interface SupabaseBootstrapSnapshot {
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

function resolveEffectiveIso(incomingUpdatedAt?: unknown): { iso: string; ms: number } {
  const nowMs = Date.now();
  const parsed = parseTimestampMs(incomingUpdatedAt);
  if (parsed > 0 && parsed <= nowMs + 60_000) {
    return { iso: new Date(parsed).toISOString(), ms: parsed };
  }
  return { iso: new Date(nowMs).toISOString(), ms: nowMs };
}

function maxTimestampIso(...candidates: unknown[]): string {
  let maxMs = 0;
  for (const c of candidates) {
    const ms = parseTimestampMs(c);
    if (ms > maxMs) maxMs = ms;
  }
  return new Date(maxMs > 0 ? maxMs : Date.now()).toISOString();
}

function parseAttendanceVerifiedMeta(rawVerifiedBy: any) {
  if (typeof rawVerifiedBy === 'string' && rawVerifiedBy.trim().startsWith('{')) {
    try {
      return JSON.parse(rawVerifiedBy);
    } catch {}
  }
  return { deviceCode: rawVerifiedBy || 'System' };
}

function mapSbStudentToClient(s: any): StudentProfile {
  return {
    id: s.id,
    name: s.name,
    nis: s.nis || '',
    nisn: s.nisn || '',
    kelas: s.kelas || '7A Tahfizh',
    term: s.term || 'II (Dua)',
    parentName: s.parentName ?? s.parent_name ?? '',
    parentPhone: s.parentPhone ?? s.parent_phone ?? '',
    username: s.username || '',
    halaqah: s.halaqah || undefined,
    musyrifTahfizh: s.musyrifTahfizh ?? s.musyrif_tahfizh ?? undefined,
    targetJuz: s.targetJuz ?? s.target_juz ?? undefined,
    capaianJuz: s.capaianJuz ?? s.capaian_juz ?? undefined,
    surahTerakhirTahfizh: s.surahTerakhirTahfizh ?? s.surah_terakhir_tahfizh ?? undefined,
    predikatTahfizh: s.predikatTahfizh ?? s.predikat_tahfizh ?? undefined,
    updatedAt: s.updated_at || s.updatedAt || s.created_at || s.createdAt || undefined,
  };
}

function mapSbTeacherToClient(t: any): HomeroomTeacher {
  return {
    id: t.id,
    kelas: t.kelas,
    jenjang: t.jenjang,
    name: t.name,
    nik: t.nik,
    phone: t.phone,
    username: t.username,
    updatedAt: t.updated_at || t.created_at || t.createdAt || undefined,
  };
}

function mapDbUserToClient(u: any): UserAccount {
  return {
    id: String(u.uid || u.id),
    name: u.name,
    username: u.username,
    password: u.password || undefined,
    role: u.role,
    studentId: u.studentId ?? u.student_id ?? undefined,
    nis: u.nis || undefined,
    nisn: u.nisn || undefined,
    kelas: u.kelas || undefined,
    kelasDiampu: u.kelasDiampu ?? u.kelas_diampu ?? undefined,
    term: u.term || undefined,
    parentName: u.parentName ?? u.parent_name ?? undefined,
    parentPhone: u.parentPhone ?? u.parent_phone ?? undefined,
    halaqah: u.halaqah || undefined,
    phone: u.phone || undefined,
    nik: u.nik || undefined,
    jabatan: u.jabatan || undefined,
    updatedAt: u.updated_at || u.updatedAt || u.created_at || u.createdAt || undefined,
  };
}

function mapSbDailyLogToClient(l: any): DailyLog {
  const base =
    l.data && typeof l.data === 'object'
      ? l.data
      : {
          id: l.id,
          studentId: l.student_id,
          date: l.date,
          isBerhalangan: Boolean(l.is_berhalangan),
          isSubmitted: Boolean(l.is_submitted),
          parentVerified: Boolean(l.parent_verified),
          teacherVerified: Boolean(l.teacher_verified),
        };
  return {
    ...base,
    id: l.id || base.id,
    updatedAt: maxTimestampIso(l.updated_at, base.updatedAt),
  };
}

function mapSbExamToClient(r: any): StudentExamRecord {
  return {
    studentId: r.id,
    evaluatorName: r.evaluator_name ?? r.evaluatorName,
    evaluatedAt: r.evaluated_at ?? r.evaluatedAt,
    indicators: r.indicators || {},
    generalFeedback: r.general_feedback ?? r.generalFeedback ?? '',
    updatedAt: r.updated_at || r.updatedAt || r.evaluated_at || undefined,
  };
}

function mapSbAwardToClient(a: any): BudayaAwardRecord {
  return {
    id: a.id,
    studentId: a.student_id ?? a.studentId,
    date: a.date,
    semester: a.semester || undefined,
    jenisLomba: a.jenis_lomba ?? a.jenisLomba,
    juara: a.juara,
    tingkat: a.tingkat,
    kategoriPenyelenggara: a.kategori_penyelenggara ?? a.kategoriPenyelenggara ?? undefined,
    deskripsiRaport: a.deskripsi_raport ?? a.deskripsiRaport,
    certificateDataUrl: a.certificate_data_url ?? a.certificateDataUrl ?? undefined,
    certificateFileName: a.certificate_file_name ?? a.certificateFileName ?? undefined,
    createdBy: a.created_by ?? a.createdBy,
    updatedAt: a.updated_at || a.created_at || a.createdAt || undefined,
  };
}

function mapSbViolationToClient(v: any): BudayaViolationRecord {
  return {
    id: v.id,
    studentId: v.student_id ?? v.studentId,
    date: v.date,
    semester: v.semester || undefined,
    riwayatTanggal: Array.isArray(v.riwayat_tanggal)
      ? v.riwayat_tanggal
      : Array.isArray(v.riwayatTanggal)
      ? v.riwayatTanggal
      : [],
    kode: v.kode,
    deskripsi: v.deskripsi,
    tingkatan: v.tingkatan,
    kategoriLabel: v.kategori_label ?? v.kategoriLabel,
    jumlahKali: Number(v.jumlah_kali ?? v.jumlahKali ?? 1),
    catatanTindakLanjut: v.catatan_tindak_lanjut ?? v.catatanTindakLanjut ?? undefined,
    createdBy: v.created_by ?? v.createdBy,
    updatedAt: v.updated_at || v.created_at || v.createdAt || undefined,
  };
}

function mapSbCalendarToClient(c: any): CalendarEvent {
  return {
    id: c.id,
    title: c.title,
    date: c.date,
    startTime: c.start_time ?? c.startTime,
    endTime: c.end_time ?? c.endTime ?? undefined,
    category: c.category,
    location: c.location,
    description: c.description,
    targetAudience: 'Semua (Siswa, Guru & Orang Tua)',
    updatedAt: c.updated_at || c.created_at || c.createdAt || undefined,
  };
}

function groupAttendanceRows(rows: any[]): StudentAttendanceRecord[] {
  const groupedMap = new Map<string, any>();
  for (const att of rows) {
    const studentId = att.studentId ?? att.student_id;
    const date = att.date;
    if (!studentId || !date) continue;
    const baseId = `${studentId}_${date}`;
    const meta = parseAttendanceVerifiedMeta(att.verifiedBy ?? att.verified_by);
    const rowTs = maxTimestampIso(meta.updatedAt, att.created_at, att.createdAt);

    if (!groupedMap.has(baseId)) {
      groupedMap.set(baseId, {
        id: baseId,
        studentId,
        date,
        updatedAt: rowTs,
      });
    }
    const target = groupedMap.get(baseId);
    if (parseTimestampMs(rowTs) > parseTimestampMs(target.updatedAt)) {
      target.updatedAt = rowTs;
    }
    if (meta.catatan && !target.catatan) {
      target.catatan = meta.catatan;
    }
    const sessionKey =
      att.session === 'KEDATANGAN'
        ? 'kedatangan'
        : att.session === 'SHOLAT_DZUHUR'
        ? 'sholatDzuhur'
        : att.session === 'SHOLAT_ASHAR'
        ? 'sholatAshar'
        : att.session === 'KEPULANGAN'
        ? 'kepulangan'
        : null;
    if (sessionKey) {
      target[sessionKey] = {
        status: att.status,
        method: att.method,
        time: att.time,
        deviceCode: meta.deviceCode || 'System',
        ...(meta.lokasi ? { lokasi: meta.lokasi } : {}),
        ...(meta.waNotifSent !== undefined ? { waNotifSent: meta.waNotifSent } : {}),
        ...(meta.waNotifSentAt ? { waNotifSentAt: meta.waNotifSentAt } : {}),
        ...(meta.waParentPhone ? { waParentPhone: meta.waParentPhone } : {}),
      };
    }
  }
  return Array.from(groupedMap.values());
}

async function fetchAllRowsFromSupabase(
  table: string,
  orderCol = 'id'
): Promise<{ data: any[]; error: string | null }> {
  if (!supabase || !isSupabaseConfigured) {
    return { data: [], error: 'Supabase client belum dikonfigurasi' };
  }
  const PAGE_SIZE = 1000;
  const allRows: any[] = [];
  let from = 0;
  try {
    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .order(orderCol, { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error) return { data: allRows, error: error.message };
      if (!Array.isArray(data) || data.length === 0) break;
      allRows.push(...data);
      if (data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
    return { data: allRows, error: null };
  } catch (err: any) {
    return { data: allRows, error: err?.message || String(err) };
  }
}

async function fetchExistingRowsByIds(table: string, idCol: string, ids: string[]) {
  const map = new Map<string, any>();
  if (!supabase || !isSupabaseConfigured || ids.length === 0) return map;
  const CHUNK = 150;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const slice = ids.slice(i, i + CHUNK);
    const { data, error } = await supabase.from(table).select('*').in(idCol, slice);
    if (!error && Array.isArray(data)) {
      for (const row of data) {
        if (row?.[idCol]) map.set(String(row[idCol]), row);
      }
    }
  }
  return map;
}

export async function fetchBootstrapFromSupabase(): Promise<SupabaseBootstrapSnapshot | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const [
      studentsRes,
      teachersRes,
      logsRes,
      settingsRes,
      examsRes,
      awardsRes,
      violationsRes,
      calendarRes,
      attendancesRes,
      overridesRes,
      usersRes,
    ] = await Promise.all([
      fetchAllRowsFromSupabase('students', 'id'),
      fetchAllRowsFromSupabase('homeroom_teachers', 'id'),
      fetchAllRowsFromSupabase('daily_logs', 'id'),
      supabase.from('school_settings').select('*').eq('id', 'main').limit(1),
      fetchAllRowsFromSupabase('exam_records', 'id'),
      fetchAllRowsFromSupabase('budaya_awards', 'id'),
      fetchAllRowsFromSupabase('budaya_violations', 'id'),
      fetchAllRowsFromSupabase('calendar_events', 'id'),
      fetchAllRowsFromSupabase('student_attendances', 'id'),
      fetchAllRowsFromSupabase('report_overrides', 'id'),
      fetchAllRowsFromSupabase('users', 'uid'),
    ]);

    if (usersRes.error && studentsRes.error && logsRes.error) {
      return null;
    }

    const rawSettings = Array.isArray(settingsRes.data) ? settingsRes.data[0] : null;
    const schoolSettings: SchoolSettings | null = rawSettings?.data
      ? {
          ...rawSettings.data,
          updatedAt: maxTimestampIso(rawSettings.updated_at, rawSettings.data?.updatedAt),
        }
      : null;

    const reportOverrides: Record<string, any> = {};
    for (const ov of overridesRes.data) {
      if (ov?.id) {
        reportOverrides[ov.id] = {
          ...(ov.data || {}),
          studentId: ov.data?.studentId || ov.id,
          updatedAt: maxTimestampIso(ov.updated_at, ov.data?.updatedAt),
        };
      }
    }

    return {
      students: studentsRes.data.map(mapSbStudentToClient),
      homeroomTeachers: teachersRes.data.map(mapSbTeacherToClient),
      dailyLogs: logsRes.data.map(mapSbDailyLogToClient),
      schoolSettings,
      examRecords: examsRes.data.map(mapSbExamToClient),
      budayaAwards: awardsRes.data.map(mapSbAwardToClient),
      budayaViolations: violationsRes.data.map(mapSbViolationToClient),
      calendarEvents: calendarRes.data.map(mapSbCalendarToClient),
      studentAttendances: groupAttendanceRows(attendancesRes.data),
      reportOverrides,
      users: usersRes.data.map(mapDbUserToClient),
    };
  } catch (err) {
    console.warn('fetchBootstrapFromSupabase exception:', err);
    return null;
  }
}

export async function syncDailyLogToSupabase(log: DailyLog): Promise<SupabaseDirectWriteResult<DailyLog>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const logId = log.id || `${log.studentId}_${log.date}`;
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(log.updatedAt);
    const hasClientTs = parseTimestampMs(log.updatedAt) > 0;
    const existingMap = await fetchExistingRowsByIds('daily_logs', 'id', [logId]);
    const existing = existingMap.get(logId);
    const existingMs = existing
      ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt))
      : 0;

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner = mapSbDailyLogToClient(existing);
      return {
        ok: true,
        conflictResolved: true,
        winner: 'supabase',
        serverUpdatedAt: winner.updatedAt,
        resolvedRecord: winner,
      };
    }

    const normalized: DailyLog = { ...log, id: logId, updatedAt: incomingIso };
    const { error } = await supabase.from('daily_logs').upsert(
      {
        id: logId,
        student_id: log.studentId,
        date: log.date,
        data: normalized,
        is_berhalangan: Boolean(log.isBerhalangan),
        is_submitted: Boolean(log.isSubmitted),
        parent_verified: Boolean(log.parentVerified),
        teacher_verified: Boolean(log.teacherVerified),
        updated_at: incomingIso,
      },
      { onConflict: 'id' }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: normalized };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function bulkSyncDailyLogsToSupabase(logs: DailyLog[]): Promise<SupabaseDirectBulkResult<DailyLog>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: 'Supabase client belum dikonfigurasi' };
  }
  if (logs.length === 0) return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  try {
    const ids = logs.map((l) => l.id || `${l.studentId}_${l.date}`);
    const existingMap = await fetchExistingRowsByIds('daily_logs', 'id', ids);
    const toWrite: any[] = [];
    const conflicts: SupabaseDirectBulkResult<DailyLog>['conflicts'] = [];
    const resolvedRecords: DailyLog[] = [];

    for (const log of logs) {
      const logId = log.id || `${log.studentId}_${log.date}`;
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(log.updatedAt);
      const hasClientTs = parseTimestampMs(log.updatedAt) > 0;
      const existing = existingMap.get(logId);
      const existingMs = existing
        ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt))
        : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winner = mapSbDailyLogToClient(existing);
        conflicts.push({ id: logId, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner });
        resolvedRecords.push(winner);
      } else {
        const normalized = { ...log, id: logId, updatedAt: incomingIso };
        toWrite.push({
          id: logId,
          student_id: log.studentId,
          date: log.date,
          data: normalized,
          is_berhalangan: Boolean(log.isBerhalangan),
          is_submitted: Boolean(log.isSubmitted),
          parent_verified: Boolean(log.parentVerified),
          teacher_verified: Boolean(log.teacherVerified),
          updated_at: incomingIso,
        });
        resolvedRecords.push(normalized);
      }
    }

    for (let i = 0; i < toWrite.length; i += 100) {
      const { error } = await supabase.from('daily_logs').upsert(toWrite.slice(i, i + 100), { onConflict: 'id' });
      if (error) {
        return { ok: false, conflictCount: conflicts.length, conflicts, resolvedRecords, error: error.message };
      }
    }
    return { ok: true, conflictCount: conflicts.length, conflicts, resolvedRecords };
  } catch (err: any) {
    return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: err?.message || String(err) };
  }
}

function mapStudentRow(student: StudentProfile, explicitIso: string) {
  return {
    id: student.id,
    name: student.name,
    nis: student.nis,
    nisn: student.nisn,
    kelas: student.kelas,
    term: student.term,
    parent_name: student.parentName,
    parent_phone: student.parentPhone,
    username: student.username,
    halaqah: student.halaqah || null,
    musyrif_tahfizh: student.musyrifTahfizh || null,
    target_juz: student.targetJuz || null,
    capaian_juz: student.capaianJuz || null,
    surah_terakhir_tahfizh: student.surahTerakhirTahfizh || null,
    predikat_tahfizh: student.predikatTahfizh || null,
    updated_at: explicitIso,
  };
}

export async function syncStudentToSupabase(student: StudentProfile): Promise<SupabaseDirectWriteResult<StudentProfile>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(student.updatedAt);
    const hasClientTs = parseTimestampMs(student.updatedAt) > 0;
    const existingMap = await fetchExistingRowsByIds('students', 'id', [student.id]);
    const existing = existingMap.get(student.id);
    const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner = mapSbStudentToClient(existing);
      return { ok: true, conflictResolved: true, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner };
    }

    const row = mapStudentRow(student, incomingIso);
    const { error } = await supabase.from('students').upsert(row, { onConflict: 'id' });
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: mapSbStudentToClient(row) };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function bulkSyncStudentsToSupabase(students: StudentProfile[]): Promise<SupabaseDirectBulkResult<StudentProfile>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: 'Supabase client belum dikonfigurasi' };
  }
  if (students.length === 0) return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  try {
    const existingMap = await fetchExistingRowsByIds('students', 'id', students.map((s) => s.id));
    const toWrite: any[] = [];
    const conflicts: SupabaseDirectBulkResult<StudentProfile>['conflicts'] = [];
    const resolvedRecords: StudentProfile[] = [];

    for (const s of students) {
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(s.updatedAt);
      const hasClientTs = parseTimestampMs(s.updatedAt) > 0;
      const existing = existingMap.get(s.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winner = mapSbStudentToClient(existing);
        conflicts.push({ id: s.id, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner });
        resolvedRecords.push(winner);
      } else {
        const row = mapStudentRow(s, incomingIso);
        toWrite.push(row);
        resolvedRecords.push(mapSbStudentToClient(row));
      }
    }

    for (let i = 0; i < toWrite.length; i += 100) {
      const { error } = await supabase.from('students').upsert(toWrite.slice(i, i + 100), { onConflict: 'id' });
      if (error) return { ok: false, conflictCount: conflicts.length, conflicts, resolvedRecords, error: error.message };
    }
    return { ok: true, conflictCount: conflicts.length, conflicts, resolvedRecords };
  } catch (err: any) {
    return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: err?.message || String(err) };
  }
}

export async function deleteStudentFromSupabase(id: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from('students').delete().eq('id', id);
    await Promise.all([
      supabase.from('daily_logs').delete().eq('student_id', id),
      supabase.from('exam_records').delete().eq('id', id),
      supabase.from('budaya_awards').delete().eq('student_id', id),
      supabase.from('budaya_violations').delete().eq('student_id', id),
      supabase.from('student_attendances').delete().eq('student_id', id),
      supabase.from('report_overrides').delete().eq('id', id),
      supabase.from('users').delete().eq('student_id', id),
      supabase.from('users').delete().eq('uid', `usr-${id}`),
    ]);
    return !error;
  } catch {
    return false;
  }
}

export async function syncTeacherToSupabase(teacher: HomeroomTeacher): Promise<SupabaseDirectWriteResult<HomeroomTeacher>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(teacher.updatedAt);
    const hasClientTs = parseTimestampMs(teacher.updatedAt) > 0;
    const existingMap = await fetchExistingRowsByIds('homeroom_teachers', 'id', [teacher.id]);
    const existing = existingMap.get(teacher.id);
    const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner = mapSbTeacherToClient(existing);
      return { ok: true, conflictResolved: true, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner };
    }

    const row = {
      id: teacher.id,
      kelas: teacher.kelas,
      jenjang: teacher.jenjang,
      name: teacher.name,
      nik: teacher.nik,
      phone: teacher.phone,
      username: teacher.username,
      created_at: incomingIso,
    };
    const { error } = await supabase.from('homeroom_teachers').upsert(row, { onConflict: 'id' });
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: mapSbTeacherToClient(row) };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function bulkSyncTeachersToSupabase(teachers: HomeroomTeacher[]): Promise<SupabaseDirectBulkResult<HomeroomTeacher>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: 'Supabase client belum dikonfigurasi' };
  }
  if (teachers.length === 0) return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  try {
    const existingMap = await fetchExistingRowsByIds('homeroom_teachers', 'id', teachers.map((t) => t.id));
    const toWrite: any[] = [];
    const conflicts: SupabaseDirectBulkResult<HomeroomTeacher>['conflicts'] = [];
    const resolvedRecords: HomeroomTeacher[] = [];

    for (const t of teachers) {
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(t.updatedAt);
      const hasClientTs = parseTimestampMs(t.updatedAt) > 0;
      const existing = existingMap.get(t.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winner = mapSbTeacherToClient(existing);
        conflicts.push({ id: t.id, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner });
        resolvedRecords.push(winner);
      } else {
        const row = {
          id: t.id,
          kelas: t.kelas,
          jenjang: t.jenjang,
          name: t.name,
          nik: t.nik,
          phone: t.phone,
          username: t.username,
          created_at: incomingIso,
        };
        toWrite.push(row);
        resolvedRecords.push(mapSbTeacherToClient(row));
      }
    }

    if (toWrite.length > 0) {
      const { error } = await supabase.from('homeroom_teachers').upsert(toWrite, { onConflict: 'id' });
      if (error) return { ok: false, conflictCount: conflicts.length, conflicts, resolvedRecords, error: error.message };
    }
    return { ok: true, conflictCount: conflicts.length, conflicts, resolvedRecords };
  } catch (err: any) {
    return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: err?.message || String(err) };
  }
}

export async function deleteTeacherFromSupabase(id: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from('homeroom_teachers').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

function mapUserRow(user: UserAccount, explicitIso: string) {
  const cleanUsername = (user.username || `user_${String(user.id).slice(-6)}`).toLowerCase().trim();
  return {
    uid: user.id,
    email: cleanUsername ? `${cleanUsername}@smpalazhar21.sch.id` : `user-${user.id}@smpalazhar21.sch.id`,
    name: user.name,
    username: cleanUsername,
    password: user.password || null,
    role: user.role,
    student_id: user.studentId || null,
    nis: user.nis || null,
    nisn: user.nisn || null,
    kelas: user.kelas || null,
    kelas_diampu: user.kelasDiampu || null,
    term: user.term || null,
    parent_name: user.parentName || null,
    parent_phone: user.parentPhone || null,
    halaqah: user.halaqah || null,
    phone: user.phone || null,
    nik: user.nik || null,
    jabatan: user.jabatan || null,
    updated_at: explicitIso,
  };
}

export async function bulkSyncUsersToSupabase(users: UserAccount[]): Promise<SupabaseDirectBulkResult<UserAccount>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: 'Supabase client belum dikonfigurasi' };
  }
  if (users.length === 0) return { ok: true, conflictCount: 0, conflicts: [], resolvedRecords: [] };
  try {
    const uids = users.map((u) => String(u.id)).filter(Boolean);
    const existingMap = await fetchExistingRowsByIds('users', 'uid', uids);
    const seenUsernames = new Set<string>();
    const toWrite: any[] = [];
    const conflicts: SupabaseDirectBulkResult<UserAccount>['conflicts'] = [];
    const resolvedRecords: UserAccount[] = [];

    for (const u of users) {
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(u.updatedAt);
      const hasClientTs = parseTimestampMs(u.updatedAt) > 0;
      const existing = existingMap.get(String(u.id));
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winner = mapDbUserToClient(existing);
        conflicts.push({ id: String(u.id), winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner });
        resolvedRecords.push(winner);
        continue;
      }

      const row = mapUserRow(u, incomingIso);
      if (seenUsernames.has(row.username)) {
        const suffix = String(u.id).replace(/[^a-zA-Z0-9]/g, '').slice(-4) || 'dup';
        row.username = `${row.username}_${suffix}`;
        row.email = `${row.username}@smpalazhar21.sch.id`;
      }
      seenUsernames.add(row.username);
      toWrite.push(row);
      resolvedRecords.push(mapDbUserToClient(row));
    }

    for (let i = 0; i < toWrite.length; i += 100) {
      const chunk = toWrite.slice(i, i + 100);
      const { error } = await supabase.from('users').upsert(chunk, { onConflict: 'uid' });
      if (error) {
        for (const item of chunk) {
          const { error: singleErr } = await supabase.from('users').upsert(item, { onConflict: 'uid' });
          if (singleErr) {
            const suffix = String(item.uid).replace(/[^a-zA-Z0-9]/g, '').slice(-4) || 'dup';
            const { error: retryErr } = await supabase.from('users').upsert(
              { ...item, username: `${item.username}_${suffix}`, email: `${item.username}_${suffix}@smpalazhar21.sch.id` },
              { onConflict: 'uid' }
            );
            if (retryErr) {
              return { ok: false, conflictCount: conflicts.length, conflicts, resolvedRecords, error: retryErr.message };
            }
          }
        }
      }
    }
    return { ok: true, conflictCount: conflicts.length, conflicts, resolvedRecords };
  } catch (err: any) {
    return { ok: false, conflictCount: 0, conflicts: [], resolvedRecords: [], error: err?.message || String(err) };
  }
}

export async function deleteUserFromSupabase(uid: string, username?: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from('users').delete().eq('uid', uid);
    if (username) {
      await supabase.from('users').delete().eq('username', username.toLowerCase().trim());
    }
    return !error;
  } catch {
    return false;
  }
}

export async function syncSettingsToSupabase(settings: SchoolSettings): Promise<SupabaseDirectWriteResult<SchoolSettings>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(settings.updatedAt);
    const hasClientTs = parseTimestampMs(settings.updatedAt) > 0;
    const { data } = await supabase.from('school_settings').select('*').eq('id', 'main').limit(1);
    const existing = Array.isArray(data) ? data[0] : null;
    const existingMs = existing
      ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt))
      : 0;
    const unionDeletedIds = Array.from(
      new Set([
        ...(Array.isArray(existing?.data?.deletedStudentIds) ? existing.data.deletedStudentIds : []),
        ...(Array.isArray(settings.deletedStudentIds) ? settings.deletedStudentIds : []),
      ])
    );

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner: SchoolSettings = {
        ...(existing.data || {}),
        deletedStudentIds: unionDeletedIds,
        updatedAt: maxTimestampIso(existing.updated_at, existing.data?.updatedAt),
      };
      return { ok: true, conflictResolved: true, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner };
    }

    const nextSettings: SchoolSettings = { ...settings, deletedStudentIds: unionDeletedIds, updatedAt: incomingIso };
    const { error } = await supabase.from('school_settings').upsert(
      { id: 'main', data: nextSettings, updated_at: incomingIso },
      { onConflict: 'id' }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: nextSettings };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function syncExamRecordToSupabase(record: StudentExamRecord): Promise<SupabaseDirectWriteResult<StudentExamRecord>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(record.updatedAt);
    const hasClientTs = parseTimestampMs(record.updatedAt) > 0;
    const existingMap = await fetchExistingRowsByIds('exam_records', 'id', [record.studentId]);
    const existing = existingMap.get(record.studentId);
    const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.evaluated_at) : 0;

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner = mapSbExamToClient(existing);
      return { ok: true, conflictResolved: true, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner };
    }

    const row = {
      id: record.studentId,
      evaluator_name: record.evaluatorName,
      evaluated_at: String(record.evaluatedAt),
      indicators: record.indicators || {},
      general_feedback: record.generalFeedback || '',
      updated_at: incomingIso,
    };
    const { error } = await supabase.from('exam_records').upsert(row, { onConflict: 'id' });
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: mapSbExamToClient(row) };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function syncBudayaAwardToSupabase(award: BudayaAwardRecord): Promise<SupabaseDirectWriteResult<BudayaAwardRecord>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(award.updatedAt);
    const hasClientTs = parseTimestampMs(award.updatedAt) > 0;
    const existingMap = await fetchExistingRowsByIds('budaya_awards', 'id', [award.id]);
    const existing = existingMap.get(award.id);
    const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner = mapSbAwardToClient(existing);
      return { ok: true, conflictResolved: true, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner };
    }

    const row = {
      id: award.id,
      student_id: award.studentId,
      date: award.date,
      semester: award.semester || null,
      jenis_lomba: award.jenisLomba,
      juara: award.juara,
      tingkat: award.tingkat,
      kategori_penyelenggara: award.kategoriPenyelenggara || null,
      deskripsi_raport: award.deskripsiRaport,
      certificate_data_url: award.certificateDataUrl || null,
      certificate_file_name: award.certificateFileName || null,
      created_by: award.createdBy,
      created_at: incomingIso,
    };
    const { error } = await supabase.from('budaya_awards').upsert(row, { onConflict: 'id' });
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: mapSbAwardToClient(row) };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function deleteBudayaAwardFromSupabase(id: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from('budaya_awards').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function syncBudayaViolationToSupabase(
  violation: BudayaViolationRecord
): Promise<SupabaseDirectWriteResult<BudayaViolationRecord>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(violation.updatedAt);
    const hasClientTs = parseTimestampMs(violation.updatedAt) > 0;
    const existingMap = await fetchExistingRowsByIds('budaya_violations', 'id', [violation.id]);
    const existing = existingMap.get(violation.id);
    const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner = mapSbViolationToClient(existing);
      return { ok: true, conflictResolved: true, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner };
    }

    const row = {
      id: violation.id,
      student_id: violation.studentId,
      date: violation.date,
      semester: violation.semester || null,
      riwayat_tanggal: violation.riwayatTanggal || [],
      kode: violation.kode,
      deskripsi: violation.deskripsi,
      tingkatan: violation.tingkatan,
      kategori_label: violation.kategoriLabel,
      jumlah_kali: violation.jumlahKali,
      catatan_tindak_lanjut: violation.catatanTindakLanjut || null,
      created_by: violation.createdBy,
      created_at: incomingIso,
    };
    const { error } = await supabase.from('budaya_violations').upsert(row, { onConflict: 'id' });
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: mapSbViolationToClient(row) };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function deleteBudayaViolationFromSupabase(id: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from('budaya_violations').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function syncCalendarToSupabase(event: CalendarEvent): Promise<SupabaseDirectWriteResult<CalendarEvent>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(event.updatedAt);
    const hasClientTs = parseTimestampMs(event.updatedAt) > 0;
    const existingMap = await fetchExistingRowsByIds('calendar_events', 'id', [event.id]);
    const existing = existingMap.get(event.id);
    const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner = mapSbCalendarToClient(existing);
      return { ok: true, conflictResolved: true, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner };
    }

    const row = {
      id: event.id,
      title: event.title || 'Kegiatan Sekolah',
      date: event.date,
      start_time: event.startTime || '07:00',
      end_time: event.endTime || null,
      category: event.category || 'Agenda Sekolah',
      location: event.location || 'SMP Islam Al Azhar 21 Sukoharjo',
      description: event.description || '',
      created_at: incomingIso,
    };
    const { error } = await supabase.from('calendar_events').upsert(row, { onConflict: 'id' });
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: mapSbCalendarToClient(row) };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function deleteCalendarFromSupabase(id: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from('calendar_events').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function syncAttendanceToSupabase(
  att: StudentAttendanceRecord
): Promise<SupabaseDirectWriteResult<StudentAttendanceRecord>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(att.updatedAt);
    const hasClientTs = parseTimestampMs(att.updatedAt) > 0;
    const sessionPairs: Array<[string, any]> = [
      ['KEDATANGAN', att.kedatangan],
      ['SHOLAT_DZUHUR', att.sholatDzuhur],
      ['SHOLAT_ASHAR', att.sholatAshar],
      ['KEPULANGAN', att.kepulangan],
    ];
    const basePrefix = `${att.studentId}_${att.date}__`;
    const { data: existingRows } = await supabase
      .from('student_attendances')
      .select('*')
      .like('id', `${basePrefix}%`);
    const existingMap = new Map<string, any>();
    if (Array.isArray(existingRows)) {
      for (const r of existingRows) {
        if (r?.id) existingMap.set(r.id, r);
      }
    }

    const toWrite: any[] = [];
    let hadConflict = false;
    const combinedMap = new Map<string, any>(existingMap);

    for (const [sessionName, detail] of sessionPairs) {
      if (!detail) continue;
      const rowId = `${att.studentId}_${att.date}__${sessionName}`;
      const existingRow = existingMap.get(rowId);
      const existingMeta = existingRow ? parseAttendanceVerifiedMeta(existingRow.verified_by) : null;
      const existingMs = existingRow
        ? Math.max(parseTimestampMs(existingMeta?.updatedAt), parseTimestampMs(existingRow.created_at))
        : 0;
      if (existingRow && hasClientTs && existingMs > incomingMs) {
        hadConflict = true;
      } else {
        const sbRow = {
          id: rowId,
          student_id: att.studentId,
          date: att.date,
          session: sessionName,
          status: detail.status || 'Hadir',
          method: detail.method || 'MANUAL',
          time: detail.time || '07:00',
          verified_by: JSON.stringify({
            deviceCode: detail.deviceCode || 'System',
            updatedAt: incomingIso,
            ...(detail.lokasi ? { lokasi: detail.lokasi } : {}),
            ...(att.catatan ? { catatan: att.catatan } : {}),
            ...(detail.waNotifSent !== undefined ? { waNotifSent: detail.waNotifSent } : {}),
            ...(detail.waNotifSentAt ? { waNotifSentAt: detail.waNotifSentAt } : {}),
            ...(detail.waParentPhone ? { waParentPhone: detail.waParentPhone } : {}),
          }),
          created_at: incomingIso,
        };
        toWrite.push(sbRow);
        combinedMap.set(rowId, sbRow);
      }
    }

    if (toWrite.length > 0) {
      const { error } = await supabase.from('student_attendances').upsert(toWrite, { onConflict: 'id' });
      if (error) return { ok: false, error: error.message };
    }
    const grouped = groupAttendanceRows(Array.from(combinedMap.values()));
    return {
      ok: true,
      conflictResolved: hadConflict,
      winner: hadConflict ? 'supabase' : 'client',
      serverUpdatedAt: grouped[0]?.updatedAt || incomingIso,
      resolvedRecord: grouped[0] || att,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function deleteAttendanceFromSupabase(id: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const [r1, r2] = await Promise.all([
      supabase.from('student_attendances').delete().eq('id', id),
      supabase.from('student_attendances').delete().like('id', `${id}__%`),
    ]);
    return !r1.error && !r2.error;
  } catch {
    return false;
  }
}

export async function syncReportOverrideToSupabase(
  studentId: string,
  data: StudentReportOverride | any
): Promise<SupabaseDirectWriteResult<StudentReportOverride>> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const { iso: incomingIso, ms: incomingMs } = resolveEffectiveIso(data?.updatedAt);
    const hasClientTs = parseTimestampMs(data?.updatedAt) > 0;
    const existingMap = await fetchExistingRowsByIds('report_overrides', 'id', [studentId]);
    const existing = existingMap.get(studentId);
    const existingMs = existing
      ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt))
      : 0;

    if (existing && hasClientTs && existingMs > incomingMs) {
      const winner = {
        ...(existing.data || {}),
        updatedAt: maxTimestampIso(existing.updated_at, existing.data?.updatedAt),
      };
      return { ok: true, conflictResolved: true, winner: 'supabase', serverUpdatedAt: winner.updatedAt, resolvedRecord: winner };
    }

    const nextData = { ...(data || {}), updatedAt: incomingIso };
    const { error } = await supabase
      .from('report_overrides')
      .upsert({ id: studentId, data: nextData, updated_at: incomingIso }, { onConflict: 'id' });
    if (error) return { ok: false, error: error.message };
    return { ok: true, conflictResolved: false, winner: 'client', serverUpdatedAt: incomingIso, resolvedRecord: nextData };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function resetOperationalInSupabase(options: {
  clearDailyLogs?: boolean;
  clearExams?: boolean;
  clearAttendance?: boolean;
  clearViolations?: boolean;
  clearAwards?: boolean;
  resetEpoch?: number;
  resetBy?: string;
}): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const ops: PromiseLike<any>[] = [];
    if (options.clearDailyLogs) ops.push(supabase.from('daily_logs').delete().neq('id', '__none__'));
    if (options.clearExams) ops.push(supabase.from('exam_records').delete().neq('id', '__none__'));
    if (options.clearAttendance) ops.push(supabase.from('student_attendances').delete().neq('id', '__none__'));
    if (options.clearViolations) ops.push(supabase.from('budaya_violations').delete().neq('id', '__none__'));
    if (options.clearAwards) ops.push(supabase.from('budaya_awards').delete().neq('id', '__none__'));
    const results = await Promise.all(ops);
    if (results.some((r) => r?.error)) return false;

    const resetEpoch = options.resetEpoch || Date.now();
    const resetIso = new Date(resetEpoch).toISOString();
    const { data } = await supabase.from('school_settings').select('*').eq('id', 'main').limit(1);
    const existingData = Array.isArray(data) && data[0]?.data ? data[0].data : {};
    await supabase.from('school_settings').upsert(
      {
        id: 'main',
        data: {
          ...existingData,
          lastOperationalResetEpoch: resetEpoch,
          lastOperationalResetAt: resetIso,
          lastOperationalResetBy: options.resetBy || 'Administrator',
          updatedAt: resetIso,
        },
        updated_at: resetIso,
      },
      { onConflict: 'id' }
    );
    return true;
  } catch {
    return false;
  }
}

export async function resetAllMasterInSupabase(options: {
  resetEpoch?: number;
  resetBy?: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Supabase client belum dikonfigurasi' };
  }
  try {
    const results = await Promise.all([
      supabase.from('daily_logs').delete().neq('id', '__none__'),
      supabase.from('exam_records').delete().neq('id', '__none__'),
      supabase.from('student_attendances').delete().neq('id', '__none__'),
      supabase.from('budaya_violations').delete().neq('id', '__none__'),
      supabase.from('budaya_awards').delete().neq('id', '__none__'),
      supabase.from('calendar_events').delete().neq('id', '__none__'),
      supabase.from('report_overrides').delete().neq('id', '__none__'),
      supabase.from('students').delete().neq('id', '__none__'),
      supabase.from('homeroom_teachers').delete().neq('id', '__none__'),
      supabase.from('users').delete().neq('role', 'admin').neq('uid', 'usr-admin-1'),
    ]);
    const failed = results.find((r) => r?.error);
    if (failed?.error) return { ok: false, error: failed.error.message };

    const resetEpoch = options.resetEpoch || Date.now();
    const resetIso = new Date(resetEpoch).toISOString();
    const { data } = await supabase.from('school_settings').select('*').eq('id', 'main').limit(1);
    const existingData = Array.isArray(data) && data[0]?.data ? data[0].data : {};
    await supabase.from('school_settings').upsert(
      {
        id: 'main',
        data: {
          ...existingData,
          deletedStudentIds: [],
          lastOperationalResetEpoch: resetEpoch,
          lastOperationalResetAt: resetIso,
          lastOperationalResetBy: options.resetBy || 'Administrator',
          lastFullResetEpoch: resetEpoch,
          updatedAt: resetIso,
        },
        updated_at: resetIso,
      },
      { onConflict: 'id' }
    );
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}
