import * as dbQueries from '../src/db/queries.ts';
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

async function seedPostgres() {
  console.log('--- Memulai Seeding Cloud SQL PostgreSQL (Supabase Equivalent) ---');

  // 1. Settings
  console.log('1. Seeding School Settings...');
  await dbQueries.saveSchoolSettingsRecord(INITIAL_SCHOOL_SETTINGS);

  // 2. Homeroom Teachers
  console.log('2. Seeding Homeroom Teachers...');
  for (const wk of INITIAL_HOMEROOM_TEACHERS) {
    await dbQueries.upsertHomeroomTeacher(wk);
  }

  // 3. Students
  console.log(`3. Seeding ${INITIAL_STUDENTS.length} Students...`);
  for (const st of INITIAL_STUDENTS) {
    await dbQueries.upsertStudent(st);
  }

  // 4. User Accounts
  console.log(`4. Seeding ${INITIAL_ACCOUNTS.length} Users...`);
  for (const u of INITIAL_ACCOUNTS) {
    await dbQueries.upsertUserRecord({
      uid: u.id,
      email: u.username ? `${u.username}@smpalazhar21.sch.id` : `user-${u.id}@smpalazhar21.sch.id`,
      name: u.name,
      username: u.username,
      password: u.password,
      role: u.role,
      studentId: u.studentId,
      nis: u.nis,
      nisn: u.nisn,
      kelas: u.kelas,
      kelasDiampu: u.kelasDiampu,
      term: u.term,
      parentName: u.parentName,
      parentPhone: u.parentPhone,
      halaqah: u.halaqah,
      phone: u.phone,
      nik: u.nik,
      jabatan: u.jabatan,
    });
  }

  // 5. Initial Daily Logs
  const initialLogs = generateInitialDailyLogs();
  console.log(`5. Seeding ${initialLogs.length} Daily Logs in batch...`);
  const mappedLogs = initialLogs.map((log) => ({
    id: log.id,
    studentId: log.studentId,
    date: log.date,
    data: log,
    isBerhalangan: Boolean(log.isBerhalangan),
    isSubmitted: Boolean(log.isSubmitted),
    parentVerified: Boolean(log.parentVerified),
    teacherVerified: Boolean(log.teacherVerified),
  }));
  await dbQueries.bulkUpsertDailyLogs(mappedLogs);

  // 6. Exam Records
  console.log(`6. Seeding ${INITIAL_EXAM_RECORDS.length} Exam Records...`);
  for (const ex of INITIAL_EXAM_RECORDS) {
    await dbQueries.saveExamRecord({
      id: ex.studentId,
      evaluatorName: ex.evaluatorName,
      evaluatedAt: ex.evaluatedAt,
      indicators: ex.indicators,
      generalFeedback: ex.generalFeedback || '',
    });
  }

  // 7. Budaya Awards
  console.log(`7. Seeding ${INITIAL_BUDAYA_AWARDS.length} Budaya Awards...`);
  for (const aw of INITIAL_BUDAYA_AWARDS) {
    await dbQueries.upsertBudayaAward(aw);
  }

  // 8. Budaya Violations
  console.log(`8. Seeding ${INITIAL_BUDAYA_VIOLATIONS.length} Budaya Violations...`);
  for (const vio of INITIAL_BUDAYA_VIOLATIONS) {
    await dbQueries.upsertBudayaViolation(vio);
  }

  // 9. Calendar Events
  console.log(`9. Seeding ${INITIAL_CALENDAR_EVENTS.length} Calendar Events...`);
  for (const ev of INITIAL_CALENDAR_EVENTS) {
    await dbQueries.upsertCalendarEvent(ev);
  }

  console.log('✓ Seeding Cloud SQL PostgreSQL selesai dengan sukses!');
  process.exit(0);
}

seedPostgres().catch((err) => {
  console.error('Seeding PostgreSQL failed:', err);
  process.exit(1);
});
