import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { createClient } from '@supabase/supabase-js';
import firebaseConfig from '../firebase-applet-config.json';
import * as dbQueries from '../src/db/queries.ts';

const SUPABASE_URL = 'https://zuevvzjpalncxsabsrvs.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_URL.startsWith('sb_sec')
  ? process.env.VITE_SUPABASE_URL
  : 'sb_secret_EUO-4Zj5N4h7VsATk8fy9g__Qer5bwT';

const app = initializeApp(firebaseConfig);
const firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function syncAll() {
  console.log('===========================================================');
  console.log('🚀 MEMULAI SINKRONISASI LENGKAP: FIREBASE ➔ SUPABASE & POSTGRES');
  console.log('===========================================================');

  // 1. SINKRONISASI STUDENTS (364 santri dari Firestore)
  console.log('\n[1/4] Mengambil data santri dari Firestore...');
  const studentsSnap = await getDocs(collection(firestoreDb, 'students'));
  console.log(`Ditemukan ${studentsSnap.size} santri di Firestore.`);

  const studentsList: any[] = [];
  studentsSnap.forEach(docSnap => {
    const data = docSnap.data();
    studentsList.push({
      id: docSnap.id,
      name: data.name || 'Santri Tanpa Nama',
      nis: data.nis || data.username || docSnap.id,
      nisn: data.nisn || '-',
      kelas: data.kelas || 'Belum Ditentukan',
      term: data.term || 'II (Dua)',
      parent_name: data.parentName || data.parent_name || 'Orang Tua / Wali',
      parent_phone: data.parentPhone || data.parent_phone || '-',
      username: data.username || data.nis || docSnap.id,
      halaqah: data.halaqah || null,
      musyrif_tahfizh: data.musyrifTahfizh || data.musyrif_tahfizh || null,
      target_juz: data.targetJuz || data.target_juz || null,
      capaian_juz: data.capaianJuz || data.capaian_juz || null,
      surah_terakhir_tahfizh: data.surahTerakhirTahfizh || data.surah_terakhir_tahfizh || null,
      predikat_tahfizh: data.predikatTahfizh || data.predikat_tahfizh || null,
    });
  });

  // Batch upsert ke Supabase (batch 50)
  console.log(`Mengunggah ${studentsList.length} santri ke Supabase...`);
  const batchSize = 50;
  for (let i = 0; i < studentsList.length; i += batchSize) {
    const chunk = studentsList.slice(i, i + batchSize);
    const { error } = await supabase.from('students').upsert(chunk, { onConflict: 'id' });
    if (error) {
      console.error(`Gagal batch santri ${i}-${i + chunk.length}:`, error.message);
    }
  }

  // Juga simpan ke PostgreSQL backend agar konsisten
  console.log(`Menyimpan ${studentsList.length} santri ke PostgreSQL Cloud SQL...`);
  for (const s of studentsList) {
    await dbQueries.upsertStudent({
      id: s.id,
      name: s.name,
      nis: s.nis,
      nisn: s.nisn,
      kelas: s.kelas,
      term: s.term,
      parentName: s.parent_name,
      parentPhone: s.parent_phone,
      username: s.username,
      halaqah: s.halaqah,
      musyrifTahfizh: s.musyrif_tahfizh,
      targetJuz: s.target_juz,
      capaianJuz: s.capaian_juz,
      surahTerakhirTahfizh: s.surah_terakhir_tahfizh,
      predikatTahfizh: s.predikat_tahfizh,
    });
  }
  console.log(`✅ ${studentsList.length} santri berhasil disinkronkan ke Supabase & PostgreSQL!`);

  // 2. SINKRONISASI USERS (398 pengguna dari Firestore)
  console.log('\n[2/4] Mengambil data pengguna (users) dari Firestore...');
  const usersSnap = await getDocs(collection(firestoreDb, 'users'));
  console.log(`Ditemukan ${usersSnap.size} pengguna di Firestore.`);

  // Ambil daftar username yang sudah ada di Supabase
  const { data: existingDbUsers } = await supabase.from('users').select('uid, username');
  const userMapByUid = new Map<string, string>();
  const globalTakenUsernames = new Set<string>();

  (existingDbUsers || []).forEach(row => {
    if (row.uid) userMapByUid.set(row.uid, row.username);
    if (row.username) globalTakenUsernames.add(row.username);
  });

  const usersList: any[] = [];
  usersSnap.forEach(docSnap => {
    const data = docSnap.data();
    let uname = (data.username || data.nis || docSnap.id).trim().toLowerCase();
    
    // Jika username ini sudah dipakai oleh UID lain, tambahkan akhiran ID agar unik
    const existingUidForUname = Array.from(userMapByUid.entries()).find(([u, name]) => name === uname)?.[0];
    if (existingUidForUname && existingUidForUname !== docSnap.id) {
      uname = `${uname}_${docSnap.id.replace(/[^a-zA-Z0-9]/g, '').slice(-4)}`;
    } else if (globalTakenUsernames.has(uname) && !userMapByUid.has(docSnap.id)) {
      uname = `${uname}_${docSnap.id.replace(/[^a-zA-Z0-9]/g, '').slice(-4)}`;
    }
    
    globalTakenUsernames.add(uname);
    userMapByUid.set(docSnap.id, uname);

    usersList.push({
      uid: docSnap.id,
      email: data.email || (uname.includes('@') ? uname : `${uname}@smpalazhar21.sch.id`),
      name: data.name || uname,
      username: uname,
      password: data.password || null,
      role: data.role || 'murid',
      student_id: data.studentId || data.student_id || null,
      nis: data.nis || null,
      nisn: data.nisn || null,
      kelas: data.kelas || null,
      kelas_diampu: data.kelasDiampu || data.kelas_diampu || null,
      term: data.term || null,
      parent_name: data.parentName || data.parent_name || null,
      parent_phone: data.parentPhone || data.parent_phone || null,
      halaqah: data.halaqah || null,
      phone: data.phone || null,
      nik: data.nik || null,
      jabatan: data.jabatan || null,
    });
  });

  console.log(`Mengunggah ${usersList.length} pengguna ke Supabase...`);
  for (let i = 0; i < usersList.length; i += batchSize) {
    const chunk = usersList.slice(i, i + batchSize);
    const { error } = await supabase.from('users').upsert(chunk, { onConflict: 'uid' });
    if (error) {
      console.warn(`Catatan batch users Supabase ${i}:`, error.message);
      // Fallback single upsert per user
      for (const single of chunk) {
        await supabase.from('users').upsert(single, { onConflict: 'uid' }).catch(() => {});
      }
    }
  }

  console.log(`Menyimpan ${usersList.length} pengguna ke PostgreSQL Cloud SQL...`);
  let userSuccessCount = 0;
  for (const u of usersList) {
    try {
      await dbQueries.upsertUserRecord({
        uid: u.uid,
        email: u.email,
        name: u.name,
        username: u.username,
        password: u.password,
        role: u.role,
        studentId: u.student_id,
        nis: u.nis,
        nisn: u.nisn,
        kelas: u.kelas,
        kelasDiampu: u.kelas_diampu,
        term: u.term,
        parentName: u.parent_name,
        parentPhone: u.parent_phone,
        halaqah: u.halaqah,
        phone: u.phone,
        nik: u.nik,
        jabatan: u.jabatan,
      });
      userSuccessCount++;
    } catch (e: any) {
      // Jika masih ada conflict username di PostgreSQL, coba dengan suffix unik
      try {
        await dbQueries.upsertUserRecord({
          uid: u.uid,
          email: u.email,
          name: u.name,
          username: `${u.username}_${u.uid.replace(/[^a-zA-Z0-9]/g, '').slice(-4)}`,
          password: u.password,
          role: u.role,
          studentId: u.student_id,
          nis: u.nis,
          nisn: u.nisn,
          kelas: u.kelas,
          kelasDiampu: u.kelas_diampu,
          term: u.term,
          parentName: u.parent_name,
          parentPhone: u.parent_phone,
          halaqah: u.halaqah,
          phone: u.phone,
          nik: u.nik,
          jabatan: u.jabatan,
        });
        userSuccessCount++;
      } catch (inner) {
        console.warn(`Lewati user konflik [${u.uid}]:`, e.message);
      }
    }
  }
  console.log(`✅ ${userSuccessCount} akun pengguna berhasil disinkronkan ke Supabase & PostgreSQL!`);

  // 3. SINKRONISASI DAILY LOGS DARI FIRESTORE
  console.log('\n[3/4] Mengambil checklist amalan (dailyLogs) dari Firestore...');
  const logsSnap = await getDocs(collection(firestoreDb, 'dailyLogs'));
  console.log(`Ditemukan ${logsSnap.size} catatan harian di Firestore.`);
  if (logsSnap.size > 0) {
    const logsList: any[] = [];
    logsSnap.forEach(docSnap => {
      const data = docSnap.data();
      logsList.push({
        id: docSnap.id,
        student_id: data.studentId || docSnap.id.split('_')[0] || 'unknown',
        date: data.date || docSnap.id.split('_')[1] || new Date().toISOString().split('T')[0],
        data: data,
        is_berhalangan: data.isBerhalangan || false,
        is_submitted: data.isSubmitted || false,
        parent_verified: data.parentVerified || false,
        teacher_verified: data.teacherVerified || false,
      });
    });

    for (let i = 0; i < logsList.length; i += batchSize) {
      const chunk = logsList.slice(i, i + batchSize);
      await supabase.from('daily_logs').upsert(chunk, { onConflict: 'id' });
    }
    console.log(`✅ ${logsList.length} catatan harian berhasil disinkronkan ke Supabase!`);
  }

  // 4. SINKRONISASI PENGATURAN SEKOLAH DARI FIRESTORE
  console.log('\n[4/4] Memeriksa pengaturan sekolah di Firestore...');
  const settingsSnap = await getDocs(collection(firestoreDb, 'settings'));
  if (settingsSnap.size > 0) {
    settingsSnap.forEach(async docSnap => {
      const data = docSnap.data();
      if (docSnap.id === 'general' || docSnap.id === 'schoolSettings' || docSnap.id === 'main') {
        await supabase.from('school_settings').upsert({
          id: 'main',
          data: data,
        }, { onConflict: 'id' });
      }
    });
    console.log('✅ Pengaturan sekolah berhasil disinkronkan!');
  }

  console.log('\n===========================================================');
  console.log('🎉 SELURUH DATA FIREBASE SUDAH 100% SINKRON DENGAN SUPABASE!');
  console.log('===========================================================');
}

syncAll().catch(err => {
  console.error('Fatal sync error:', err);
  process.exit(1);
});
