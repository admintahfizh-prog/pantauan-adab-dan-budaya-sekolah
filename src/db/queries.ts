import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  budayaAwards,
  budayaViolations,
  calendarEvents,
  dailyLogs,
  examRecords,
  homeroomTeachers,
  reportOverrides,
  schoolSettings,
  studentAttendances,
  students,
  users,
} from './schema.ts';

function toValidDate(val: any): Date | undefined {
  if (!val) return undefined;
  if (val instanceof Date) return isNaN(val.getTime()) ? undefined : val;
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? undefined : d;
  }
  return undefined;
}

// -------------------------------------------------------------
// USERS
// -------------------------------------------------------------
export async function getAllUsers() {
  try {
    return await db.select().from(users);
  } catch (error) {
    console.error('Failed to get users:', error);
    throw new Error('Database query failed for users.', { cause: error });
  }
}

export async function upsertUserRecord(data: any) {
  try {
    const uid = String(data.uid || data.id || `usr-${data.username || Date.now()}`);
    let safeUsername = (data.username || `user_${uid.slice(-6)}`).toLowerCase().trim();
    if (!safeUsername) safeUsername = `user_${uid.slice(-6)}`;

    const cleanData = {
      uid,
      email: data.email || `${safeUsername}@smpalazhar21.sch.id`,
      name: data.name || safeUsername || 'User',
      username: safeUsername,
      password: data.password || null,
      role: data.role || 'murid',
      studentId: data.studentId || null,
      nis: data.nis || null,
      nisn: data.nisn || null,
      kelas: data.kelas || null,
      kelasDiampu: data.kelasDiampu || null,
      term: data.term || null,
      parentName: data.parentName || null,
      parentPhone: data.parentPhone || null,
      halaqah: data.halaqah || null,
      phone: data.phone || null,
      nik: data.nik || null,
      jabatan: data.jabatan || null,
      updatedAt: toValidDate(data.updatedAt) || new Date(),
    };

    // Prevent duplicate key error on users_username_unique:
    // If another user row with a DIFFERENT uid already has this username, append a unique suffix
    if (cleanData.username) {
      const conflicting = await db
        .select()
        .from(users)
        .where(eq(users.username, cleanData.username))
        .limit(1);

      if (conflicting.length > 0 && conflicting[0].uid !== cleanData.uid) {
        const uidSuffix = cleanData.uid.replace(/[^a-zA-Z0-9]/g, '').slice(-4) || 'dup';
        cleanData.username = `${cleanData.username}_${uidSuffix}`;
      }
    }

    // 1. Check if user with this uid already exists
    const existingByUid = await db.select().from(users).where(eq(users.uid, cleanData.uid)).limit(1);
    if (existingByUid.length > 0) {
      const result = await db
        .update(users)
        .set(cleanData)
        .where(eq(users.uid, cleanData.uid))
        .returning();
      return result[0];
    }

    // 2. Insert new user
    const result = await db
      .insert(users)
      .values(cleanData)
      .returning();
    return result[0];
  } catch (error) {
    console.warn('Upsert user warning:', error);
    return null;
  }
}

export async function deleteUserByUid(uid: string) {
  try {
    return await db.delete(users).where(eq(users.uid, uid)).returning();
  } catch (error) {
    console.error('Failed to delete user by uid:', error);
    throw new Error('Database operation failed for user deletion.', { cause: error });
  }
}

export async function deleteUsersByStudentId(studentId: string) {
  try {
    return await db.delete(users).where(eq(users.studentId, studentId)).returning();
  } catch (error) {
    console.error('Failed to delete users by studentId:', error);
    return [];
  }
}

// -------------------------------------------------------------
// STUDENTS
// -------------------------------------------------------------
export async function getAllStudents() {
  try {
    return await db.select().from(students);
  } catch (error) {
    console.error('Failed to get students:', error);
    throw new Error('Database query failed for students.', { cause: error });
  }
}

export async function upsertStudent(data: any) {
  try {
    const cleanData = {
      id: data.id,
      name: data.name,
      nis: data.nis,
      nisn: data.nisn,
      kelas: data.kelas,
      term: data.term,
      parentName: data.parentName,
      parentPhone: data.parentPhone,
      username: data.username,
      halaqah: data.halaqah || null,
      musyrifTahfizh: data.musyrifTahfizh || null,
      targetJuz: data.targetJuz || null,
      capaianJuz: data.capaianJuz || null,
      surahTerakhirTahfizh: data.surahTerakhirTahfizh || null,
      predikatTahfizh: data.predikatTahfizh || null,
      createdAt: toValidDate(data.createdAt) || new Date(),
      updatedAt: toValidDate(data.updatedAt) || new Date(),
    };

    const result = await db
      .insert(students)
      .values(cleanData)
      .onConflictDoUpdate({
        target: students.id,
        set: {
          name: cleanData.name,
          nis: cleanData.nis,
          nisn: cleanData.nisn,
          kelas: cleanData.kelas,
          term: cleanData.term,
          parentName: cleanData.parentName,
          parentPhone: cleanData.parentPhone,
          username: cleanData.username,
          halaqah: cleanData.halaqah,
          musyrifTahfizh: cleanData.musyrifTahfizh,
          targetJuz: cleanData.targetJuz,
          capaianJuz: cleanData.capaianJuz,
          surahTerakhirTahfizh: cleanData.surahTerakhirTahfizh,
          predikatTahfizh: cleanData.predikatTahfizh,
          updatedAt: cleanData.updatedAt,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert student:', error);
    throw new Error('Database operation failed for student upsert.', { cause: error });
  }
}

export async function bulkUpsertStudents(dataList: any[]) {
  const results = [];
  for (const item of dataList) {
    if (!item?.id) continue;
    const saved = await upsertStudent(item);
    if (saved) results.push(saved);
  }
  return results;
}

export async function deleteStudentById(studentId: string) {
  try {
    return await db.delete(students).where(eq(students.id, studentId)).returning();
  } catch (error) {
    console.error('Failed to delete student:', error);
    throw new Error('Database operation failed for student deletion.', { cause: error });
  }
}

// -------------------------------------------------------------
// DAILY LOGS
// -------------------------------------------------------------
export async function getAllDailyLogs() {
  try {
    return await db.select().from(dailyLogs);
  } catch (error) {
    console.error('Failed to get daily logs:', error);
    throw new Error('Database query failed for daily logs.', { cause: error });
  }
}

export async function upsertDailyLog(data: any) {
  try {
    const cleanData = {
      id: data.id || `${data.studentId}_${data.date}`,
      studentId: data.studentId,
      date: data.date,
      data: data.data || data,
      isBerhalangan: Boolean(data.isBerhalangan),
      isSubmitted: Boolean(data.isSubmitted),
      parentVerified: Boolean(data.parentVerified),
      teacherVerified: Boolean(data.teacherVerified),
      updatedAt: toValidDate(data.updatedAt || data.data?.updatedAt) || new Date(),
    };

    const result = await db
      .insert(dailyLogs)
      .values(cleanData)
      .onConflictDoUpdate({
        target: dailyLogs.id,
        set: {
          studentId: cleanData.studentId,
          date: cleanData.date,
          data: cleanData.data,
          isBerhalangan: cleanData.isBerhalangan,
          isSubmitted: cleanData.isSubmitted,
          parentVerified: cleanData.parentVerified,
          teacherVerified: cleanData.teacherVerified,
          updatedAt: cleanData.updatedAt,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert daily log:', error);
    throw new Error('Database operation failed for daily log upsert.', { cause: error });
  }
}

export async function bulkUpsertDailyLogs(dataList: any[]) {
  try {
    const CHUNK_SIZE = 100;
    for (let i = 0; i < dataList.length; i += CHUNK_SIZE) {
      const chunk = dataList.slice(i, i + CHUNK_SIZE);
      for (const d of chunk) {
        await upsertDailyLog(d);
      }
    }
    return { success: true, count: dataList.length };
  } catch (error) {
    console.error('Failed to bulk upsert daily logs:', error);
    throw new Error('Database operation failed for bulk daily logs.', { cause: error });
  }
}

// -------------------------------------------------------------
// HOMEROOM TEACHERS
// -------------------------------------------------------------
export async function getAllHomeroomTeachers() {
  try {
    return await db.select().from(homeroomTeachers);
  } catch (error) {
    console.error('Failed to get homeroom teachers:', error);
    throw new Error('Database query failed for homeroom teachers.', { cause: error });
  }
}

export async function upsertHomeroomTeacher(data: any) {
  try {
    const cleanData = {
      id: data.id,
      kelas: data.kelas,
      jenjang: data.jenjang,
      name: data.name,
      nik: data.nik,
      phone: data.phone,
      username: data.username,
      createdAt: toValidDate(data.createdAt) || new Date(),
    };

    const result = await db
      .insert(homeroomTeachers)
      .values(cleanData)
      .onConflictDoUpdate({
        target: homeroomTeachers.id,
        set: {
          kelas: cleanData.kelas,
          jenjang: cleanData.jenjang,
          name: cleanData.name,
          nik: cleanData.nik,
          phone: cleanData.phone,
          username: cleanData.username,
          createdAt: cleanData.createdAt,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert homeroom teacher:', error);
    throw new Error('Database operation failed for homeroom teacher upsert.', { cause: error });
  }
}

export async function bulkUpsertHomeroomTeachers(dataList: any[]) {
  const results = [];
  for (const item of dataList) {
    if (!item?.id) continue;
    const saved = await upsertHomeroomTeacher(item);
    if (saved) results.push(saved);
  }
  return results;
}

export async function deleteHomeroomTeacherById(id: string) {
  try {
    return await db.delete(homeroomTeachers).where(eq(homeroomTeachers.id, id)).returning();
  } catch (error) {
    console.error('Failed to delete homeroom teacher:', error);
    throw new Error('Database operation failed for homeroom teacher deletion.', { cause: error });
  }
}

// -------------------------------------------------------------
// SCHOOL SETTINGS
// -------------------------------------------------------------
export async function getSchoolSettingsRecord() {
  try {
    const rows = await db.select().from(schoolSettings).where(eq(schoolSettings.id, 'main'));
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to get school settings:', error);
    throw new Error('Database query failed for school settings.', { cause: error });
  }
}

export async function saveSchoolSettingsRecord(data: any) {
  try {
    const effectiveUpdatedAt = toValidDate(data?.updatedAt) || new Date();
    const result = await db
      .insert(schoolSettings)
      .values({
        id: 'main',
        data,
        updatedAt: effectiveUpdatedAt,
      })
      .onConflictDoUpdate({
        target: schoolSettings.id,
        set: {
          data,
          updatedAt: effectiveUpdatedAt,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to save school settings:', error);
    throw new Error('Database operation failed for school settings save.', { cause: error });
  }
}

// -------------------------------------------------------------
// EXAM RECORDS
// -------------------------------------------------------------
export async function getAllExamRecords() {
  try {
    return await db.select().from(examRecords);
  } catch (error) {
    console.error('Failed to get exam records:', error);
    throw new Error('Database query failed for exam records.', { cause: error });
  }
}

export async function saveExamRecord(data: any) {
  try {
    const cleanData = {
      id: data.id || data.studentId,
      evaluatorName: data.evaluatorName,
      evaluatedAt: String(data.evaluatedAt),
      indicators: data.indicators || {},
      generalFeedback: data.generalFeedback || '',
      updatedAt: toValidDate(data.updatedAt) || new Date(),
    };
    const result = await db
      .insert(examRecords)
      .values(cleanData)
      .onConflictDoUpdate({
        target: examRecords.id,
        set: {
          evaluatorName: cleanData.evaluatorName,
          evaluatedAt: cleanData.evaluatedAt,
          indicators: cleanData.indicators,
          generalFeedback: cleanData.generalFeedback,
          updatedAt: cleanData.updatedAt,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to save exam record:', error);
    throw new Error('Database operation failed for exam record save.', { cause: error });
  }
}

// -------------------------------------------------------------
// BUDAYA AWARDS & VIOLATIONS
// -------------------------------------------------------------
export async function getAllBudayaAwards() {
  try {
    return await db.select().from(budayaAwards);
  } catch (error) {
    console.error('Failed to get budaya awards:', error);
    throw new Error('Database query failed for budaya awards.', { cause: error });
  }
}

export async function upsertBudayaAward(data: any) {
  try {
    const cleanData = {
      id: data.id,
      studentId: data.studentId,
      date: data.date,
      semester: data.semester || null,
      jenisLomba: data.jenisLomba || data.title || 'Lomba',
      juara: data.juara || 'Juara 1',
      tingkat: data.tingkat || 'Sekolah',
      kategoriPenyelenggara: data.kategoriPenyelenggara || null,
      deskripsiRaport: data.deskripsiRaport || data.description || '',
      certificateDataUrl: data.certificateDataUrl || null,
      certificateFileName: data.certificateFileName || null,
      createdBy: data.createdBy || data.recordedBy || 'Admin',
      createdAt: toValidDate(data.createdAt) || new Date(),
    };

    const result = await db
      .insert(budayaAwards)
      .values(cleanData)
      .onConflictDoUpdate({
        target: budayaAwards.id,
        set: {
          studentId: cleanData.studentId,
          date: cleanData.date,
          semester: cleanData.semester,
          jenisLomba: cleanData.jenisLomba,
          juara: cleanData.juara,
          tingkat: cleanData.tingkat,
          kategoriPenyelenggara: cleanData.kategoriPenyelenggara,
          deskripsiRaport: cleanData.deskripsiRaport,
          certificateDataUrl: cleanData.certificateDataUrl,
          certificateFileName: cleanData.certificateFileName,
          createdBy: cleanData.createdBy,
          createdAt: cleanData.createdAt,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert budaya award:', error);
    throw new Error('Database operation failed for budaya award.', { cause: error });
  }
}

export async function deleteBudayaAwardById(id: string) {
  try {
    return await db.delete(budayaAwards).where(eq(budayaAwards.id, id)).returning();
  } catch (error) {
    console.error('Failed to delete budaya award:', error);
    throw new Error('Database operation failed for budaya award delete.', { cause: error });
  }
}

export async function getAllBudayaViolations() {
  try {
    return await db.select().from(budayaViolations);
  } catch (error) {
    console.error('Failed to get budaya violations:', error);
    throw new Error('Database query failed for budaya violations.', { cause: error });
  }
}

export async function upsertBudayaViolation(data: any) {
  try {
    const cleanData = {
      id: data.id,
      studentId: data.studentId,
      date: data.date,
      semester: data.semester || null,
      riwayatTanggal: data.riwayatTanggal || [],
      kode: data.kode || data.code || 'B1',
      deskripsi: data.deskripsi || data.description || 'Catatan Pelanggaran',
      tingkatan: data.tingkatan || data.category || 'Ringan',
      kategoriLabel: data.kategoriLabel || data.category || 'Kedisiplinan',
      jumlahKali: Number(data.jumlahKali || data.point || 1),
      catatanTindakLanjut: data.catatanTindakLanjut || null,
      createdBy: data.createdBy || data.recordedBy || 'System',
      createdAt: toValidDate(data.createdAt) || new Date(),
    };

    const result = await db
      .insert(budayaViolations)
      .values(cleanData)
      .onConflictDoUpdate({
        target: budayaViolations.id,
        set: {
          studentId: cleanData.studentId,
          date: cleanData.date,
          semester: cleanData.semester,
          riwayatTanggal: cleanData.riwayatTanggal,
          kode: cleanData.kode,
          deskripsi: cleanData.deskripsi,
          tingkatan: cleanData.tingkatan,
          kategoriLabel: cleanData.kategoriLabel,
          jumlahKali: cleanData.jumlahKali,
          catatanTindakLanjut: cleanData.catatanTindakLanjut,
          createdBy: cleanData.createdBy,
          createdAt: cleanData.createdAt,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert budaya violation:', error);
    throw new Error('Database operation failed for budaya violation.', { cause: error });
  }
}

export async function deleteBudayaViolationById(id: string) {
  try {
    return await db.delete(budayaViolations).where(eq(budayaViolations.id, id)).returning();
  } catch (error) {
    console.error('Failed to delete budaya violation:', error);
    throw new Error('Database operation failed for budaya violation delete.', { cause: error });
  }
}

// -------------------------------------------------------------
// CALENDAR & ATTENDANCES
// -------------------------------------------------------------
export async function getAllCalendarEvents() {
  try {
    return await db.select().from(calendarEvents);
  } catch (error) {
    console.error('Failed to get calendar events:', error);
    throw new Error('Database query failed for calendar events.', { cause: error });
  }
}

export async function upsertCalendarEvent(data: any) {
  try {
    const cleanData = {
      id: data.id,
      title: data.title,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime || null,
      category: data.category,
      location: data.location,
      description: data.description,
      createdAt: toValidDate(data.createdAt) || new Date(),
    };

    const result = await db
      .insert(calendarEvents)
      .values(cleanData)
      .onConflictDoUpdate({
        target: calendarEvents.id,
        set: {
          title: cleanData.title,
          date: cleanData.date,
          startTime: cleanData.startTime,
          endTime: cleanData.endTime,
          category: cleanData.category,
          location: cleanData.location,
          description: cleanData.description,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert calendar event:', error);
    throw new Error('Database operation failed for calendar event.', { cause: error });
  }
}

export async function getAllAttendances() {
  try {
    return await db.select().from(studentAttendances);
  } catch (error) {
    console.error('Failed to get attendances:', error);
    throw new Error('Database query failed for attendances.', { cause: error });
  }
}

export async function upsertAttendance(data: any) {
  try {
    const cleanData = {
      id: data.id || `${data.studentId}_${data.date}`,
      studentId: data.studentId || '',
      date: data.date || new Date().toISOString().slice(0, 10),
      session: data.session || (data.kedatangan ? 'KEDATANGAN' : data.sholatDzuhur ? 'SHOLAT_DZUHUR' : data.sholatAshar ? 'SHOLAT_ASHAR' : data.kepulangan ? 'KEPULANGAN' : 'HARIAN'),
      status: data.status || (data.kedatangan?.status || data.sholatDzuhur?.status || data.sholatAshar?.status || data.kepulangan?.status || 'Hadir'),
      method: data.method || (data.kedatangan?.method || data.sholatDzuhur?.method || data.sholatAshar?.method || data.kepulangan?.method || 'MANUAL'),
      time: data.time || (data.kedatangan?.time || data.sholatDzuhur?.time || data.sholatAshar?.time || data.kepulangan?.time || '07:00'),
      verifiedBy: data.verifiedBy || data.kedatangan?.deviceCode || data.sholatDzuhur?.deviceCode || 'System',
      createdAt: toValidDate(data.createdAt) || new Date(),
    };

    const result = await db
      .insert(studentAttendances)
      .values(cleanData)
      .onConflictDoUpdate({
        target: studentAttendances.id,
        set: {
          studentId: cleanData.studentId,
          date: cleanData.date,
          session: cleanData.session,
          status: cleanData.status,
          method: cleanData.method,
          time: cleanData.time,
          verifiedBy: cleanData.verifiedBy,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert attendance:', error);
    return null;
  }
}

export async function deleteCalendarEventById(id: string) {
  try {
    return await db.delete(calendarEvents).where(eq(calendarEvents.id, id)).returning();
  } catch (error) {
    console.error('Failed to delete calendar event:', error);
    return [];
  }
}

export async function deleteAttendanceById(id: string) {
  try {
    return await db.delete(studentAttendances).where(eq(studentAttendances.id, id)).returning();
  } catch (error) {
    console.error('Failed to delete attendance:', error);
    return [];
  }
}

export async function resetOperationalTables(options: {
  clearDailyLogs?: boolean;
  clearExams?: boolean;
  clearAttendance?: boolean;
  clearViolations?: boolean;
  clearAwards?: boolean;
}) {
  try {
    if (options.clearDailyLogs) await db.delete(dailyLogs);
    if (options.clearExams) await db.delete(examRecords);
    if (options.clearAttendance) await db.delete(studentAttendances);
    if (options.clearViolations) await db.delete(budayaViolations);
    if (options.clearAwards) await db.delete(budayaAwards);
    return true;
  } catch (error) {
    console.warn('resetOperationalTables PG note:', error);
    return false;
  }
}

export async function resetAllMasterAndOperationalTables() {
  try {
    await Promise.all([
      db.delete(dailyLogs),
      db.delete(examRecords),
      db.delete(studentAttendances),
      db.delete(budayaViolations),
      db.delete(budayaAwards),
      db.delete(calendarEvents),
      db.delete(reportOverrides),
      db.delete(students),
      db.delete(homeroomTeachers),
    ]);
    const allUsers = await db.select().from(users);
    for (const u of allUsers) {
      if (u.role !== 'admin' && u.uid !== 'usr-admin-1') {
        await db.delete(users).where(eq(users.uid, u.uid));
      }
    }
    return true;
  } catch (error) {
    console.warn('resetAllMasterAndOperationalTables PG note:', error);
    return false;
  }
}

// -------------------------------------------------------------
// REPORT OVERRIDES
// -------------------------------------------------------------
export async function getAllReportOverrides() {
  try {
    return await db.select().from(reportOverrides);
  } catch (error) {
    console.error('Failed to get report overrides:', error);
    throw new Error('Database query failed for report overrides.', { cause: error });
  }
}

export async function saveReportOverrideRecord(studentId: string, data: any) {
  try {
    const effectiveUpdatedAt = toValidDate(data?.updatedAt) || new Date();
    const result = await db
      .insert(reportOverrides)
      .values({
        id: studentId,
        data,
        updatedAt: effectiveUpdatedAt,
      })
      .onConflictDoUpdate({
        target: reportOverrides.id,
        set: {
          data,
          updatedAt: effectiveUpdatedAt,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to save report override:', error);
    throw new Error('Database operation failed for report override.', { cause: error });
  }
}
