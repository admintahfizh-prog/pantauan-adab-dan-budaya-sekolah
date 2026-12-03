import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import * as dbQueries from './src/db/queries.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function extractCleanSupabaseUrl(): string {
  for (const val of [
    process.env.VITE_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_URL,
    process.env.DATABASE_URL,
  ]) {
    if (typeof val === 'string') {
      const match = val.match(/https:\/\/[a-z0-9_-]+\.supabase\.co/i);
      if (match) return match[0];
    }
  }
  return 'https://zuevvzjpalncxsabsrvs.supabase.co';
}

function extractCleanSupabaseKey(): string {
  for (const val of [
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.VITE_SUPABASE_URL,
    process.env.DATABASE_URL,
    process.env.VITE_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_ANON_KEY,
    process.env.SUPABASE_KEY,
  ]) {
    if (typeof val === 'string' && val.trim().startsWith('sb_sec')) return val.trim();
  }
  if (
    typeof process.env.SUPABASE_SERVICE_ROLE_KEY === 'string' &&
    process.env.SUPABASE_SERVICE_ROLE_KEY.trim().length > 20
  ) {
    return process.env.SUPABASE_SERVICE_ROLE_KEY.trim();
  }
  for (const val of [
    process.env.VITE_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_ANON_KEY,
    process.env.SUPABASE_KEY,
  ]) {
    if (
      typeof val === 'string' &&
      (val.trim().startsWith('sb_pub') || val.trim().startsWith('eyJ') || val.trim().length > 20)
    ) {
      return val.trim();
    }
  }
  return 'sb_secret_EUO-4Zj5N4h7VsATk8fy9g__Qer5bwT';
}

export async function createServerApp(): Promise<express.Express> {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const isVercelRuntime = Boolean(process.env.VERCEL || process.env.NOW_REGION);

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Allow cross-origin /api requests (e.g., from Hostinger static frontend)
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // API Health Endpoint
  app.get('/api/health', (req, res) => {
    const dbUrl = (process.env.DATABASE_URL || '').trim();
    const isUrlHttp = dbUrl.startsWith('https://') || dbUrl.startsWith('http://');
    const isSupabaseDb = Boolean(
      dbUrl &&
        dbUrl.includes('supabase') &&
        (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://'))
    );
    const supabaseUrl = extractCleanSupabaseUrl();
    const supabaseKey = extractCleanSupabaseKey();
    const isSupabaseSdk = Boolean(supabaseUrl && supabaseKey);
    const isCustomDb = Boolean(
      dbUrl &&
        (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://')) &&
        !dbUrl.includes('supabase')
    );

    let engine = 'Cloud SQL PostgreSQL (Google Cloud)';
    if (isSupabaseDb) {
      engine = 'Supabase PostgreSQL (via DATABASE_URL)';
    } else if (isCustomDb) {
      engine = 'Custom PostgreSQL (via DATABASE_URL)';
    } else if (isSupabaseSdk) {
      engine = 'Supabase REST/SDK';
    }

    const maskedHost = isSupabaseSdk
      ? `URL: ${supabaseUrl.replace(/^https?:\/\//i, '')}`
      : dbUrl.includes('@')
      ? dbUrl.split('@')[1].split('/')[0]
      : 'none';

    res.json({
      status: 'ok',
      engine,
      runtime: isVercelRuntime ? 'vercel-serverless' : 'node-express',
      supabaseConnected: isSupabaseDb || isSupabaseSdk,
      isHttpsUrlEnteredAsDatabaseUrl: isUrlHttp,
      databaseUrlConfigured: Boolean(
        dbUrl && (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://'))
      ),
      supabaseUrlDetected: Boolean(supabaseUrl),
      supabaseKeyDetected: Boolean(supabaseKey),
      cloudSqlActive: Boolean(process.env.SQL_HOST),
      maskedHost,
      timestamp: new Date().toISOString(),
    });
  });

  // Endpoint cek status koneksi Supabase secara langsung
  app.get('/api/supabase-status', async (req, res) => {
    try {
      const cleanSupabaseUrl = extractCleanSupabaseUrl();

      let cleanAnonKey = '';
      for (const val of [
        process.env.VITE_SUPABASE_ANON_KEY,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        process.env.SUPABASE_PUBLISHABLE_KEY,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        process.env.SUPABASE_ANON_KEY,
        process.env.SUPABASE_KEY,
      ]) {
        if (typeof val === 'string' && (val.startsWith('sb_pub') || val.startsWith('eyJ') || val.length > 20)) {
          cleanAnonKey = val.trim();
          break;
        }
      }

      let cleanSecretKey = '';
      for (const val of [
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        process.env.VITE_SUPABASE_URL,
        process.env.DATABASE_URL,
      ]) {
        if (typeof val === 'string' && (val.trim().startsWith('sb_sec') || (val === process.env.SUPABASE_SERVICE_ROLE_KEY && val.trim().length > 20))) {
          cleanSecretKey = val.trim();
          break;
        }
      }

      const activeKey = cleanSecretKey || cleanAnonKey || extractCleanSupabaseKey();
      let connectionTested = false;
      let pingError: string | null = null;
      let pingSuccess = false;

      if (cleanSupabaseUrl && activeKey) {
        try {
          const { createClient } = await import('@supabase/supabase-js');
          const testClient = createClient(cleanSupabaseUrl, activeKey);
          const { error } = await testClient.from('students').select('id').limit(1);
          connectionTested = true;
          if (error) {
            pingError = error.message;
            const isMissingTable =
              error.message.includes('relation') ||
              error.message.includes('does not exist') ||
              error.message.includes('schema cache') ||
              error.code === '42P01' ||
              error.code === 'PGRST205';

            if (isMissingTable) {
              pingSuccess = true;
            }
          } else {
            pingSuccess = true;
          }
        } catch (e: any) {
          pingError = e.message;
        }
      }

      res.json({
        success: true,
        summary: {
          supabaseConnected: pingSuccess,
          cleanSupabaseUrl,
          connectionTested,
          pingSuccess,
          pingError,
          tablesCreatedInSupabase: pingSuccess && !pingError,
          currentEngine: pingSuccess ? 'Supabase Client SDK' : 'Cloud SQL PostgreSQL',
        },
        diagnostics: {
          supabaseUrlDetected: cleanSupabaseUrl || 'none',
          anonKeyDetected: Boolean(cleanAnonKey),
          secretKeyDetected: Boolean(cleanSecretKey || activeKey),
          rawPingError: pingError,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Inisialisasi Supabase Server Client untuk sinkronisasi otomatis
  const { createClient } = await import('@supabase/supabase-js');
  const resolveServerSupabaseUrl = () => {
    for (const val of [process.env.VITE_SUPABASE_URL, process.env.SUPABASE_URL, process.env.DATABASE_URL]) {
      if (typeof val === 'string') {
        const match = val.match(/https:\/\/[a-z0-9_-]+\.supabase\.co/i);
        if (match) return match[0];
      }
    }
    return 'https://zuevvzjpalncxsabsrvs.supabase.co';
  };
  const resolveServerSupabaseKey = () => {
    for (const val of [
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      process.env.VITE_SUPABASE_URL,
      process.env.DATABASE_URL,
      process.env.VITE_SUPABASE_ANON_KEY,
      process.env.SUPABASE_ANON_KEY,
      process.env.SUPABASE_KEY,
    ]) {
      if (typeof val === 'string' && val.trim().startsWith('sb_sec')) return val.trim();
    }
    for (const val of [process.env.VITE_SUPABASE_ANON_KEY, process.env.SUPABASE_ANON_KEY, process.env.SUPABASE_KEY]) {
      if (typeof val === 'string' && (val.trim().startsWith('sb_pub') || val.trim().startsWith('eyJ') || val.trim().length > 20)) {
        return val.trim();
      }
    }
    return 'sb_secret_EUO-4Zj5N4h7VsATk8fy9g__Qer5bwT';
  };
  const SUPABASE_URL = resolveServerSupabaseUrl();
  const SUPABASE_KEY = resolveServerSupabaseKey();
  const serverSupabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  const safeSupabaseSync = async (thenable: any, label = 'supabase'): Promise<{ ok: boolean; error?: string }> => {
    try {
      const result: any = await Promise.resolve(thenable);
      if (result && result.error) {
        console.warn(`Supabase ${label} sync warning:`, result.error.message || result.error);
        return { ok: false, error: result.error.message || String(result.error) };
      }
      return { ok: true };
    } catch (err: any) {
      console.warn(`Supabase ${label} sync note:`, err?.message || err);
      return { ok: false, error: err?.message || String(err) };
    }
  };

  const fetchAllFromSupabase = async (
    table: string,
    orderCol = 'id'
  ): Promise<{ data: any[]; error: string | null }> => {
    const PAGE_SIZE = 1000;
    const allRows: any[] = [];
    let from = 0;
    try {
      while (true) {
        const { data, error } = await serverSupabase
          .from(table)
          .select('*')
          .order(orderCol, { ascending: true })
          .range(from, from + PAGE_SIZE - 1);
        if (error) {
          console.warn(`Supabase fetchAll(${table}) warning:`, error.message);
          return { data: allRows, error: error.message };
        }
        if (!Array.isArray(data) || data.length === 0) {
          break;
        }
        allRows.push(...data);
        if (data.length < PAGE_SIZE) {
          break;
        }
        from += PAGE_SIZE;
      }
      return { data: allRows, error: null };
    } catch (err: any) {
      console.warn(`Supabase fetchAll(${table}) exception:`, err?.message || err);
      return { data: allRows, error: err?.message || String(err) };
    }
  };

  const parseTimestampMs = (val: unknown): number => {
    if (!val) return 0;
    if (val instanceof Date) return Number.isNaN(val.getTime()) ? 0 : val.getTime();
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    if (typeof val === 'string') {
      const ms = Date.parse(val);
      return Number.isNaN(ms) ? 0 : ms;
    }
    return 0;
  };

  const resolveEffectiveWriteIso = (incomingUpdatedAt?: unknown): { iso: string; ms: number } => {
    const nowMs = Date.now();
    const parsed = parseTimestampMs(incomingUpdatedAt);
    if (parsed > 0 && parsed <= nowMs + 60_000) {
      return { iso: new Date(parsed).toISOString(), ms: parsed };
    }
    return { iso: new Date(nowMs).toISOString(), ms: nowMs };
  };

  const maxTimestampIso = (...candidates: unknown[]): string => {
    let maxMs = 0;
    for (const c of candidates) {
      const ms = parseTimestampMs(c);
      if (ms > maxMs) maxMs = ms;
    }
    return new Date(maxMs > 0 ? maxMs : Date.now()).toISOString();
  };

  const fetchExistingSupabaseRow = async (
    table: string,
    idCol: string,
    idVal: string
  ): Promise<any | null> => {
    try {
      const { data, error } = await serverSupabase
        .from(table)
        .select('*')
        .eq(idCol, idVal)
        .limit(1);
      if (error || !Array.isArray(data) || data.length === 0) return null;
      return data[0];
    } catch {
      return null;
    }
  };

  const fetchExistingSupabaseRowsByIds = async (
    table: string,
    idCol: string,
    idVals: string[]
  ): Promise<Map<string, any>> => {
    const map = new Map<string, any>();
    if (!idVals || idVals.length === 0) return map;
    try {
      const CHUNK = 150;
      for (let i = 0; i < idVals.length; i += CHUNK) {
        const slice = idVals.slice(i, i + CHUNK);
        const { data, error } = await serverSupabase
          .from(table)
          .select('*')
          .in(idCol, slice);
        if (!error && Array.isArray(data)) {
          for (const row of data) {
            if (row?.[idCol]) map.set(String(row[idCol]), row);
          }
        }
      }
    } catch {}
    return map;
  };

  const mapDbUserToClient = (u: any) => ({
    id: String(u.uid || u.id),
    uid: String(u.uid || u.id),
    email: u.email || undefined,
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
  });

  const mapSbStudentToClient = (s: any) => ({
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
  });

  const mapSbTeacherToClient = (t: any) => ({
    id: t.id,
    kelas: t.kelas,
    jenjang: t.jenjang,
    name: t.name,
    nik: t.nik,
    phone: t.phone,
    username: t.username,
    updatedAt: t.updated_at || t.created_at || t.createdAt || undefined,
  });

  const mapSbDailyLogToClient = (l: any) => {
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
  };

  const mapSbExamToClient = (r: any) => ({
    studentId: r.id,
    evaluatorName: r.evaluator_name ?? r.evaluatorName,
    evaluatedAt: r.evaluated_at ?? r.evaluatedAt,
    indicators: r.indicators || {},
    generalFeedback: r.general_feedback ?? r.generalFeedback ?? '',
    updatedAt: r.updated_at || r.updatedAt || r.evaluated_at || undefined,
  });

  const mapSbAwardToClient = (a: any) => ({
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
  });

  const mapSbViolationToClient = (v: any) => ({
    id: v.id,
    studentId: v.student_id ?? v.studentId,
    date: v.date,
    semester: v.semester || undefined,
    riwayatTanggal: Array.isArray(v.riwayat_tanggal) ? v.riwayat_tanggal : Array.isArray(v.riwayatTanggal) ? v.riwayatTanggal : [],
    kode: v.kode,
    deskripsi: v.deskripsi,
    tingkatan: v.tingkatan,
    kategoriLabel: v.kategori_label ?? v.kategoriLabel,
    jumlahKali: Number(v.jumlah_kali ?? v.jumlahKali ?? 1),
    catatanTindakLanjut: v.catatan_tindak_lanjut ?? v.catatanTindakLanjut ?? undefined,
    createdBy: v.created_by ?? v.createdBy,
    updatedAt: v.updated_at || v.created_at || v.createdAt || undefined,
  });

  const mapSbCalendarToClient = (c: any) => ({
    id: c.id,
    title: c.title,
    date: c.date,
    startTime: c.start_time ?? c.startTime,
    endTime: c.end_time ?? c.endTime ?? undefined,
    category: c.category,
    location: c.location,
    description: c.description,
    targetAudience: 'Semua (Siswa, Guru & Orang Tua)' as const,
    updatedAt: c.updated_at || c.created_at || c.createdAt || undefined,
  });

  const parseAttendanceVerifiedMeta = (rawVerifiedBy: any) => {
    if (typeof rawVerifiedBy === 'string' && rawVerifiedBy.trim().startsWith('{')) {
      try {
        return JSON.parse(rawVerifiedBy);
      } catch {}
    }
    return { deviceCode: rawVerifiedBy || 'System' };
  };

  const groupAttendanceRows = (rows: any[]) => {
    const groupedAttendancesMap = new Map<string, any>();
    for (const att of rows) {
      const studentId = att.studentId ?? att.student_id;
      const date = att.date;
      if (!studentId || !date) continue;
      const baseId = `${studentId}_${date}`;
      const meta = parseAttendanceVerifiedMeta(att.verifiedBy ?? att.verified_by);
      const rowTs = maxTimestampIso(meta.updatedAt, att.created_at, att.createdAt);

      if (!groupedAttendancesMap.has(baseId)) {
        groupedAttendancesMap.set(baseId, {
          id: baseId,
          studentId,
          date,
          updatedAt: rowTs,
        });
      }
      const target = groupedAttendancesMap.get(baseId);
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
    return Array.from(groupedAttendancesMap.values());
  };

  // Bootstrap initial state: Supabase adalah sumber kebenaran utama (authoritative), fallback ke local PG hanya jika Supabase error
  app.get('/api/bootstrap', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    try {
      const [
        sbStudentsRes,
        sbTeachersRes,
        sbDailyLogsRes,
        sbSettingsRes,
        sbExamRecordsRes,
        sbAwardsRes,
        sbViolationsRes,
        sbCalendarRes,
        sbAttendancesRes,
        sbOverridesRes,
        sbUsersRes,
      ] = await Promise.all([
        fetchAllFromSupabase('students'),
        fetchAllFromSupabase('homeroom_teachers'),
        fetchAllFromSupabase('daily_logs'),
        fetchAllFromSupabase('school_settings'),
        fetchAllFromSupabase('exam_records'),
        fetchAllFromSupabase('budaya_awards'),
        fetchAllFromSupabase('budaya_violations'),
        fetchAllFromSupabase('calendar_events'),
        fetchAllFromSupabase('student_attendances'),
        fetchAllFromSupabase('report_overrides'),
        fetchAllFromSupabase('users'),
      ]);

      const effectiveStudents = !sbStudentsRes.error
        ? sbStudentsRes.data.map(mapSbStudentToClient)
        : (await dbQueries.getAllStudents().catch(() => [])).map(mapSbStudentToClient);

      const effectiveHomeroomTeachers = !sbTeachersRes.error
        ? sbTeachersRes.data.map(mapSbTeacherToClient)
        : (await dbQueries.getAllHomeroomTeachers().catch(() => [])).map(mapSbTeacherToClient);

      let effectiveUsers = !sbUsersRes.error
        ? sbUsersRes.data.map(mapDbUserToClient)
        : (await dbQueries.getAllUsers().catch(() => [])).map(mapDbUserToClient);

      const effectiveDailyLogs = !sbDailyLogsRes.error
        ? sbDailyLogsRes.data.map(mapSbDailyLogToClient)
        : (await dbQueries.getAllDailyLogs().catch(() => [])).map(mapSbDailyLogToClient);

      const mainSettingRow = !sbSettingsRes.error
        ? sbSettingsRes.data.find((s: any) => s.id === 'main') || sbSettingsRes.data[0] || null
        : await dbQueries.getSchoolSettingsRecord().catch(() => null);
      const effectiveSettings = mainSettingRow?.data
        ? {
            ...mainSettingRow.data,
            updatedAt: maxTimestampIso(mainSettingRow.updated_at, mainSettingRow.updatedAt, mainSettingRow.data.updatedAt),
          }
        : null;

      const effectiveExamRecords = !sbExamRecordsRes.error
        ? sbExamRecordsRes.data.map(mapSbExamToClient)
        : (await dbQueries.getAllExamRecords().catch(() => [])).map(mapSbExamToClient);

      const effectiveBudayaAwards = !sbAwardsRes.error
        ? sbAwardsRes.data.map(mapSbAwardToClient)
        : (await dbQueries.getAllBudayaAwards().catch(() => [])).map(mapSbAwardToClient);

      const effectiveBudayaViolations = !sbViolationsRes.error
        ? sbViolationsRes.data.map(mapSbViolationToClient)
        : (await dbQueries.getAllBudayaViolations().catch(() => [])).map(mapSbViolationToClient);

      const effectiveCalendarEvents = !sbCalendarRes.error
        ? sbCalendarRes.data.map(mapSbCalendarToClient)
        : (await dbQueries.getAllCalendarEvents().catch(() => [])).map(mapSbCalendarToClient);

      const rawAttendances = !sbAttendancesRes.error
        ? sbAttendancesRes.data
        : await dbQueries.getAllAttendances().catch(() => []);
      const effectiveAttendances = groupAttendanceRows(rawAttendances);

      const rawOverrides = !sbOverridesRes.error
        ? sbOverridesRes.data
        : await dbQueries.getAllReportOverrides().catch(() => []);
      const effectiveOverrides = rawOverrides.reduce((acc: any, curr: any) => {
        if (curr?.id && curr.data) {
          acc[curr.id] = {
            ...curr.data,
            updatedAt: maxTimestampIso(curr.updated_at, curr.updatedAt, curr.data.updatedAt),
          };
        }
        return acc;
      }, {});

      let synthesizedStudents = effectiveStudents;
      if (synthesizedStudents.length === 0 && effectiveUsers.length > 0) {
        synthesizedStudents = effectiveUsers
          .filter((u: any) => u.role === 'murid' || (!u.role && u.studentId))
          .map((u: any) => ({
            id: u.studentId || u.uid || u.id,
            name: u.name,
            username: u.username,
            password: u.password || u.nis || '123456',
            nis: u.nis || '',
            nisn: u.nisn || '',
            kelas: u.kelas || '7A Tahfizh',
            term: u.term || 'II (Dua)',
            parentName: u.parentName || '',
            parentPhone: u.parentPhone || u.phone || '',
            halaqah: u.halaqah || '',
            updatedAt: u.updatedAt,
          }));
      }

      if (effectiveUsers.length === 0 && synthesizedStudents.length > 0) {
        effectiveUsers = synthesizedStudents.map((s: any) => ({
          id: `usr-${s.id}`,
          uid: `usr-${s.id}`,
          name: s.name,
          username: s.username,
          password: s.password || s.nis || '123456',
          role: 'murid',
          studentId: s.id,
          nis: s.nis,
          nisn: s.nisn,
          kelas: s.kelas,
          kelasDiampu: s.kelas,
          term: s.term,
          parentName: s.parentName,
          parentPhone: s.parentPhone,
          halaqah: s.halaqah,
          updatedAt: s.updatedAt,
        }));
      }

      res.json({
        success: true,
        source: !sbUsersRes.error && !sbDailyLogsRes.error ? 'supabase' : 'postgresql-fallback',
        serverTime: new Date().toISOString(),
        data: {
          students: synthesizedStudents,
          homeroomTeachers: effectiveHomeroomTeachers,
          dailyLogs: effectiveDailyLogs,
          schoolSettings: effectiveSettings,
          examRecords: effectiveExamRecords,
          budayaAwards: effectiveBudayaAwards,
          budayaViolations: effectiveBudayaViolations,
          calendarEvents: effectiveCalendarEvents,
          studentAttendances: effectiveAttendances,
          reportOverrides: effectiveOverrides,
          users: effectiveUsers,
        },
      });
    } catch (error: any) {
      console.error('Error in /api/bootstrap:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Students endpoints (Supabase authoritative + Last-Write-Wins)
  const mapStudentToSupabase = (s: any, explicitIso?: string) => ({
    id: s.id,
    name: s.name,
    nis: s.nis || '',
    nisn: s.nisn || '',
    kelas: s.kelas || '7A Tahfizh',
    term: s.term || 'II (Dua)',
    parent_name: s.parentName || '',
    parent_phone: s.parentPhone || '',
    username: s.username || '',
    halaqah: s.halaqah || null,
    musyrif_tahfizh: s.musyrifTahfizh || null,
    target_juz: s.targetJuz || null,
    capaian_juz: s.capaianJuz || null,
    surah_terakhir_tahfizh: s.surahTerakhirTahfizh || null,
    predikat_tahfizh: s.predikatTahfizh || null,
    updated_at: explicitIso || resolveEffectiveWriteIso(s.updatedAt).iso,
  });

  app.post('/api/students', async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow('students', 'id', incoming.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbStudentToClient(existing);
        try {
          await dbQueries.upsertStudent(winnerClient);
        } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          student: winnerClient,
          resolvedRecord: winnerClient,
        });
      }

      const sbRow = mapStudentToSupabase(incoming, incomingIso);
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('students').upsert(sbRow, { onConflict: 'id' }),
        'students.upsert'
      );
      const resolved = mapSbStudentToClient(sbRow);
      try {
        await dbQueries.upsertStudent(resolved);
      } catch (pgErr: any) {
        console.warn('PG students.upsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        student: resolved,
        resolvedRecord: resolved,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/students/bulk', async (req, res) => {
    try {
      const studentList = Array.isArray(req.body?.students) ? req.body.students : [];
      const ids = studentList.map((s: any) => s?.id).filter(Boolean);
      const existingMap = await fetchExistingSupabaseRowsByIds('students', 'id', ids);

      const toWrite: any[] = [];
      const conflicts: any[] = [];
      const resolvedRecords: any[] = [];

      for (const s of studentList) {
        if (!s?.id) continue;
        const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(s.updatedAt);
        const hasClientTs = parseTimestampMs(s.updatedAt) > 0;
        const existing = existingMap.get(s.id);
        const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

        if (existing && hasClientTs && existingMs > incomingMs) {
          const winnerClient = mapSbStudentToClient(existing);
          conflicts.push({ id: s.id, winner: 'supabase', serverUpdatedAt: winnerClient.updatedAt, resolvedRecord: winnerClient });
          resolvedRecords.push(winnerClient);
          try { await dbQueries.upsertStudent(winnerClient); } catch {}
        } else {
          const sbRow = mapStudentToSupabase(s, incomingIso);
          toWrite.push(sbRow);
          resolvedRecords.push(mapSbStudentToClient(sbRow));
        }
      }

      let supabaseSynced = true;
      let warning: string | undefined;
      if (toWrite.length > 0) {
        const CHUNK = 150;
        for (let i = 0; i < toWrite.length; i += CHUNK) {
          const batch = toWrite.slice(i, i + CHUNK);
          const sbRes = await safeSupabaseSync(
            serverSupabase.from('students').upsert(batch, { onConflict: 'id' }),
            'students.bulkUpsert'
          );
          if (!sbRes.ok) {
            supabaseSynced = false;
            warning = sbRes.error;
          }
        }
      }
      try {
        await dbQueries.bulkUpsertStudents(toWrite.map(mapSbStudentToClient));
      } catch (pgErr: any) {
        console.warn('PG students.bulkUpsert note:', pgErr?.message);
      }
      if (!supabaseSynced) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: warning });
      }
      res.json({
        success: true,
        count: toWrite.length,
        conflictCount: conflicts.length,
        conflicts,
        resolvedRecords,
        supabaseSynced: true,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/students/:id', async (req, res) => {
    try {
      const studentId = req.params.id;
      const usernameParam = typeof req.query.username === 'string' ? req.query.username.toLowerCase().trim() : '';

      const sbDelStudent = await safeSupabaseSync(serverSupabase.from('students').delete().eq('id', studentId), 'students.delete');
      await Promise.all([
        safeSupabaseSync(serverSupabase.from('daily_logs').delete().eq('student_id', studentId), 'daily_logs.deleteByStudent'),
        safeSupabaseSync(serverSupabase.from('exam_records').delete().eq('id', studentId), 'exam_records.deleteByStudent'),
        safeSupabaseSync(serverSupabase.from('budaya_awards').delete().eq('student_id', studentId), 'budaya_awards.deleteByStudent'),
        safeSupabaseSync(serverSupabase.from('budaya_violations').delete().eq('student_id', studentId), 'budaya_violations.deleteByStudent'),
        safeSupabaseSync(serverSupabase.from('student_attendances').delete().eq('student_id', studentId), 'student_attendances.deleteByStudent'),
        safeSupabaseSync(serverSupabase.from('report_overrides').delete().eq('id', studentId), 'report_overrides.deleteByStudent'),
        safeSupabaseSync(serverSupabase.from('users').delete().eq('student_id', studentId), 'users.deleteByStudent'),
        safeSupabaseSync(serverSupabase.from('users').delete().eq('uid', `usr-${studentId}`), 'users.deleteByUid'),
        safeSupabaseSync(serverSupabase.from('users').delete().eq('uid', studentId), 'users.deleteByRawId'),
        ...(usernameParam
          ? [safeSupabaseSync(serverSupabase.from('users').delete().eq('username', usernameParam).eq('role', 'murid'), 'users.deleteByUsername')]
          : []),
      ]);

      try {
        await dbQueries.deleteStudentById(studentId);
        await dbQueries.deleteUsersByStudentId(studentId);
        await dbQueries.deleteUserByUid(`usr-${studentId}`).catch(() => {});
        await dbQueries.deleteUserByUid(studentId).catch(() => {});
      } catch (pgErr: any) {
        console.warn('PG students.delete note:', pgErr?.message);
      }

      if (!sbDelStudent.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbDelStudent.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Daily log endpoint (Supabase authoritative + Last-Write-Wins)
  app.post('/api/daily-logs', async (req, res) => {
    try {
      const log = req.body || {};
      const logId = log.id || `${log.studentId}_${log.date}`;
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(log.updatedAt);
      const hasClientTs = parseTimestampMs(log.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow('daily_logs', 'id', logId);
      const existingMs = existing
        ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt))
        : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbDailyLogToClient(existing);
        try {
          await dbQueries.upsertDailyLog({
            id: winnerClient.id,
            studentId: winnerClient.studentId,
            date: winnerClient.date,
            data: winnerClient,
            isBerhalangan: Boolean(winnerClient.isBerhalangan),
            isSubmitted: Boolean(winnerClient.isSubmitted),
            parentVerified: Boolean(winnerClient.parentVerified),
            teacherVerified: Boolean(winnerClient.teacherVerified),
            updatedAt: winnerClient.updatedAt,
          });
        } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          record: winnerClient,
          resolvedRecord: winnerClient,
        });
      }

      const normalizedLog = { ...log, id: logId, updatedAt: incomingIso };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('daily_logs').upsert({
          id: logId,
          student_id: log.studentId,
          date: log.date,
          data: normalizedLog,
          is_berhalangan: Boolean(log.isBerhalangan),
          is_submitted: Boolean(log.isSubmitted),
          parent_verified: Boolean(log.parentVerified),
          teacher_verified: Boolean(log.teacherVerified),
          updated_at: incomingIso,
        }, { onConflict: 'id' }),
        'daily_logs.upsert'
      );

      try {
        await dbQueries.upsertDailyLog({
          id: logId,
          studentId: log.studentId,
          date: log.date,
          data: normalizedLog,
          isBerhalangan: Boolean(log.isBerhalangan),
          isSubmitted: Boolean(log.isSubmitted),
          parentVerified: Boolean(log.parentVerified),
          teacherVerified: Boolean(log.teacherVerified),
          updatedAt: incomingIso,
        });
      } catch (pgErr: any) {
        console.warn('PG daily_logs.upsert note:', pgErr?.message);
      }

      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        record: normalizedLog,
        resolvedRecord: normalizedLog,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Bulk sync daily logs (Supabase authoritative + Last-Write-Wins)
  app.post('/api/daily-logs/bulk', async (req, res) => {
    try {
      const logs = Array.isArray(req.body?.logs) ? req.body.logs : [];
      const ids = logs.map((l: any) => l?.id || `${l?.studentId}_${l?.date}`).filter(Boolean);
      const existingMap = await fetchExistingSupabaseRowsByIds('daily_logs', 'id', ids);

      const toWriteMapped: any[] = [];
      const toWriteSupabase: any[] = [];
      const conflicts: any[] = [];
      const resolvedRecords: any[] = [];

      for (const log of logs) {
        if (!log?.studentId || !log?.date) continue;
        const logId = log.id || `${log.studentId}_${log.date}`;
        const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(log.updatedAt);
        const hasClientTs = parseTimestampMs(log.updatedAt) > 0;
        const existing = existingMap.get(logId);
        const existingMs = existing
          ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt))
          : 0;

        if (existing && hasClientTs && existingMs > incomingMs) {
          const winnerClient = mapSbDailyLogToClient(existing);
          conflicts.push({ id: logId, winner: 'supabase', serverUpdatedAt: winnerClient.updatedAt, resolvedRecord: winnerClient });
          resolvedRecords.push(winnerClient);
          try {
            await dbQueries.upsertDailyLog({
              id: logId,
              studentId: winnerClient.studentId,
              date: winnerClient.date,
              data: winnerClient,
              isBerhalangan: Boolean(winnerClient.isBerhalangan),
              isSubmitted: Boolean(winnerClient.isSubmitted),
              parentVerified: Boolean(winnerClient.parentVerified),
              teacherVerified: Boolean(winnerClient.teacherVerified),
              updatedAt: winnerClient.updatedAt,
            });
          } catch {}
        } else {
          const normalizedLog = { ...log, id: logId, updatedAt: incomingIso };
          toWriteMapped.push({
            id: logId,
            studentId: log.studentId,
            date: log.date,
            data: normalizedLog,
            isBerhalangan: Boolean(log.isBerhalangan),
            isSubmitted: Boolean(log.isSubmitted),
            parentVerified: Boolean(log.parentVerified),
            teacherVerified: Boolean(log.teacherVerified),
            updatedAt: incomingIso,
          });
          toWriteSupabase.push({
            id: logId,
            student_id: log.studentId,
            date: log.date,
            data: normalizedLog,
            is_berhalangan: Boolean(log.isBerhalangan),
            is_submitted: Boolean(log.isSubmitted),
            parent_verified: Boolean(log.parentVerified),
            teacher_verified: Boolean(log.teacherVerified),
            updated_at: incomingIso,
          });
          resolvedRecords.push(normalizedLog);
        }
      }

      let supabaseSynced = true;
      let warning: string | undefined;
      const CHUNK = 100;
      for (let i = 0; i < toWriteSupabase.length; i += CHUNK) {
        const chunk = toWriteSupabase.slice(i, i + CHUNK);
        const sbRes = await safeSupabaseSync(
          serverSupabase.from('daily_logs').upsert(chunk, { onConflict: 'id' }),
          'daily_logs.bulkUpsert'
        );
        if (!sbRes.ok) {
          supabaseSynced = false;
          warning = sbRes.error;
        }
      }

      if (toWriteMapped.length > 0) {
        try {
          await dbQueries.bulkUpsertDailyLogs(toWriteMapped);
        } catch (pgErr: any) {
          console.warn('PG daily_logs.bulkUpsert note:', pgErr?.message);
        }
      }

      if (!supabaseSynced) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: warning });
      }
      res.json({
        success: true,
        count: toWriteSupabase.length,
        conflictCount: conflicts.length,
        conflicts,
        resolvedRecords,
        supabaseSynced: true,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Homeroom teachers (Supabase authoritative + Last-Write-Wins via created_at)
  const mapTeacherToSupabase = (t: any, explicitIso?: string) => ({
    id: t.id,
    kelas: t.kelas,
    jenjang: t.jenjang,
    name: t.name,
    nik: t.nik,
    phone: t.phone,
    username: t.username,
    created_at: explicitIso || resolveEffectiveWriteIso(t.updatedAt).iso,
  });

  app.post('/api/teachers', async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow('homeroom_teachers', 'id', incoming.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbTeacherToClient(existing);
        try { await dbQueries.upsertHomeroomTeacher(winnerClient); } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          teacher: winnerClient,
          resolvedRecord: winnerClient,
        });
      }

      const sbRow = mapTeacherToSupabase(incoming, incomingIso);
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('homeroom_teachers').upsert(sbRow, { onConflict: 'id' }),
        'teachers.upsert'
      );
      const resolved = mapSbTeacherToClient(sbRow);
      try {
        await dbQueries.upsertHomeroomTeacher({ ...resolved, createdAt: incomingIso });
      } catch (pgErr: any) {
        console.warn('PG teachers.upsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        teacher: resolved,
        resolvedRecord: resolved,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/teachers/bulk', async (req, res) => {
    try {
      const teacherList = Array.isArray(req.body?.teachers) ? req.body.teachers : [];
      const ids = teacherList.map((t: any) => t?.id).filter(Boolean);
      const existingMap = await fetchExistingSupabaseRowsByIds('homeroom_teachers', 'id', ids);

      const toWrite: any[] = [];
      const conflicts: any[] = [];
      const resolvedRecords: any[] = [];

      for (const t of teacherList) {
        if (!t?.id) continue;
        const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(t.updatedAt);
        const hasClientTs = parseTimestampMs(t.updatedAt) > 0;
        const existing = existingMap.get(t.id);
        const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

        if (existing && hasClientTs && existingMs > incomingMs) {
          const winnerClient = mapSbTeacherToClient(existing);
          conflicts.push({ id: t.id, winner: 'supabase', serverUpdatedAt: winnerClient.updatedAt, resolvedRecord: winnerClient });
          resolvedRecords.push(winnerClient);
          try { await dbQueries.upsertHomeroomTeacher(winnerClient); } catch {}
        } else {
          const sbRow = mapTeacherToSupabase(t, incomingIso);
          toWrite.push(sbRow);
          resolvedRecords.push(mapSbTeacherToClient(sbRow));
        }
      }

      let sbRes: { ok: boolean; error?: string } = { ok: true };
      if (toWrite.length > 0) {
        sbRes = await safeSupabaseSync(
          serverSupabase.from('homeroom_teachers').upsert(toWrite, { onConflict: 'id' }),
          'teachers.bulkUpsert'
        );
      }
      try {
        await dbQueries.bulkUpsertHomeroomTeachers(toWrite.map((r) => ({ ...mapSbTeacherToClient(r), createdAt: r.created_at })));
      } catch (pgErr: any) {
        console.warn('PG teachers.bulkUpsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        count: toWrite.length,
        conflictCount: conflicts.length,
        conflicts,
        resolvedRecords,
        supabaseSynced: true,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/teachers/:id', async (req, res) => {
    try {
      const teacherId = req.params.id;
      const usernameParam = typeof req.query.username === 'string' ? req.query.username.toLowerCase().trim() : '';

      const sbDelTeacher = await safeSupabaseSync(
        serverSupabase.from('homeroom_teachers').delete().eq('id', teacherId),
        'teachers.delete'
      );
      await Promise.all([
        safeSupabaseSync(serverSupabase.from('users').delete().eq('uid', `usr-${teacherId}`), 'users.deleteTeacherUsr'),
        safeSupabaseSync(serverSupabase.from('users').delete().eq('uid', teacherId), 'users.deleteTeacherRaw'),
        ...(usernameParam
          ? [safeSupabaseSync(serverSupabase.from('users').delete().eq('username', usernameParam).eq('role', 'guru'), 'users.deleteTeacherUsername')]
          : []),
      ]);

      try {
        await dbQueries.deleteHomeroomTeacherById(teacherId);
        await dbQueries.deleteUserByUid(`usr-${teacherId}`).catch(() => {});
        await dbQueries.deleteUserByUid(teacherId).catch(() => {});
      } catch (pgErr: any) {
        console.warn('PG teachers.delete note:', pgErr?.message);
      }

      if (!sbDelTeacher.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbDelTeacher.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // School settings (Supabase authoritative + Last-Write-Wins + tombstone union)
  app.post('/api/settings', async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow('school_settings', 'id', 'main');
      const existingMs = existing
        ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt))
        : 0;

      const unionDeletedIds = Array.from(
        new Set([
          ...(Array.isArray(existing?.data?.deletedStudentIds) ? existing.data.deletedStudentIds : []),
          ...(Array.isArray(incoming.deletedStudentIds) ? incoming.deletedStudentIds : []),
        ])
      );

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerSettings = {
          ...(existing.data || {}),
          deletedStudentIds: unionDeletedIds,
          updatedAt: maxTimestampIso(existing.updated_at, existing.data?.updatedAt),
        };
        if (unionDeletedIds.length > (existing.data?.deletedStudentIds?.length || 0)) {
          await safeSupabaseSync(
            serverSupabase.from('school_settings').upsert({
              id: 'main',
              data: winnerSettings,
              updated_at: winnerSettings.updatedAt,
            }, { onConflict: 'id' }),
            'settings.tombstoneUnion'
          );
        }
        try { await dbQueries.saveSchoolSettingsRecord(winnerSettings); } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerSettings.updatedAt,
          clientUpdatedAt: incomingIso,
          saved: winnerSettings,
          resolvedRecord: winnerSettings,
        });
      }

      const nextSettings = {
        ...incoming,
        deletedStudentIds: unionDeletedIds,
        updatedAt: incomingIso,
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('school_settings').upsert({
          id: 'main',
          data: nextSettings,
          updated_at: incomingIso,
        }, { onConflict: 'id' }),
        'settings.upsert'
      );
      try {
        await dbQueries.saveSchoolSettingsRecord(nextSettings);
      } catch (pgErr: any) {
        console.warn('PG settings.upsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        saved: nextSettings,
        resolvedRecord: nextSettings,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Exam records (Supabase authoritative + Last-Write-Wins)
  app.post('/api/exam-records', async (req, res) => {
    try {
      const rec = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(rec.updatedAt);
      const hasClientTs = parseTimestampMs(rec.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow('exam_records', 'id', rec.studentId);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.evaluated_at) : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbExamToClient(existing);
        try { await dbQueries.saveExamRecord(winnerClient); } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          saved: winnerClient,
          resolvedRecord: winnerClient,
        });
      }

      const sbRow = {
        id: rec.studentId,
        evaluator_name: rec.evaluatorName,
        evaluated_at: String(rec.evaluatedAt),
        indicators: rec.indicators || {},
        general_feedback: rec.generalFeedback || '',
        updated_at: incomingIso,
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('exam_records').upsert(sbRow, { onConflict: 'id' }),
        'exam_records.upsert'
      );
      const resolved = mapSbExamToClient(sbRow);
      try {
        await dbQueries.saveExamRecord({
          id: rec.studentId,
          evaluatorName: rec.evaluatorName,
          evaluatedAt: rec.evaluatedAt,
          indicators: rec.indicators,
          generalFeedback: rec.generalFeedback || '',
          updatedAt: incomingIso,
        });
      } catch (pgErr: any) {
        console.warn('PG exam_records.upsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        saved: resolved,
        resolvedRecord: resolved,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Budaya Awards (Supabase authoritative + Last-Write-Wins via created_at)
  app.post('/api/budaya/awards', async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow('budaya_awards', 'id', incoming.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbAwardToClient(existing);
        try { await dbQueries.upsertBudayaAward(winnerClient); } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          award: winnerClient,
          resolvedRecord: winnerClient,
        });
      }

      const sbRow = {
        id: incoming.id,
        student_id: incoming.studentId,
        date: incoming.date,
        semester: incoming.semester || null,
        jenis_lomba: incoming.jenisLomba || 'Lomba',
        juara: incoming.juara || 'Juara 1',
        tingkat: incoming.tingkat || 'Sekolah',
        kategori_penyelenggara: incoming.kategoriPenyelenggara || null,
        deskripsi_raport: incoming.deskripsiRaport || '',
        certificate_data_url: incoming.certificateDataUrl || null,
        certificate_file_name: incoming.certificateFileName || null,
        created_by: incoming.createdBy || 'Admin',
        created_at: incomingIso,
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('budaya_awards').upsert(sbRow, { onConflict: 'id' }),
        'budaya_awards.upsert'
      );
      const resolved = mapSbAwardToClient(sbRow);
      try {
        await dbQueries.upsertBudayaAward({ ...resolved, createdAt: incomingIso });
      } catch (pgErr: any) {
        console.warn('PG budaya_awards.upsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        award: resolved,
        resolvedRecord: resolved,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/budaya/awards/:id', async (req, res) => {
    try {
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('budaya_awards').delete().eq('id', req.params.id),
        'budaya_awards.delete'
      );
      try {
        await dbQueries.deleteBudayaAwardById(req.params.id);
      } catch (pgErr: any) {
        console.warn('PG budaya_awards.delete note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Budaya Violations (Supabase authoritative + Last-Write-Wins via created_at)
  app.post('/api/budaya/violations', async (req, res) => {
    try {
      const v = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(v.updatedAt);
      const hasClientTs = parseTimestampMs(v.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow('budaya_violations', 'id', v.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbViolationToClient(existing);
        try { await dbQueries.upsertBudayaViolation(winnerClient); } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          violation: winnerClient,
          resolvedRecord: winnerClient,
        });
      }

      const cleanPayload = {
        id: v.id,
        student_id: v.studentId,
        date: v.date,
        semester: v.semester || null,
        riwayat_tanggal: Array.isArray(v.riwayatTanggal) ? v.riwayatTanggal : [],
        kode: v.kode || 'B1',
        deskripsi: v.deskripsi || 'Catatan Pelanggaran',
        tingkatan: v.tingkatan || 'Ringan',
        kategori_label: v.kategoriLabel || 'Kedisiplinan',
        jumlah_kali: Number(v.jumlahKali || 1),
        catatan_tindak_lanjut: v.catatanTindakLanjut || null,
        created_by: v.createdBy || 'System',
        created_at: incomingIso,
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('budaya_violations').upsert(cleanPayload, { onConflict: 'id' }),
        'budaya_violations.upsert'
      );
      const resolved = mapSbViolationToClient(cleanPayload);
      try {
        await dbQueries.upsertBudayaViolation({ ...resolved, createdAt: incomingIso });
      } catch (pgErr: any) {
        console.warn('PG budaya_violations.upsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        violation: resolved,
        resolvedRecord: resolved,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/budaya/violations/:id', async (req, res) => {
    try {
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('budaya_violations').delete().eq('id', req.params.id),
        'budaya_violations.delete'
      );
      try {
        await dbQueries.deleteBudayaViolationById(req.params.id);
      } catch (pgErr: any) {
        console.warn('PG budaya_violations.delete note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Calendar events (Supabase authoritative + Last-Write-Wins via created_at)
  app.post('/api/calendar', async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow('calendar_events', 'id', incoming.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbCalendarToClient(existing);
        try { await dbQueries.upsertCalendarEvent(winnerClient); } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          event: winnerClient,
          resolvedRecord: winnerClient,
        });
      }

      const sbRow = {
        id: incoming.id,
        title: incoming.title || 'Kegiatan Sekolah',
        date: incoming.date,
        start_time: incoming.startTime || '07:00',
        end_time: incoming.endTime || null,
        category: incoming.category || 'Agenda Sekolah',
        location: incoming.location || 'SMP Islam Al Azhar 21 Sukoharjo',
        description: incoming.description || '',
        created_at: incomingIso,
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('calendar_events').upsert(sbRow, { onConflict: 'id' }),
        'calendar_events.upsert'
      );
      const resolved = mapSbCalendarToClient(sbRow);
      try {
        await dbQueries.upsertCalendarEvent({ ...resolved, createdAt: incomingIso });
      } catch (pgErr: any) {
        console.warn('PG calendar_events.upsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        event: resolved,
        resolvedRecord: resolved,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/calendar/:id', async (req, res) => {
    try {
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('calendar_events').delete().eq('id', req.params.id),
        'calendar_events.delete'
      );
      try {
        await dbQueries.deleteCalendarEventById(req.params.id);
      } catch (pgErr: any) {
        console.warn('PG calendar_events.delete note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Attendance (Supabase authoritative + per-session Last-Write-Wins)
  app.post('/api/attendance', async (req, res) => {
    try {
      const body = req.body || {};
      const studentId = body.studentId || '';
      const date = body.date || new Date().toISOString().slice(0, 10);
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(body.updatedAt);
      const hasClientTs = parseTimestampMs(body.updatedAt) > 0;

      const sessionRows: Array<{
        id: string;
        studentId: string;
        date: string;
        session: string;
        status: string;
        method: string;
        time: string;
        verifiedBy: string;
        createdAt: string;
      }> = [];

      const sessionPairs: Array<[string, any]> = [
        ['KEDATANGAN', body.kedatangan],
        ['SHOLAT_DZUHUR', body.sholatDzuhur],
        ['SHOLAT_ASHAR', body.sholatAshar],
        ['KEPULANGAN', body.kepulangan],
      ];

      for (const [sessionName, detail] of sessionPairs) {
        if (detail) {
          sessionRows.push({
            id: `${studentId}_${date}__${sessionName}`,
            studentId,
            date,
            session: sessionName,
            status: detail.status || 'Hadir',
            method: detail.method || 'MANUAL',
            time: detail.time || '07:00',
            verifiedBy: JSON.stringify({
              deviceCode: detail.deviceCode || 'System',
              updatedAt: incomingIso,
              ...(detail.lokasi ? { lokasi: detail.lokasi } : {}),
              ...(body.catatan ? { catatan: body.catatan } : {}),
              ...(detail.waNotifSent !== undefined ? { waNotifSent: detail.waNotifSent } : {}),
              ...(detail.waNotifSentAt ? { waNotifSentAt: detail.waNotifSentAt } : {}),
              ...(detail.waParentPhone ? { waParentPhone: detail.waParentPhone } : {}),
            }),
            createdAt: incomingIso,
          });
        }
      }

      if (sessionRows.length === 0) {
        const cleanSession = body.session || 'KEDATANGAN';
        sessionRows.push({
          id: `${studentId}_${date}__${cleanSession}`,
          studentId,
          date,
          session: cleanSession,
          status: body.status || 'Hadir',
          method: body.method || 'MANUAL',
          time: body.time || '07:00',
          verifiedBy: JSON.stringify({
            deviceCode: body.verifiedBy || 'System',
            updatedAt: incomingIso,
            ...(body.catatan ? { catatan: body.catatan } : {}),
          }),
          createdAt: incomingIso,
        });
      }

      const basePrefix = `${studentId}_${date}__`;
      const { data: existingSessionsData } = await serverSupabase
        .from('student_attendances')
        .select('*')
        .like('id', `${basePrefix}%`);
      const existingSessionMap = new Map<string, any>();
      if (Array.isArray(existingSessionsData)) {
        for (const r of existingSessionsData) {
          if (r?.id) existingSessionMap.set(r.id, r);
        }
      }

      const toWriteRows: typeof sessionRows = [];
      let hadConflictSupabaseWinner = false;
      const finalCombinedMap = new Map<string, any>(existingSessionMap);

      for (const row of sessionRows) {
        const existingRow = existingSessionMap.get(row.id);
        const existingMeta = existingRow ? parseAttendanceVerifiedMeta(existingRow.verified_by) : null;
        const existingMs = existingRow
          ? Math.max(parseTimestampMs(existingMeta?.updatedAt), parseTimestampMs(existingRow.created_at))
          : 0;

        if (existingRow && hasClientTs && existingMs > incomingMs) {
          hadConflictSupabaseWinner = true;
        } else {
          toWriteRows.push(row);
          finalCombinedMap.set(row.id, {
            id: row.id,
            student_id: row.studentId,
            date: row.date,
            session: row.session,
            status: row.status,
            method: row.method,
            time: row.time,
            verified_by: row.verifiedBy,
            created_at: row.createdAt,
          });
        }
      }

      if (toWriteRows.length > 0) {
        const sbPayload = toWriteRows.map((row) => ({
          id: row.id,
          student_id: row.studentId,
          date: row.date,
          session: row.session,
          status: row.status,
          method: row.method,
          time: row.time,
          verified_by: row.verifiedBy,
          created_at: row.createdAt,
        }));

        const sbRes = await safeSupabaseSync(
          serverSupabase.from('student_attendances').upsert(sbPayload, { onConflict: 'id' }),
          'student_attendances.upsert'
        );

        for (const row of toWriteRows) {
          try {
            await dbQueries.upsertAttendance(row);
          } catch (pgErr: any) {
            console.warn('PG student_attendances.upsert note:', pgErr?.message);
          }
        }

        if (!sbRes.ok) {
          return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
        }
      }

      const grouped = groupAttendanceRows(Array.from(finalCombinedMap.values()));
      const resolvedRecord = grouped[0] || body;

      res.json({
        success: true,
        count: toWriteRows.length,
        supabaseSynced: true,
        conflictResolved: hadConflictSupabaseWinner,
        winner: hadConflictSupabaseWinner ? 'supabase' : 'client',
        serverUpdatedAt: resolvedRecord?.updatedAt || incomingIso,
        resolvedRecord,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/attendance/:id', async (req, res) => {
    try {
      const id = req.params.id;
      const [sbExact, sbPrefixed] = await Promise.all([
        safeSupabaseSync(serverSupabase.from('student_attendances').delete().eq('id', id), 'student_attendances.deleteExact'),
        safeSupabaseSync(serverSupabase.from('student_attendances').delete().like('id', `${id}__%`), 'student_attendances.deleteSessions'),
      ]);

      try {
        await dbQueries.deleteAttendanceById(id);
        for (const sess of ['KEDATANGAN', 'SHOLAT_DZUHUR', 'SHOLAT_ASHAR', 'KEPULANGAN', 'HARIAN']) {
          await dbQueries.deleteAttendanceById(`${id}__${sess}`);
        }
      } catch (pgErr: any) {
        console.warn('PG student_attendances.delete note:', pgErr?.message);
      }

      if (!sbExact.ok && !sbPrefixed.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbExact.error || sbPrefixed.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Report overrides (Supabase authoritative + Last-Write-Wins)
  app.post('/api/report-overrides', async (req, res) => {
    try {
      const { studentId, data, updatedAt } = req.body || {};
      const rawTs = updatedAt || data?.updatedAt;
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(rawTs);
      const hasClientTs = parseTimestampMs(rawTs) > 0;
      const existing = await fetchExistingSupabaseRow('report_overrides', 'id', studentId);
      const existingMs = existing
        ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt))
        : 0;

      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerData = {
          ...(existing.data || {}),
          updatedAt: maxTimestampIso(existing.updated_at, existing.data?.updatedAt),
        };
        try { await dbQueries.saveReportOverrideRecord(studentId, winnerData); } catch {}
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: 'supabase',
          serverUpdatedAt: winnerData.updatedAt,
          clientUpdatedAt: incomingIso,
          saved: winnerData,
          resolvedRecord: winnerData,
        });
      }

      const nextData = { ...(data || {}), updatedAt: incomingIso };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from('report_overrides').upsert({
          id: studentId,
          data: nextData,
          updated_at: incomingIso,
        }, { onConflict: 'id' }),
        'report_overrides.upsert'
      );
      try {
        await dbQueries.saveReportOverrideRecord(studentId, nextData);
      } catch (pgErr: any) {
        console.warn('PG report_overrides.upsert note:', pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: 'client',
        serverUpdatedAt: incomingIso,
        saved: nextData,
        resolvedRecord: nextData,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Operational data reset (Supabase authoritative)
  app.post('/api/operational/reset', async (req, res) => {
    try {
      const {
        clearDailyLogs,
        clearExams,
        clearAttendance,
        clearViolations,
        clearAwards,
        resetEpoch,
        resetBy,
      } = req.body || {};

      const tasks: Promise<{ ok: boolean; error?: string }>[] = [];
      if (clearDailyLogs) {
        tasks.push(safeSupabaseSync(serverSupabase.from('daily_logs').delete().not('id', 'is', null), 'reset.daily_logs'));
      }
      if (clearExams) {
        tasks.push(safeSupabaseSync(serverSupabase.from('exam_records').delete().not('id', 'is', null), 'reset.exam_records'));
      }
      if (clearAttendance) {
        tasks.push(safeSupabaseSync(serverSupabase.from('student_attendances').delete().not('id', 'is', null), 'reset.student_attendances'));
      }
      if (clearViolations) {
        tasks.push(safeSupabaseSync(serverSupabase.from('budaya_violations').delete().not('id', 'is', null), 'reset.budaya_violations'));
      }
      if (clearAwards) {
        tasks.push(safeSupabaseSync(serverSupabase.from('budaya_awards').delete().not('id', 'is', null), 'reset.budaya_awards'));
      }

      const results = await Promise.all(tasks);
      const failed = results.find((r) => !r.ok);

      if (resetEpoch) {
        try {
          const { data: existingSettings } = await serverSupabase
            .from('school_settings')
            .select('*')
            .eq('id', 'main')
            .limit(1);
          const existingData =
            Array.isArray(existingSettings) && existingSettings[0]?.data
              ? existingSettings[0].data
              : {};
          const nowIso = new Date().toISOString();
          const nextSettingsData = {
            ...existingData,
            lastOperationalResetEpoch: resetEpoch,
            lastOperationalResetAt: nowIso,
            lastOperationalResetBy: resetBy || 'Administrator',
            updatedAt: nowIso,
          };
          await safeSupabaseSync(
            serverSupabase.from('school_settings').upsert({
              id: 'main',
              data: nextSettingsData,
              updated_at: nowIso,
            }, { onConflict: 'id' }),
            'reset.school_settings'
          );
          await dbQueries.saveSchoolSettingsRecord(nextSettingsData).catch(() => {});
        } catch (settingsErr) {
          console.warn('Reset settings epoch note:', settingsErr);
        }
      }

      await dbQueries.resetOperationalTables({
        clearDailyLogs: Boolean(clearDailyLogs),
        clearExams: Boolean(clearExams),
        clearAttendance: Boolean(clearAttendance),
        clearViolations: Boolean(clearViolations),
        clearAwards: Boolean(clearAwards),
      });

      if (failed) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: failed.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Master & operational full reset (wipes students, homerooms, non-admin users, calendar, overrides, & operational tables on Supabase)
  app.post('/api/master/reset', async (req, res) => {
    try {
      const resetEpoch = Number(req.body?.resetEpoch) || Date.now();
      const resetBy = typeof req.body?.resetBy === 'string' && req.body.resetBy.trim()
        ? req.body.resetBy.trim()
        : 'Administrator';

      const deleteTasks = [
        safeSupabaseSync(serverSupabase.from('daily_logs').delete().not('id', 'is', null), 'fullreset.daily_logs'),
        safeSupabaseSync(serverSupabase.from('exam_records').delete().not('id', 'is', null), 'fullreset.exam_records'),
        safeSupabaseSync(serverSupabase.from('student_attendances').delete().not('id', 'is', null), 'fullreset.student_attendances'),
        safeSupabaseSync(serverSupabase.from('budaya_violations').delete().not('id', 'is', null), 'fullreset.budaya_violations'),
        safeSupabaseSync(serverSupabase.from('budaya_awards').delete().not('id', 'is', null), 'fullreset.budaya_awards'),
        safeSupabaseSync(serverSupabase.from('calendar_events').delete().not('id', 'is', null), 'fullreset.calendar_events'),
        safeSupabaseSync(serverSupabase.from('report_overrides').delete().not('id', 'is', null), 'fullreset.report_overrides'),
        safeSupabaseSync(serverSupabase.from('students').delete().not('id', 'is', null), 'fullreset.students'),
        safeSupabaseSync(serverSupabase.from('homeroom_teachers').delete().not('id', 'is', null), 'fullreset.homeroom_teachers'),
        safeSupabaseSync(
          serverSupabase.from('users').delete().neq('role', 'admin').neq('uid', 'usr-admin-1'),
          'fullreset.users_non_admin'
        ),
      ];

      const results = await Promise.all(deleteTasks);
      const failed = results.find((r) => !r.ok);

      try {
        const { data: existingSettings } = await serverSupabase
          .from('school_settings')
          .select('*')
          .eq('id', 'main')
          .limit(1);
        const existingData =
          Array.isArray(existingSettings) && existingSettings[0]?.data
            ? existingSettings[0].data
            : {};
        const nowIso = new Date().toISOString();
        const nextSettingsData = {
          ...existingData,
          deletedStudentIds: [],
          lastOperationalResetEpoch: resetEpoch,
          lastOperationalResetAt: nowIso,
          lastOperationalResetBy: resetBy,
          lastFullResetEpoch: resetEpoch,
          updatedAt: nowIso,
        };
        await safeSupabaseSync(
          serverSupabase.from('school_settings').upsert({
            id: 'main',
            data: nextSettingsData,
            updated_at: nowIso,
          }, { onConflict: 'id' }),
          'fullreset.school_settings'
        );
        await dbQueries.saveSchoolSettingsRecord(nextSettingsData).catch(() => {});
      } catch (settingsErr) {
        console.warn('Full reset settings note:', settingsErr);
      }

      await dbQueries.resetAllMasterAndOperationalTables().catch(() => {});

      if (failed) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: failed.error });
      }
      res.json({ success: true, supabaseSynced: true, resetEpoch });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Users upsert (Supabase authoritative + Last-Write-Wins)
  app.post('/api/users/sync', async (req, res) => {
    try {
      const userList = Array.isArray(req.body?.users) ? req.body.users : [];
      const uids = userList
        .map((u: any) => (u?.id || u?.uid || u?.username ? String(u.uid || u.id || `usr-${u.username}`) : ''))
        .filter(Boolean);
      const existingUsersMap = await fetchExistingSupabaseRowsByIds('users', 'uid', uids);

      const supabaseUsers: any[] = [];
      const seenUsernames = new Set<string>();
      const syncedUsers: any[] = [];
      const conflicts: any[] = [];

      for (const u of userList) {
        if (!u.id && !u.uid && !u.username) continue;
        const safeUid = String(u.uid || u.id || `usr-${u.username}`);
        const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(u.updatedAt);
        const hasClientTs = parseTimestampMs(u.updatedAt) > 0;
        const existing = existingUsersMap.get(safeUid);
        const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;

        if (existing && hasClientTs && existingMs > incomingMs) {
          const winnerClient = mapDbUserToClient(existing);
          conflicts.push({
            id: safeUid,
            winner: 'supabase',
            serverUpdatedAt: winnerClient.updatedAt,
            resolvedRecord: winnerClient,
          });
          syncedUsers.push(winnerClient);
          try {
            await dbQueries.upsertUserRecord(winnerClient);
          } catch {}
          continue;
        }

        let rawUsername = (u.username || `user_${safeUid.slice(-6)}`).toLowerCase().trim();
        if (!rawUsername) rawUsername = `user_${safeUid.slice(-6)}`;
        let safeUsername = rawUsername;
        if (seenUsernames.has(safeUsername)) {
          safeUsername = `${rawUsername}_${safeUid.replace(/[^a-zA-Z0-9]/g, '').slice(-4) || 'dup'}`;
        }
        seenUsernames.add(safeUsername);

        const safeEmail = u.email || `${safeUsername}@smpalazhar21.sch.id`;
        const safeName = u.name || safeUsername;
        const safeRole = u.role || 'murid';

        const sbRow = {
          uid: safeUid,
          email: safeEmail,
          name: safeName,
          username: safeUsername,
          password: u.password || null,
          role: safeRole,
          student_id: u.studentId || null,
          nis: u.nis || null,
          nisn: u.nisn || null,
          kelas: u.kelas || null,
          kelas_diampu: u.kelasDiampu || null,
          term: u.term || null,
          parent_name: u.parentName || null,
          parent_phone: u.parentPhone || null,
          halaqah: u.halaqah || null,
          phone: u.phone || null,
          nik: u.nik || null,
          jabatan: u.jabatan || null,
          updated_at: incomingIso,
        };
        supabaseUsers.push(sbRow);

        try {
          await dbQueries.upsertUserRecord({
            uid: safeUid,
            email: safeEmail,
            name: safeName,
            username: safeUsername,
            password: u.password || null,
            role: safeRole,
            studentId: u.studentId || null,
            nis: u.nis || null,
            nisn: u.nisn || null,
            kelas: u.kelas || null,
            kelasDiampu: u.kelasDiampu || null,
            term: u.term || null,
            parentName: u.parentName || null,
            parentPhone: u.parentPhone || null,
            halaqah: u.halaqah || null,
            phone: u.phone || null,
            nik: u.nik || null,
            jabatan: u.jabatan || null,
            updatedAt: incomingIso,
          });
        } catch (pgErr: any) {
          console.warn('PG users.upsert note:', pgErr?.message);
        }
        syncedUsers.push(mapDbUserToClient(sbRow));
      }

      let supabaseSynced = true;
      let warning: string | undefined;

      if (supabaseUsers.length > 0) {
        const CHUNK = 150;
        for (let i = 0; i < supabaseUsers.length; i += CHUNK) {
          const chunk = supabaseUsers.slice(i, i + CHUNK);
          const batchRes = await safeSupabaseSync(
            serverSupabase.from('users').upsert(chunk, { onConflict: 'uid' }),
            'users.upsert'
          );
          if (!batchRes.ok) {
            for (const row of chunk) {
              const rowRes = await safeSupabaseSync(
                serverSupabase.from('users').upsert(row, { onConflict: 'uid' }),
                `users.upsert(${row.uid})`
              );
              if (!rowRes.ok) {
                const suffix = String(row.uid).replace(/[^a-zA-Z0-9]/g, '').slice(-4) || 'dup';
                const retryRow = {
                  ...row,
                  username: `${row.username}_${suffix}`,
                  email: `${row.username}_${suffix}@smpalazhar21.sch.id`,
                };
                const retryRes = await safeSupabaseSync(
                  serverSupabase.from('users').upsert(retryRow, { onConflict: 'uid' }),
                  `users.retryUpsert(${row.uid})`
                );
                if (!retryRes.ok) {
                  supabaseSynced = false;
                  warning = retryRes.error;
                }
              }
            }
          }
        }
      }

      if (!supabaseSynced) {
        return res.status(500).json({
          success: false,
          count: supabaseUsers.length,
          conflictCount: conflicts.length,
          conflicts,
          users: syncedUsers,
          supabaseSynced: false,
          error: warning,
        });
      }

      res.json({
        success: true,
        count: supabaseUsers.length,
        conflictCount: conflicts.length,
        conflicts,
        users: syncedUsers,
        resolvedRecords: syncedUsers,
        supabaseSynced: true,
      });
    } catch (error: any) {
      console.warn('/api/users/sync note:', error.message);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/users/:uid', async (req, res) => {
    try {
      const uid = req.params.uid;
      const usernameParam = typeof req.query.username === 'string' ? req.query.username.toLowerCase().trim() : '';

      const sbRes = await safeSupabaseSync(
        serverSupabase.from('users').delete().eq('uid', uid),
        'users.delete'
      );
      if (usernameParam) {
        await safeSupabaseSync(
          serverSupabase.from('users').delete().eq('username', usernameParam),
          'users.deleteByUsername'
        );
      }

      try {
        await dbQueries.deleteUserByUid(uid);
      } catch (pgErr: any) {
        console.warn('PG users.delete note:', pgErr?.message);
      }

      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Node.js server guard for /api.php so preview/dev never serves raw PHP source code
  app.all('/api.php', (_req, res) => {
    res.status(200).json({
      success: false,
      phpNotActive: true,
      runtime: isVercelRuntime ? 'vercel-serverless' : 'node-express',
      error:
        'Server preview berjalan di Node.js (PHP MySQL Hostinger aktif otomatis setelah folder dist dan api.php diunggah ke hosting Hostinger).',
    });
  });

  // Explicit JSON 404 for unknown /api/* routes so they never return HTML
  app.all('/api/*', (req, res) => {
    res.status(404).json({
      success: false,
      error: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan di server.`,
    });
  });

  // Vite middleware in dev or static files in production (skipped on Vercel where CDN serves dist/)
  if (!isVercelRuntime) {
    if (!isProd) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      app.use(express.static(path.resolve(__dirname, 'dist')));
      app.get('*', (req, res) => {
        res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
      });
    }
  }

  return app;
}

let cachedAppPromise: Promise<express.Express> | null = null;
export function getServerApp(): Promise<express.Express> {
  if (!cachedAppPromise) {
    cachedAppPromise = createServerApp().catch((err) => {
      cachedAppPromise = null;
      throw err;
    });
  }
  return cachedAppPromise;
}

const isVercelEnv = Boolean(process.env.VERCEL || process.env.NOW_REGION);
if (!isVercelEnv) {
  getServerApp()
    .then((app) => {
      const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server listening on http://0.0.0.0:${PORT} (PostgreSQL Cloud SQL backend)`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

