import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

// Import initial data
import {
  INITIAL_STUDENTS,
  INITIAL_SCHOOL_SETTINGS,
  generateInitialDailyLogs,
  INITIAL_EXAM_RECORDS,
  INITIAL_HOMEROOM_TEACHERS,
  INITIAL_CALENDAR_EVENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ACCOUNTS,
} from '../src/data/initialData';
import {
  INITIAL_BUDAYA_AWARDS,
  INITIAL_BUDAYA_VIOLATIONS,
  INITIAL_VIOLATION_CODES,
} from '../src/data/budayaSekolahData';

function cleanForFirestore(obj: any): any {
  const cloned = JSON.parse(JSON.stringify(obj));
  if (cloned && typeof cloned === 'object') {
    if (cloned.tugasAdab && cloned.tugasAdab.photoDataUrl) {
      delete cloned.tugasAdab.photoDataUrl;
    }
  }
  return cloned;
}

async function seed() {
  console.log('--- Memulai Seeding Database ke Firebase Firestore ---');
  const configPath = path.resolve(__dirname, '../firebase-applet-config.json');
  const rawConfig = fs.readFileSync(configPath, 'utf-8');
  const config = JSON.parse(rawConfig);

  const app = initializeApp(config);
  const db = getFirestore(app, config.firestoreDatabaseId);

  let count = 0;

  // 1. Settings
  console.log('1. Mengunggah School Settings...');
  await setDoc(doc(db, 'settings', 'schoolSettings'), cleanForFirestore(INITIAL_SCHOOL_SETTINGS));
  count++;

  // 2. Admins & Users
  console.log('2. Mengunggah Users & Admins...');
  for (const acc of INITIAL_ACCOUNTS) {
    await setDoc(doc(db, 'users', acc.id), cleanForFirestore(acc));
    count++;
  }
  // Bootstrapped admin record
  await setDoc(doc(db, 'admins', 'admin-muhxavian'), {
    email: 'muhxavian07@smpialazhar21.sch.id',
    role: 'admin',
    createdAt: new Date().toISOString(),
  });
  count++;

  // 3. Students
  console.log(`3. Mengunggah ${INITIAL_STUDENTS.length} Data Siswa...`);
  for (const student of INITIAL_STUDENTS) {
    await setDoc(doc(db, 'students', student.id), cleanForFirestore(student));
    count++;
  }

  // 4. Daily Logs
  const initialLogs = generateInitialDailyLogs();
  console.log(`4. Mengunggah ${initialLogs.length} Data Checklist Ibadah Harian...`);
  for (const log of initialLogs) {
    const cleaned = cleanForFirestore(log);
    await setDoc(doc(db, 'dailyLogs', cleaned.id), cleaned);
    count++;
  }

  // 5. Exam Records
  console.log(`5. Mengunggah ${INITIAL_EXAM_RECORDS.length} Data Ujian Praktik...`);
  for (const ex of INITIAL_EXAM_RECORDS) {
    await setDoc(doc(db, 'examRecords', ex.studentId), cleanForFirestore(ex));
    count++;
  }

  // 6. Budaya Awards
  console.log(`6. Mengunggah ${INITIAL_BUDAYA_AWARDS.length} Data Penghargaan Budaya...`);
  for (const aw of INITIAL_BUDAYA_AWARDS) {
    await setDoc(doc(db, 'budayaAwards', aw.id), cleanForFirestore(aw));
    count++;
  }

  // 7. Budaya Violations
  console.log(`7. Mengunggah ${INITIAL_BUDAYA_VIOLATIONS.length} Data Pelanggaran Budaya...`);
  for (const vi of INITIAL_BUDAYA_VIOLATIONS) {
    await setDoc(doc(db, 'budayaViolations', vi.id), cleanForFirestore(vi));
    count++;
  }

  // 8. Calendar Events
  console.log(`8. Mengunggah ${INITIAL_CALENDAR_EVENTS.length} Agenda Kalender...`);
  for (const evt of INITIAL_CALENDAR_EVENTS) {
    await setDoc(doc(db, 'calendarEvents', evt.id), cleanForFirestore(evt));
    count++;
  }

  // 9. Notifications
  console.log(`9. Mengunggah ${INITIAL_NOTIFICATIONS.length} Notifikasi Awal...`);
  for (const notif of INITIAL_NOTIFICATIONS) {
    await setDoc(doc(db, 'notifications', notif.id), cleanForFirestore(notif));
    count++;
  }

  // 10. Test Connection
  await setDoc(doc(db, 'test', 'connection'), {
    status: 'ONLINE',
    seededAt: new Date().toISOString(),
    totalSeededDocuments: count,
  });

  console.log(`\n✅ SUKSES! Sebanyak ${count} dokumen berhasil dimasukkan ke Firebase Firestore (${config.firestoreDatabaseId}).`);
}

seed().catch((err) => {
  console.error('❌ Gagal seeding Firestore:', err);
  process.exit(1);
});
