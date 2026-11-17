import { boolean, integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Users table (links with Firebase Auth UID & application credentials)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  name: text('name').notNull(),
  username: text('username').notNull().unique(),
  password: text('password'),
  role: text('role').notNull(), // 'admin' | 'guru' | 'murid' | 'tim_budaya'
  studentId: text('student_id'),
  nis: text('nis'),
  nisn: text('nisn'),
  kelas: text('kelas'),
  kelasDiampu: text('kelas_diampu'),
  term: text('term'),
  parentName: text('parent_name'),
  parentPhone: text('parent_phone'),
  halaqah: text('halaqah'),
  phone: text('phone'),
  nik: text('nik'),
  jabatan: text('jabatan'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Students table
export const students = pgTable('students', {
  id: text('id').primaryKey(), // e.g. 'std-01'
  name: text('name').notNull(),
  nis: text('nis').notNull(),
  nisn: text('nisn').notNull(),
  kelas: text('kelas').notNull(),
  term: text('term').notNull(),
  parentName: text('parent_name').notNull(),
  parentPhone: text('parent_phone').notNull(),
  username: text('username').notNull(),
  halaqah: text('halaqah'),
  musyrifTahfizh: text('musyrif_tahfizh'),
  targetJuz: text('target_juz'),
  capaianJuz: text('capaian_juz'),
  surahTerakhirTahfizh: text('surah_terakhir_tahfizh'),
  predikatTahfizh: text('predikat_tahfizh'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Daily Logs table (stores daily adab & prayer checklist)
export const dailyLogs = pgTable('daily_logs', {
  id: text('id').primaryKey(), // `${studentId}_${date}`
  studentId: text('student_id').notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  data: jsonb('data').notNull(), // full DailyLog payload
  isBerhalangan: boolean('is_berhalangan').default(false),
  isSubmitted: boolean('is_submitted').default(false),
  parentVerified: boolean('parent_verified').default(false),
  teacherVerified: boolean('teacher_verified').default(false),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Homeroom Teachers (Wali Kelas) table
export const homeroomTeachers = pgTable('homeroom_teachers', {
  id: text('id').primaryKey(),
  kelas: text('kelas').notNull(),
  jenjang: text('jenjang').notNull(),
  name: text('name').notNull(),
  nik: text('nik').notNull(),
  phone: text('phone').notNull(),
  username: text('username').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// School Settings table (singleton)
export const schoolSettings = pgTable('school_settings', {
  id: text('id').primaryKey(), // 'main'
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Student Practical Exam Records
export const examRecords = pgTable('exam_records', {
  id: text('id').primaryKey(), // studentId
  evaluatorName: text('evaluator_name').notNull(),
  evaluatedAt: text('evaluated_at').notNull(),
  indicators: jsonb('indicators').notNull(),
  generalFeedback: text('general_feedback').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Budaya Sekolah Awards
export const budayaAwards = pgTable('budaya_awards', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  date: text('date').notNull(),
  semester: text('semester'),
  jenisLomba: text('jenis_lomba').notNull(),
  juara: text('juara').notNull(),
  tingkat: text('tingkat').notNull(),
  kategoriPenyelenggara: text('kategori_penyelenggara'),
  deskripsiRaport: text('deskripsi_raport').notNull(),
  certificateDataUrl: text('certificate_data_url'),
  certificateFileName: text('certificate_file_name'),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Budaya Sekolah Violations
export const budayaViolations = pgTable('budaya_violations', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  date: text('date').notNull(),
  semester: text('semester'),
  riwayatTanggal: jsonb('riwayat_tanggal'),
  kode: text('kode').notNull(),
  deskripsi: text('deskripsi').notNull(),
  tingkatan: text('tingkatan').notNull(),
  kategoriLabel: text('kategori_label').notNull(),
  jumlahKali: integer('jumlah_kali').default(1).notNull(),
  catatanTindakLanjut: text('catatan_tindak_lanjut'),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Calendar Events
export const calendarEvents = pgTable('calendar_events', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  date: text('date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time'),
  category: text('category').notNull(),
  location: text('location').notNull(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Student Attendance Records
export const studentAttendances = pgTable('student_attendances', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  date: text('date').notNull(),
  session: text('session').notNull(),
  status: text('status').notNull(),
  method: text('method').notNull(),
  time: text('time').notNull(),
  verifiedBy: text('verified_by').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Report Card Manual Overrides
export const reportOverrides = pgTable('report_overrides', {
  id: text('id').primaryKey(), // studentId
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
