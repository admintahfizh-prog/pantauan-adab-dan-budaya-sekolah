import { createClient } from '@supabase/supabase-js';
import {
  INITIAL_ACCOUNTS,
  INITIAL_CALENDAR_EVENTS,
  INITIAL_EXAM_RECORDS,
  INITIAL_HOMEROOM_TEACHERS,
  INITIAL_SCHOOL_SETTINGS,
  INITIAL_STUDENTS,
  generateInitialDailyLogs,
} from '../src/data/initialData.ts';
import {
  INITIAL_BUDAYA_AWARDS,
  INITIAL_BUDAYA_VIOLATIONS,
} from '../src/data/budayaSekolahData.ts';

const SUPABASE_URL = 'https://zuevvzjpalncxsabsrvs.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_URL.startsWith('sb_sec')
  ? process.env.VITE_SUPABASE_URL
  : 'sb_secret_EUO-4Zj5N4h7VsATk8fy9g__Qer5bwT';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function seedSupabase() {
  console.log('=== MEMULAI SYNC DATA AWAL KE SUPABASE ===');

  // 1. School Settings
  console.log('1. Mengunggah Pengaturan Sekolah...');
  await supabase.from('school_settings').upsert({
    id: 'main',
    data: INITIAL_SCHOOL_SETTINGS,
  });

  // 2. Homeroom Teachers
  console.log(`2. Mengunggah ${INITIAL_HOMEROOM_TEACHERS.length} Wali Kelas...`);
  const teachersPayload = INITIAL_HOMEROOM_TEACHERS.map(t => ({
    id: t.id,
    kelas: t.kelas,
    jenjang: t.jenjang,
    name: t.name,
    nik: t.nik,
    phone: t.phone,
    username: t.username,
  }));
  await supabase.from('homeroom_teachers').upsert(teachersPayload);

  // 3. Students
  console.log(`3. Mengunggah ${INITIAL_STUDENTS.length} Data Santri...`);
  const studentsPayload = INITIAL_STUDENTS.map(s => ({
    id: s.id,
    name: s.name,
    nis: s.nis,
    nisn: s.nisn,
    kelas: s.kelas,
    term: s.term,
    parent_name: s.parentName,
    parent_phone: s.parentPhone,
    username: s.username,
    halaqah: s.halaqah || null,
    musyrif_tahfizh: s.musyrifTahfizh || null,
    target_juz: s.targetJuz || null,
    capaian_juz: s.capaianJuz || null,
    surah_terakhir_tahfizh: s.surahTerakhirTahfizh || null,
    predikat_tahfizh: s.predikatTahfizh || null,
  }));
  await supabase.from('students').upsert(studentsPayload);

  // 4. Users Accounts
  console.log(`4. Mengunggah ${INITIAL_ACCOUNTS.length} Akun Pengguna...`);
  const usersPayload = INITIAL_ACCOUNTS.map(u => ({
    uid: u.id,
    email: u.username ? `${u.username}@smpalazhar21.sch.id` : `user-${u.id}@smpalazhar21.sch.id`,
    name: u.name,
    username: u.username,
    password: u.password || null,
    role: u.role,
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
  }));
  await supabase.from('users').upsert(usersPayload, { onConflict: 'uid' });

  // 5. Calendar Events
  console.log(`5. Mengunggah ${INITIAL_CALENDAR_EVENTS.length} Agenda Kalender...`);
  const eventsPayload = INITIAL_CALENDAR_EVENTS.map(e => ({
    id: e.id,
    title: e.title,
    date: e.date,
    start_time: e.startTime,
    end_time: e.endTime || null,
    category: e.category,
    location: e.location,
    description: e.description,
  }));
  await supabase.from('calendar_events').upsert(eventsPayload);

  // 6. Budaya Awards
  console.log(`6. Mengunggah ${INITIAL_BUDAYA_AWARDS.length} Penghargaan Budaya...`);
  const awardsPayload = INITIAL_BUDAYA_AWARDS.map(a => ({
    id: a.id,
    student_id: a.studentId,
    date: a.date,
    semester: a.semester || null,
    jenis_lomba: a.jenisLomba,
    juara: a.juara,
    tingkat: a.tingkat,
    kategori_penyelenggara: a.kategoriPenyelenggara || null,
    deskripsi_raport: a.deskripsiRaport,
    certificate_data_url: a.certificateDataUrl || null,
    certificate_file_name: a.certificateFileName || null,
    created_by: a.createdBy,
  }));
  if (awardsPayload.length > 0) {
    await supabase.from('budaya_awards').upsert(awardsPayload);
  }

  // 7. Budaya Violations
  console.log(`7. Mengunggah ${INITIAL_BUDAYA_VIOLATIONS.length} Catatan Budaya...`);
  const violationsPayload = INITIAL_BUDAYA_VIOLATIONS.map(v => ({
    id: v.id,
    student_id: v.studentId,
    date: v.date,
    semester: v.semester || null,
    riwayat_tanggal: v.riwayatTanggal || [],
    kode: v.kode,
    deskripsi: v.deskripsi,
    tingkatan: v.tingkatan,
    kategori_label: v.kategoriLabel,
    jumlah_kali: v.jumlahKali,
    catatan_tindak_lanjut: v.catatanTindakLanjut || null,
    created_by: v.createdBy,
  }));
  if (violationsPayload.length > 0) {
    await supabase.from('budaya_violations').upsert(violationsPayload);
  }

  // 8. Exam Records
  console.log(`8. Mengunggah ${INITIAL_EXAM_RECORDS.length} Rekor Ujian...`);
  const examPayload = INITIAL_EXAM_RECORDS.map(er => ({
    id: er.id,
    evaluator_name: er.evaluatorName,
    evaluated_at: er.evaluatedAt,
    indicators: er.indicators,
    general_feedback: er.generalFeedback,
  }));
  if (examPayload.length > 0) {
    await supabase.from('exam_records').upsert(examPayload);
  }

  // 9. Initial Daily Logs
  const initialLogs = generateInitialDailyLogs();
  console.log(`9. Mengunggah ${initialLogs.length} Log Harian Adab (dalam batch)...`);
  const batchSize = 100;
  for (let i = 0; i < initialLogs.length; i += batchSize) {
    const chunk = initialLogs.slice(i, i + batchSize).map(log => ({
      id: `${log.studentId}_${log.date}`,
      student_id: log.studentId,
      date: log.date,
      data: log,
      is_berhalangan: log.isBerhalangan || false,
      is_submitted: log.isSubmitted || false,
      parent_verified: log.parentVerified || false,
      teacher_verified: log.teacherVerified || false,
    }));
    await supabase.from('daily_logs').upsert(chunk);
  }

  console.log('=== SEMUA DATA AWAL BERHASIL DISINKRONISASI KE SUPABASE! ===');
}

seedSupabase().catch(err => {
  console.error('Error saat seeding Supabase:', err);
  process.exit(1);
});
