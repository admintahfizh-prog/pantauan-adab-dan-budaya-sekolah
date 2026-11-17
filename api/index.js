var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

// src/db/queries.ts
import { eq } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  budayaAwards: () => budayaAwards,
  budayaViolations: () => budayaViolations,
  calendarEvents: () => calendarEvents,
  dailyLogs: () => dailyLogs,
  examRecords: () => examRecords,
  homeroomTeachers: () => homeroomTeachers,
  reportOverrides: () => reportOverrides,
  schoolSettings: () => schoolSettings,
  studentAttendances: () => studentAttendances,
  students: () => students,
  users: () => users
});
import { boolean, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  // Firebase Auth UID
  email: text("email").notNull(),
  name: text("name").notNull(),
  username: text("username").notNull().unique(),
  password: text("password"),
  role: text("role").notNull(),
  // 'admin' | 'guru' | 'murid' | 'tim_budaya'
  studentId: text("student_id"),
  nis: text("nis"),
  nisn: text("nisn"),
  kelas: text("kelas"),
  kelasDiampu: text("kelas_diampu"),
  term: text("term"),
  parentName: text("parent_name"),
  parentPhone: text("parent_phone"),
  halaqah: text("halaqah"),
  phone: text("phone"),
  nik: text("nik"),
  jabatan: text("jabatan"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var students = pgTable("students", {
  id: text("id").primaryKey(),
  // e.g. 'std-01'
  name: text("name").notNull(),
  nis: text("nis").notNull(),
  nisn: text("nisn").notNull(),
  kelas: text("kelas").notNull(),
  term: text("term").notNull(),
  parentName: text("parent_name").notNull(),
  parentPhone: text("parent_phone").notNull(),
  username: text("username").notNull(),
  halaqah: text("halaqah"),
  musyrifTahfizh: text("musyrif_tahfizh"),
  targetJuz: text("target_juz"),
  capaianJuz: text("capaian_juz"),
  surahTerakhirTahfizh: text("surah_terakhir_tahfizh"),
  predikatTahfizh: text("predikat_tahfizh"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var dailyLogs = pgTable("daily_logs", {
  id: text("id").primaryKey(),
  // `${studentId}_${date}`
  studentId: text("student_id").notNull(),
  date: text("date").notNull(),
  // YYYY-MM-DD
  data: jsonb("data").notNull(),
  // full DailyLog payload
  isBerhalangan: boolean("is_berhalangan").default(false),
  isSubmitted: boolean("is_submitted").default(false),
  parentVerified: boolean("parent_verified").default(false),
  teacherVerified: boolean("teacher_verified").default(false),
  updatedAt: timestamp("updated_at").defaultNow()
});
var homeroomTeachers = pgTable("homeroom_teachers", {
  id: text("id").primaryKey(),
  kelas: text("kelas").notNull(),
  jenjang: text("jenjang").notNull(),
  name: text("name").notNull(),
  nik: text("nik").notNull(),
  phone: text("phone").notNull(),
  username: text("username").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var schoolSettings = pgTable("school_settings", {
  id: text("id").primaryKey(),
  // 'main'
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var examRecords = pgTable("exam_records", {
  id: text("id").primaryKey(),
  // studentId
  evaluatorName: text("evaluator_name").notNull(),
  evaluatedAt: text("evaluated_at").notNull(),
  indicators: jsonb("indicators").notNull(),
  generalFeedback: text("general_feedback").notNull(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var budayaAwards = pgTable("budaya_awards", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  date: text("date").notNull(),
  semester: text("semester"),
  jenisLomba: text("jenis_lomba").notNull(),
  juara: text("juara").notNull(),
  tingkat: text("tingkat").notNull(),
  kategoriPenyelenggara: text("kategori_penyelenggara"),
  deskripsiRaport: text("deskripsi_raport").notNull(),
  certificateDataUrl: text("certificate_data_url"),
  certificateFileName: text("certificate_file_name"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var budayaViolations = pgTable("budaya_violations", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  date: text("date").notNull(),
  semester: text("semester"),
  riwayatTanggal: jsonb("riwayat_tanggal"),
  kode: text("kode").notNull(),
  deskripsi: text("deskripsi").notNull(),
  tingkatan: text("tingkatan").notNull(),
  kategoriLabel: text("kategori_label").notNull(),
  jumlahKali: integer("jumlah_kali").default(1).notNull(),
  catatanTindakLanjut: text("catatan_tindak_lanjut"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var calendarEvents = pgTable("calendar_events", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  date: text("date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time"),
  category: text("category").notNull(),
  location: text("location").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var studentAttendances = pgTable("student_attendances", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  date: text("date").notNull(),
  session: text("session").notNull(),
  status: text("status").notNull(),
  method: text("method").notNull(),
  time: text("time").notNull(),
  verifiedBy: text("verified_by").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var reportOverrides = pgTable("report_overrides", {
  id: text("id").primaryKey(),
  // studentId
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// src/db/index.ts
var createPool = () => {
  if (!global._postgresPool) {
    const connectionString = (process.env.DATABASE_URL || "").trim();
    if (connectionString && (connectionString.startsWith("postgres://") || connectionString.startsWith("postgresql://"))) {
      global._postgresPool = new Pool({
        connectionString,
        ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 15e3
      });
    } else {
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        max: 10,
        connectionTimeoutMillis: 15e3
      });
    }
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/db/queries.ts
function toValidDate(val) {
  if (!val) return void 0;
  if (val instanceof Date) return isNaN(val.getTime()) ? void 0 : val;
  if (typeof val === "string" || typeof val === "number") {
    const d = new Date(val);
    return isNaN(d.getTime()) ? void 0 : d;
  }
  return void 0;
}
async function getAllUsers() {
  try {
    return await db.select().from(users);
  } catch (error) {
    console.error("Failed to get users:", error);
    throw new Error("Database query failed for users.", { cause: error });
  }
}
async function upsertUserRecord(data) {
  try {
    const uid = String(data.uid || data.id || `usr-${data.username || Date.now()}`);
    let safeUsername = (data.username || `user_${uid.slice(-6)}`).toLowerCase().trim();
    if (!safeUsername) safeUsername = `user_${uid.slice(-6)}`;
    const cleanData = {
      uid,
      email: data.email || `${safeUsername}@smpalazhar21.sch.id`,
      name: data.name || safeUsername || "User",
      username: safeUsername,
      password: data.password || null,
      role: data.role || "murid",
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
      updatedAt: toValidDate(data.updatedAt) || /* @__PURE__ */ new Date()
    };
    if (cleanData.username) {
      const conflicting = await db.select().from(users).where(eq(users.username, cleanData.username)).limit(1);
      if (conflicting.length > 0 && conflicting[0].uid !== cleanData.uid) {
        const uidSuffix = cleanData.uid.replace(/[^a-zA-Z0-9]/g, "").slice(-4) || "dup";
        cleanData.username = `${cleanData.username}_${uidSuffix}`;
      }
    }
    const existingByUid = await db.select().from(users).where(eq(users.uid, cleanData.uid)).limit(1);
    if (existingByUid.length > 0) {
      const result2 = await db.update(users).set(cleanData).where(eq(users.uid, cleanData.uid)).returning();
      return result2[0];
    }
    const result = await db.insert(users).values(cleanData).returning();
    return result[0];
  } catch (error) {
    console.warn("Upsert user warning:", error);
    return null;
  }
}
async function deleteUserByUid(uid) {
  try {
    return await db.delete(users).where(eq(users.uid, uid)).returning();
  } catch (error) {
    console.error("Failed to delete user by uid:", error);
    throw new Error("Database operation failed for user deletion.", { cause: error });
  }
}
async function deleteUsersByStudentId(studentId) {
  try {
    return await db.delete(users).where(eq(users.studentId, studentId)).returning();
  } catch (error) {
    console.error("Failed to delete users by studentId:", error);
    return [];
  }
}
async function getAllStudents() {
  try {
    return await db.select().from(students);
  } catch (error) {
    console.error("Failed to get students:", error);
    throw new Error("Database query failed for students.", { cause: error });
  }
}
async function upsertStudent(data) {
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
      createdAt: toValidDate(data.createdAt) || /* @__PURE__ */ new Date(),
      updatedAt: toValidDate(data.updatedAt) || /* @__PURE__ */ new Date()
    };
    const result = await db.insert(students).values(cleanData).onConflictDoUpdate({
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
        updatedAt: cleanData.updatedAt
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to upsert student:", error);
    throw new Error("Database operation failed for student upsert.", { cause: error });
  }
}
async function bulkUpsertStudents(dataList) {
  const results = [];
  for (const item of dataList) {
    if (!item?.id) continue;
    const saved = await upsertStudent(item);
    if (saved) results.push(saved);
  }
  return results;
}
async function deleteStudentById(studentId) {
  try {
    return await db.delete(students).where(eq(students.id, studentId)).returning();
  } catch (error) {
    console.error("Failed to delete student:", error);
    throw new Error("Database operation failed for student deletion.", { cause: error });
  }
}
async function getAllDailyLogs() {
  try {
    return await db.select().from(dailyLogs);
  } catch (error) {
    console.error("Failed to get daily logs:", error);
    throw new Error("Database query failed for daily logs.", { cause: error });
  }
}
async function upsertDailyLog(data) {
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
      updatedAt: toValidDate(data.updatedAt || data.data?.updatedAt) || /* @__PURE__ */ new Date()
    };
    const result = await db.insert(dailyLogs).values(cleanData).onConflictDoUpdate({
      target: dailyLogs.id,
      set: {
        studentId: cleanData.studentId,
        date: cleanData.date,
        data: cleanData.data,
        isBerhalangan: cleanData.isBerhalangan,
        isSubmitted: cleanData.isSubmitted,
        parentVerified: cleanData.parentVerified,
        teacherVerified: cleanData.teacherVerified,
        updatedAt: cleanData.updatedAt
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to upsert daily log:", error);
    throw new Error("Database operation failed for daily log upsert.", { cause: error });
  }
}
async function bulkUpsertDailyLogs(dataList) {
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
    console.error("Failed to bulk upsert daily logs:", error);
    throw new Error("Database operation failed for bulk daily logs.", { cause: error });
  }
}
async function getAllHomeroomTeachers() {
  try {
    return await db.select().from(homeroomTeachers);
  } catch (error) {
    console.error("Failed to get homeroom teachers:", error);
    throw new Error("Database query failed for homeroom teachers.", { cause: error });
  }
}
async function upsertHomeroomTeacher(data) {
  try {
    const cleanData = {
      id: data.id,
      kelas: data.kelas,
      jenjang: data.jenjang,
      name: data.name,
      nik: data.nik,
      phone: data.phone,
      username: data.username,
      createdAt: toValidDate(data.createdAt) || /* @__PURE__ */ new Date()
    };
    const result = await db.insert(homeroomTeachers).values(cleanData).onConflictDoUpdate({
      target: homeroomTeachers.id,
      set: {
        kelas: cleanData.kelas,
        jenjang: cleanData.jenjang,
        name: cleanData.name,
        nik: cleanData.nik,
        phone: cleanData.phone,
        username: cleanData.username,
        createdAt: cleanData.createdAt
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to upsert homeroom teacher:", error);
    throw new Error("Database operation failed for homeroom teacher upsert.", { cause: error });
  }
}
async function bulkUpsertHomeroomTeachers(dataList) {
  const results = [];
  for (const item of dataList) {
    if (!item?.id) continue;
    const saved = await upsertHomeroomTeacher(item);
    if (saved) results.push(saved);
  }
  return results;
}
async function deleteHomeroomTeacherById(id) {
  try {
    return await db.delete(homeroomTeachers).where(eq(homeroomTeachers.id, id)).returning();
  } catch (error) {
    console.error("Failed to delete homeroom teacher:", error);
    throw new Error("Database operation failed for homeroom teacher deletion.", { cause: error });
  }
}
async function getSchoolSettingsRecord() {
  try {
    const rows = await db.select().from(schoolSettings).where(eq(schoolSettings.id, "main"));
    return rows[0] || null;
  } catch (error) {
    console.error("Failed to get school settings:", error);
    throw new Error("Database query failed for school settings.", { cause: error });
  }
}
async function saveSchoolSettingsRecord(data) {
  try {
    const effectiveUpdatedAt = toValidDate(data?.updatedAt) || /* @__PURE__ */ new Date();
    const result = await db.insert(schoolSettings).values({
      id: "main",
      data,
      updatedAt: effectiveUpdatedAt
    }).onConflictDoUpdate({
      target: schoolSettings.id,
      set: {
        data,
        updatedAt: effectiveUpdatedAt
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to save school settings:", error);
    throw new Error("Database operation failed for school settings save.", { cause: error });
  }
}
async function getAllExamRecords() {
  try {
    return await db.select().from(examRecords);
  } catch (error) {
    console.error("Failed to get exam records:", error);
    throw new Error("Database query failed for exam records.", { cause: error });
  }
}
async function saveExamRecord(data) {
  try {
    const cleanData = {
      id: data.id || data.studentId,
      evaluatorName: data.evaluatorName,
      evaluatedAt: String(data.evaluatedAt),
      indicators: data.indicators || {},
      generalFeedback: data.generalFeedback || "",
      updatedAt: toValidDate(data.updatedAt) || /* @__PURE__ */ new Date()
    };
    const result = await db.insert(examRecords).values(cleanData).onConflictDoUpdate({
      target: examRecords.id,
      set: {
        evaluatorName: cleanData.evaluatorName,
        evaluatedAt: cleanData.evaluatedAt,
        indicators: cleanData.indicators,
        generalFeedback: cleanData.generalFeedback,
        updatedAt: cleanData.updatedAt
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to save exam record:", error);
    throw new Error("Database operation failed for exam record save.", { cause: error });
  }
}
async function getAllBudayaAwards() {
  try {
    return await db.select().from(budayaAwards);
  } catch (error) {
    console.error("Failed to get budaya awards:", error);
    throw new Error("Database query failed for budaya awards.", { cause: error });
  }
}
async function upsertBudayaAward(data) {
  try {
    const cleanData = {
      id: data.id,
      studentId: data.studentId,
      date: data.date,
      semester: data.semester || null,
      jenisLomba: data.jenisLomba || data.title || "Lomba",
      juara: data.juara || "Juara 1",
      tingkat: data.tingkat || "Sekolah",
      kategoriPenyelenggara: data.kategoriPenyelenggara || null,
      deskripsiRaport: data.deskripsiRaport || data.description || "",
      certificateDataUrl: data.certificateDataUrl || null,
      certificateFileName: data.certificateFileName || null,
      createdBy: data.createdBy || data.recordedBy || "Admin",
      createdAt: toValidDate(data.createdAt) || /* @__PURE__ */ new Date()
    };
    const result = await db.insert(budayaAwards).values(cleanData).onConflictDoUpdate({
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
        createdAt: cleanData.createdAt
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to upsert budaya award:", error);
    throw new Error("Database operation failed for budaya award.", { cause: error });
  }
}
async function deleteBudayaAwardById(id) {
  try {
    return await db.delete(budayaAwards).where(eq(budayaAwards.id, id)).returning();
  } catch (error) {
    console.error("Failed to delete budaya award:", error);
    throw new Error("Database operation failed for budaya award delete.", { cause: error });
  }
}
async function getAllBudayaViolations() {
  try {
    return await db.select().from(budayaViolations);
  } catch (error) {
    console.error("Failed to get budaya violations:", error);
    throw new Error("Database query failed for budaya violations.", { cause: error });
  }
}
async function upsertBudayaViolation(data) {
  try {
    const cleanData = {
      id: data.id,
      studentId: data.studentId,
      date: data.date,
      semester: data.semester || null,
      riwayatTanggal: data.riwayatTanggal || [],
      kode: data.kode || data.code || "B1",
      deskripsi: data.deskripsi || data.description || "Catatan Pelanggaran",
      tingkatan: data.tingkatan || data.category || "Ringan",
      kategoriLabel: data.kategoriLabel || data.category || "Kedisiplinan",
      jumlahKali: Number(data.jumlahKali || data.point || 1),
      catatanTindakLanjut: data.catatanTindakLanjut || null,
      createdBy: data.createdBy || data.recordedBy || "System",
      createdAt: toValidDate(data.createdAt) || /* @__PURE__ */ new Date()
    };
    const result = await db.insert(budayaViolations).values(cleanData).onConflictDoUpdate({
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
        createdAt: cleanData.createdAt
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to upsert budaya violation:", error);
    throw new Error("Database operation failed for budaya violation.", { cause: error });
  }
}
async function deleteBudayaViolationById(id) {
  try {
    return await db.delete(budayaViolations).where(eq(budayaViolations.id, id)).returning();
  } catch (error) {
    console.error("Failed to delete budaya violation:", error);
    throw new Error("Database operation failed for budaya violation delete.", { cause: error });
  }
}
async function getAllCalendarEvents() {
  try {
    return await db.select().from(calendarEvents);
  } catch (error) {
    console.error("Failed to get calendar events:", error);
    throw new Error("Database query failed for calendar events.", { cause: error });
  }
}
async function upsertCalendarEvent(data) {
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
      createdAt: toValidDate(data.createdAt) || /* @__PURE__ */ new Date()
    };
    const result = await db.insert(calendarEvents).values(cleanData).onConflictDoUpdate({
      target: calendarEvents.id,
      set: {
        title: cleanData.title,
        date: cleanData.date,
        startTime: cleanData.startTime,
        endTime: cleanData.endTime,
        category: cleanData.category,
        location: cleanData.location,
        description: cleanData.description
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to upsert calendar event:", error);
    throw new Error("Database operation failed for calendar event.", { cause: error });
  }
}
async function getAllAttendances() {
  try {
    return await db.select().from(studentAttendances);
  } catch (error) {
    console.error("Failed to get attendances:", error);
    throw new Error("Database query failed for attendances.", { cause: error });
  }
}
async function upsertAttendance(data) {
  try {
    const cleanData = {
      id: data.id || `${data.studentId}_${data.date}`,
      studentId: data.studentId || "",
      date: data.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
      session: data.session || (data.kedatangan ? "KEDATANGAN" : data.sholatDzuhur ? "SHOLAT_DZUHUR" : data.sholatAshar ? "SHOLAT_ASHAR" : data.kepulangan ? "KEPULANGAN" : "HARIAN"),
      status: data.status || (data.kedatangan?.status || data.sholatDzuhur?.status || data.sholatAshar?.status || data.kepulangan?.status || "Hadir"),
      method: data.method || (data.kedatangan?.method || data.sholatDzuhur?.method || data.sholatAshar?.method || data.kepulangan?.method || "MANUAL"),
      time: data.time || (data.kedatangan?.time || data.sholatDzuhur?.time || data.sholatAshar?.time || data.kepulangan?.time || "07:00"),
      verifiedBy: data.verifiedBy || data.kedatangan?.deviceCode || data.sholatDzuhur?.deviceCode || "System",
      createdAt: toValidDate(data.createdAt) || /* @__PURE__ */ new Date()
    };
    const result = await db.insert(studentAttendances).values(cleanData).onConflictDoUpdate({
      target: studentAttendances.id,
      set: {
        studentId: cleanData.studentId,
        date: cleanData.date,
        session: cleanData.session,
        status: cleanData.status,
        method: cleanData.method,
        time: cleanData.time,
        verifiedBy: cleanData.verifiedBy
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to upsert attendance:", error);
    return null;
  }
}
async function deleteCalendarEventById(id) {
  try {
    return await db.delete(calendarEvents).where(eq(calendarEvents.id, id)).returning();
  } catch (error) {
    console.error("Failed to delete calendar event:", error);
    return [];
  }
}
async function deleteAttendanceById(id) {
  try {
    return await db.delete(studentAttendances).where(eq(studentAttendances.id, id)).returning();
  } catch (error) {
    console.error("Failed to delete attendance:", error);
    return [];
  }
}
async function resetOperationalTables(options) {
  try {
    if (options.clearDailyLogs) await db.delete(dailyLogs);
    if (options.clearExams) await db.delete(examRecords);
    if (options.clearAttendance) await db.delete(studentAttendances);
    if (options.clearViolations) await db.delete(budayaViolations);
    if (options.clearAwards) await db.delete(budayaAwards);
    return true;
  } catch (error) {
    console.warn("resetOperationalTables PG note:", error);
    return false;
  }
}
async function resetAllMasterAndOperationalTables() {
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
      db.delete(homeroomTeachers)
    ]);
    const allUsers = await db.select().from(users);
    for (const u of allUsers) {
      if (u.role !== "admin" && u.uid !== "usr-admin-1") {
        await db.delete(users).where(eq(users.uid, u.uid));
      }
    }
    return true;
  } catch (error) {
    console.warn("resetAllMasterAndOperationalTables PG note:", error);
    return false;
  }
}
async function getAllReportOverrides() {
  try {
    return await db.select().from(reportOverrides);
  } catch (error) {
    console.error("Failed to get report overrides:", error);
    throw new Error("Database query failed for report overrides.", { cause: error });
  }
}
async function saveReportOverrideRecord(studentId, data) {
  try {
    const effectiveUpdatedAt = toValidDate(data?.updatedAt) || /* @__PURE__ */ new Date();
    const result = await db.insert(reportOverrides).values({
      id: studentId,
      data,
      updatedAt: effectiveUpdatedAt
    }).onConflictDoUpdate({
      target: reportOverrides.id,
      set: {
        data,
        updatedAt: effectiveUpdatedAt
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Failed to save report override:", error);
    throw new Error("Database operation failed for report override.", { cause: error });
  }
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
function extractCleanSupabaseUrl() {
  for (const val of [
    process.env.VITE_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_URL,
    process.env.DATABASE_URL
  ]) {
    if (typeof val === "string") {
      const match = val.match(/https:\/\/[a-z0-9_-]+\.supabase\.co/i);
      if (match) return match[0];
    }
  }
  return "https://zuevvzjpalncxsabsrvs.supabase.co";
}
function extractCleanSupabaseKey() {
  for (const val of [
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.VITE_SUPABASE_URL,
    process.env.DATABASE_URL,
    process.env.VITE_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_ANON_KEY,
    process.env.SUPABASE_KEY
  ]) {
    if (typeof val === "string" && val.trim().startsWith("sb_sec")) return val.trim();
  }
  if (typeof process.env.SUPABASE_SERVICE_ROLE_KEY === "string" && process.env.SUPABASE_SERVICE_ROLE_KEY.trim().length > 20) {
    return process.env.SUPABASE_SERVICE_ROLE_KEY.trim();
  }
  for (const val of [
    process.env.VITE_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_ANON_KEY,
    process.env.SUPABASE_KEY
  ]) {
    if (typeof val === "string" && (val.trim().startsWith("sb_pub") || val.trim().startsWith("eyJ") || val.trim().length > 20)) {
      return val.trim();
    }
  }
  return "sb_secret_EUO-4Zj5N4h7VsATk8fy9g__Qer5bwT";
}
async function createServerApp() {
  const app = express();
  const isProd = process.env.NODE_ENV === "production";
  const isVercelRuntime = Boolean(process.env.VERCEL || process.env.NOW_REGION);
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));
  app.use("/api", (req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });
  app.get("/api/health", (req, res) => {
    const dbUrl = (process.env.DATABASE_URL || "").trim();
    const isUrlHttp = dbUrl.startsWith("https://") || dbUrl.startsWith("http://");
    const isSupabaseDb = Boolean(
      dbUrl && dbUrl.includes("supabase") && (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://"))
    );
    const supabaseUrl = extractCleanSupabaseUrl();
    const supabaseKey = extractCleanSupabaseKey();
    const isSupabaseSdk = Boolean(supabaseUrl && supabaseKey);
    const isCustomDb = Boolean(
      dbUrl && (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) && !dbUrl.includes("supabase")
    );
    let engine = "Cloud SQL PostgreSQL (Google Cloud)";
    if (isSupabaseDb) {
      engine = "Supabase PostgreSQL (via DATABASE_URL)";
    } else if (isCustomDb) {
      engine = "Custom PostgreSQL (via DATABASE_URL)";
    } else if (isSupabaseSdk) {
      engine = "Supabase REST/SDK";
    }
    const maskedHost = isSupabaseSdk ? `URL: ${supabaseUrl.replace(/^https?:\/\//i, "")}` : dbUrl.includes("@") ? dbUrl.split("@")[1].split("/")[0] : "none";
    res.json({
      status: "ok",
      engine,
      runtime: isVercelRuntime ? "vercel-serverless" : "node-express",
      supabaseConnected: isSupabaseDb || isSupabaseSdk,
      isHttpsUrlEnteredAsDatabaseUrl: isUrlHttp,
      databaseUrlConfigured: Boolean(
        dbUrl && (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://"))
      ),
      supabaseUrlDetected: Boolean(supabaseUrl),
      supabaseKeyDetected: Boolean(supabaseKey),
      cloudSqlActive: Boolean(process.env.SQL_HOST),
      maskedHost,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get("/api/supabase-status", async (req, res) => {
    try {
      const cleanSupabaseUrl = extractCleanSupabaseUrl();
      let cleanAnonKey = "";
      for (const val of [
        process.env.VITE_SUPABASE_ANON_KEY,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        process.env.SUPABASE_PUBLISHABLE_KEY,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        process.env.SUPABASE_ANON_KEY,
        process.env.SUPABASE_KEY
      ]) {
        if (typeof val === "string" && (val.startsWith("sb_pub") || val.startsWith("eyJ") || val.length > 20)) {
          cleanAnonKey = val.trim();
          break;
        }
      }
      let cleanSecretKey = "";
      for (const val of [
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        process.env.VITE_SUPABASE_URL,
        process.env.DATABASE_URL
      ]) {
        if (typeof val === "string" && (val.trim().startsWith("sb_sec") || val === process.env.SUPABASE_SERVICE_ROLE_KEY && val.trim().length > 20)) {
          cleanSecretKey = val.trim();
          break;
        }
      }
      const activeKey = cleanSecretKey || cleanAnonKey || extractCleanSupabaseKey();
      let connectionTested = false;
      let pingError = null;
      let pingSuccess = false;
      if (cleanSupabaseUrl && activeKey) {
        try {
          const { createClient: createClient2 } = await import("@supabase/supabase-js");
          const testClient = createClient2(cleanSupabaseUrl, activeKey);
          const { error } = await testClient.from("students").select("id").limit(1);
          connectionTested = true;
          if (error) {
            pingError = error.message;
            const isMissingTable = error.message.includes("relation") || error.message.includes("does not exist") || error.message.includes("schema cache") || error.code === "42P01" || error.code === "PGRST205";
            if (isMissingTable) {
              pingSuccess = true;
            }
          } else {
            pingSuccess = true;
          }
        } catch (e) {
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
          currentEngine: pingSuccess ? "Supabase Client SDK" : "Cloud SQL PostgreSQL"
        },
        diagnostics: {
          supabaseUrlDetected: cleanSupabaseUrl || "none",
          anonKeyDetected: Boolean(cleanAnonKey),
          secretKeyDetected: Boolean(cleanSecretKey || activeKey),
          rawPingError: pingError
        }
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });
  const { createClient } = await import("@supabase/supabase-js");
  const resolveServerSupabaseUrl = () => {
    for (const val of [process.env.VITE_SUPABASE_URL, process.env.SUPABASE_URL, process.env.DATABASE_URL]) {
      if (typeof val === "string") {
        const match = val.match(/https:\/\/[a-z0-9_-]+\.supabase\.co/i);
        if (match) return match[0];
      }
    }
    return "https://zuevvzjpalncxsabsrvs.supabase.co";
  };
  const resolveServerSupabaseKey = () => {
    for (const val of [
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      process.env.VITE_SUPABASE_URL,
      process.env.DATABASE_URL,
      process.env.VITE_SUPABASE_ANON_KEY,
      process.env.SUPABASE_ANON_KEY,
      process.env.SUPABASE_KEY
    ]) {
      if (typeof val === "string" && val.trim().startsWith("sb_sec")) return val.trim();
    }
    for (const val of [process.env.VITE_SUPABASE_ANON_KEY, process.env.SUPABASE_ANON_KEY, process.env.SUPABASE_KEY]) {
      if (typeof val === "string" && (val.trim().startsWith("sb_pub") || val.trim().startsWith("eyJ") || val.trim().length > 20)) {
        return val.trim();
      }
    }
    return "sb_secret_EUO-4Zj5N4h7VsATk8fy9g__Qer5bwT";
  };
  const SUPABASE_URL = resolveServerSupabaseUrl();
  const SUPABASE_KEY = resolveServerSupabaseKey();
  const serverSupabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const safeSupabaseSync = async (thenable, label = "supabase") => {
    try {
      const result = await Promise.resolve(thenable);
      if (result && result.error) {
        console.warn(`Supabase ${label} sync warning:`, result.error.message || result.error);
        return { ok: false, error: result.error.message || String(result.error) };
      }
      return { ok: true };
    } catch (err) {
      console.warn(`Supabase ${label} sync note:`, err?.message || err);
      return { ok: false, error: err?.message || String(err) };
    }
  };
  const fetchAllFromSupabase = async (table, orderCol = "id") => {
    const PAGE_SIZE = 1e3;
    const allRows = [];
    let from = 0;
    try {
      while (true) {
        const { data, error } = await serverSupabase.from(table).select("*").order(orderCol, { ascending: true }).range(from, from + PAGE_SIZE - 1);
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
    } catch (err) {
      console.warn(`Supabase fetchAll(${table}) exception:`, err?.message || err);
      return { data: allRows, error: err?.message || String(err) };
    }
  };
  const parseTimestampMs = (val) => {
    if (!val) return 0;
    if (val instanceof Date) return Number.isNaN(val.getTime()) ? 0 : val.getTime();
    if (typeof val === "number") return Number.isFinite(val) ? val : 0;
    if (typeof val === "string") {
      const ms = Date.parse(val);
      return Number.isNaN(ms) ? 0 : ms;
    }
    return 0;
  };
  const resolveEffectiveWriteIso = (incomingUpdatedAt) => {
    const nowMs = Date.now();
    const parsed = parseTimestampMs(incomingUpdatedAt);
    if (parsed > 0 && parsed <= nowMs + 6e4) {
      return { iso: new Date(parsed).toISOString(), ms: parsed };
    }
    return { iso: new Date(nowMs).toISOString(), ms: nowMs };
  };
  const maxTimestampIso = (...candidates) => {
    let maxMs = 0;
    for (const c of candidates) {
      const ms = parseTimestampMs(c);
      if (ms > maxMs) maxMs = ms;
    }
    return new Date(maxMs > 0 ? maxMs : Date.now()).toISOString();
  };
  const fetchExistingSupabaseRow = async (table, idCol, idVal) => {
    try {
      const { data, error } = await serverSupabase.from(table).select("*").eq(idCol, idVal).limit(1);
      if (error || !Array.isArray(data) || data.length === 0) return null;
      return data[0];
    } catch {
      return null;
    }
  };
  const fetchExistingSupabaseRowsByIds = async (table, idCol, idVals) => {
    const map = /* @__PURE__ */ new Map();
    if (!idVals || idVals.length === 0) return map;
    try {
      const CHUNK = 150;
      for (let i = 0; i < idVals.length; i += CHUNK) {
        const slice = idVals.slice(i, i + CHUNK);
        const { data, error } = await serverSupabase.from(table).select("*").in(idCol, slice);
        if (!error && Array.isArray(data)) {
          for (const row of data) {
            if (row?.[idCol]) map.set(String(row[idCol]), row);
          }
        }
      }
    } catch {
    }
    return map;
  };
  const mapDbUserToClient = (u) => ({
    id: String(u.uid || u.id),
    uid: String(u.uid || u.id),
    email: u.email || void 0,
    name: u.name,
    username: u.username,
    password: u.password || void 0,
    role: u.role,
    studentId: u.studentId ?? u.student_id ?? void 0,
    nis: u.nis || void 0,
    nisn: u.nisn || void 0,
    kelas: u.kelas || void 0,
    kelasDiampu: u.kelasDiampu ?? u.kelas_diampu ?? void 0,
    term: u.term || void 0,
    parentName: u.parentName ?? u.parent_name ?? void 0,
    parentPhone: u.parentPhone ?? u.parent_phone ?? void 0,
    halaqah: u.halaqah || void 0,
    phone: u.phone || void 0,
    nik: u.nik || void 0,
    jabatan: u.jabatan || void 0,
    updatedAt: u.updated_at || u.updatedAt || u.created_at || u.createdAt || void 0
  });
  const mapSbStudentToClient = (s) => ({
    id: s.id,
    name: s.name,
    nis: s.nis || "",
    nisn: s.nisn || "",
    kelas: s.kelas || "7A Tahfizh",
    term: s.term || "II (Dua)",
    parentName: s.parentName ?? s.parent_name ?? "",
    parentPhone: s.parentPhone ?? s.parent_phone ?? "",
    username: s.username || "",
    halaqah: s.halaqah || void 0,
    musyrifTahfizh: s.musyrifTahfizh ?? s.musyrif_tahfizh ?? void 0,
    targetJuz: s.targetJuz ?? s.target_juz ?? void 0,
    capaianJuz: s.capaianJuz ?? s.capaian_juz ?? void 0,
    surahTerakhirTahfizh: s.surahTerakhirTahfizh ?? s.surah_terakhir_tahfizh ?? void 0,
    predikatTahfizh: s.predikatTahfizh ?? s.predikat_tahfizh ?? void 0,
    updatedAt: s.updated_at || s.updatedAt || s.created_at || s.createdAt || void 0
  });
  const mapSbTeacherToClient = (t) => ({
    id: t.id,
    kelas: t.kelas,
    jenjang: t.jenjang,
    name: t.name,
    nik: t.nik,
    phone: t.phone,
    username: t.username,
    updatedAt: t.updated_at || t.created_at || t.createdAt || void 0
  });
  const mapSbDailyLogToClient = (l) => {
    const base = l.data && typeof l.data === "object" ? l.data : {
      id: l.id,
      studentId: l.student_id,
      date: l.date,
      isBerhalangan: Boolean(l.is_berhalangan),
      isSubmitted: Boolean(l.is_submitted),
      parentVerified: Boolean(l.parent_verified),
      teacherVerified: Boolean(l.teacher_verified)
    };
    return {
      ...base,
      id: l.id || base.id,
      updatedAt: maxTimestampIso(l.updated_at, base.updatedAt)
    };
  };
  const mapSbExamToClient = (r) => ({
    studentId: r.id,
    evaluatorName: r.evaluator_name ?? r.evaluatorName,
    evaluatedAt: r.evaluated_at ?? r.evaluatedAt,
    indicators: r.indicators || {},
    generalFeedback: r.general_feedback ?? r.generalFeedback ?? "",
    updatedAt: r.updated_at || r.updatedAt || r.evaluated_at || void 0
  });
  const mapSbAwardToClient = (a) => ({
    id: a.id,
    studentId: a.student_id ?? a.studentId,
    date: a.date,
    semester: a.semester || void 0,
    jenisLomba: a.jenis_lomba ?? a.jenisLomba,
    juara: a.juara,
    tingkat: a.tingkat,
    kategoriPenyelenggara: a.kategori_penyelenggara ?? a.kategoriPenyelenggara ?? void 0,
    deskripsiRaport: a.deskripsi_raport ?? a.deskripsiRaport,
    certificateDataUrl: a.certificate_data_url ?? a.certificateDataUrl ?? void 0,
    certificateFileName: a.certificate_file_name ?? a.certificateFileName ?? void 0,
    createdBy: a.created_by ?? a.createdBy,
    updatedAt: a.updated_at || a.created_at || a.createdAt || void 0
  });
  const mapSbViolationToClient = (v) => ({
    id: v.id,
    studentId: v.student_id ?? v.studentId,
    date: v.date,
    semester: v.semester || void 0,
    riwayatTanggal: Array.isArray(v.riwayat_tanggal) ? v.riwayat_tanggal : Array.isArray(v.riwayatTanggal) ? v.riwayatTanggal : [],
    kode: v.kode,
    deskripsi: v.deskripsi,
    tingkatan: v.tingkatan,
    kategoriLabel: v.kategori_label ?? v.kategoriLabel,
    jumlahKali: Number(v.jumlah_kali ?? v.jumlahKali ?? 1),
    catatanTindakLanjut: v.catatan_tindak_lanjut ?? v.catatanTindakLanjut ?? void 0,
    createdBy: v.created_by ?? v.createdBy,
    updatedAt: v.updated_at || v.created_at || v.createdAt || void 0
  });
  const mapSbCalendarToClient = (c) => ({
    id: c.id,
    title: c.title,
    date: c.date,
    startTime: c.start_time ?? c.startTime,
    endTime: c.end_time ?? c.endTime ?? void 0,
    category: c.category,
    location: c.location,
    description: c.description,
    targetAudience: "Semua (Siswa, Guru & Orang Tua)",
    updatedAt: c.updated_at || c.created_at || c.createdAt || void 0
  });
  const parseAttendanceVerifiedMeta = (rawVerifiedBy) => {
    if (typeof rawVerifiedBy === "string" && rawVerifiedBy.trim().startsWith("{")) {
      try {
        return JSON.parse(rawVerifiedBy);
      } catch {
      }
    }
    return { deviceCode: rawVerifiedBy || "System" };
  };
  const groupAttendanceRows = (rows) => {
    const groupedAttendancesMap = /* @__PURE__ */ new Map();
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
          updatedAt: rowTs
        });
      }
      const target = groupedAttendancesMap.get(baseId);
      if (parseTimestampMs(rowTs) > parseTimestampMs(target.updatedAt)) {
        target.updatedAt = rowTs;
      }
      if (meta.catatan && !target.catatan) {
        target.catatan = meta.catatan;
      }
      const sessionKey = att.session === "KEDATANGAN" ? "kedatangan" : att.session === "SHOLAT_DZUHUR" ? "sholatDzuhur" : att.session === "SHOLAT_ASHAR" ? "sholatAshar" : att.session === "KEPULANGAN" ? "kepulangan" : null;
      if (sessionKey) {
        target[sessionKey] = {
          status: att.status,
          method: att.method,
          time: att.time,
          deviceCode: meta.deviceCode || "System",
          ...meta.lokasi ? { lokasi: meta.lokasi } : {},
          ...meta.waNotifSent !== void 0 ? { waNotifSent: meta.waNotifSent } : {},
          ...meta.waNotifSentAt ? { waNotifSentAt: meta.waNotifSentAt } : {},
          ...meta.waParentPhone ? { waParentPhone: meta.waParentPhone } : {}
        };
      }
    }
    return Array.from(groupedAttendancesMap.values());
  };
  app.get("/api/bootstrap", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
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
        sbUsersRes
      ] = await Promise.all([
        fetchAllFromSupabase("students"),
        fetchAllFromSupabase("homeroom_teachers"),
        fetchAllFromSupabase("daily_logs"),
        fetchAllFromSupabase("school_settings"),
        fetchAllFromSupabase("exam_records"),
        fetchAllFromSupabase("budaya_awards"),
        fetchAllFromSupabase("budaya_violations"),
        fetchAllFromSupabase("calendar_events"),
        fetchAllFromSupabase("student_attendances"),
        fetchAllFromSupabase("report_overrides"),
        fetchAllFromSupabase("users")
      ]);
      const effectiveStudents = !sbStudentsRes.error ? sbStudentsRes.data.map(mapSbStudentToClient) : (await getAllStudents().catch(() => [])).map(mapSbStudentToClient);
      const effectiveHomeroomTeachers = !sbTeachersRes.error ? sbTeachersRes.data.map(mapSbTeacherToClient) : (await getAllHomeroomTeachers().catch(() => [])).map(mapSbTeacherToClient);
      let effectiveUsers = !sbUsersRes.error ? sbUsersRes.data.map(mapDbUserToClient) : (await getAllUsers().catch(() => [])).map(mapDbUserToClient);
      const effectiveDailyLogs = !sbDailyLogsRes.error ? sbDailyLogsRes.data.map(mapSbDailyLogToClient) : (await getAllDailyLogs().catch(() => [])).map(mapSbDailyLogToClient);
      const mainSettingRow = !sbSettingsRes.error ? sbSettingsRes.data.find((s) => s.id === "main") || sbSettingsRes.data[0] || null : await getSchoolSettingsRecord().catch(() => null);
      const effectiveSettings = mainSettingRow?.data ? {
        ...mainSettingRow.data,
        updatedAt: maxTimestampIso(mainSettingRow.updated_at, mainSettingRow.updatedAt, mainSettingRow.data.updatedAt)
      } : null;
      const effectiveExamRecords = !sbExamRecordsRes.error ? sbExamRecordsRes.data.map(mapSbExamToClient) : (await getAllExamRecords().catch(() => [])).map(mapSbExamToClient);
      const effectiveBudayaAwards = !sbAwardsRes.error ? sbAwardsRes.data.map(mapSbAwardToClient) : (await getAllBudayaAwards().catch(() => [])).map(mapSbAwardToClient);
      const effectiveBudayaViolations = !sbViolationsRes.error ? sbViolationsRes.data.map(mapSbViolationToClient) : (await getAllBudayaViolations().catch(() => [])).map(mapSbViolationToClient);
      const effectiveCalendarEvents = !sbCalendarRes.error ? sbCalendarRes.data.map(mapSbCalendarToClient) : (await getAllCalendarEvents().catch(() => [])).map(mapSbCalendarToClient);
      const rawAttendances = !sbAttendancesRes.error ? sbAttendancesRes.data : await getAllAttendances().catch(() => []);
      const effectiveAttendances = groupAttendanceRows(rawAttendances);
      const rawOverrides = !sbOverridesRes.error ? sbOverridesRes.data : await getAllReportOverrides().catch(() => []);
      const effectiveOverrides = rawOverrides.reduce((acc, curr) => {
        if (curr?.id && curr.data) {
          acc[curr.id] = {
            ...curr.data,
            updatedAt: maxTimestampIso(curr.updated_at, curr.updatedAt, curr.data.updatedAt)
          };
        }
        return acc;
      }, {});
      let synthesizedStudents = effectiveStudents;
      if (synthesizedStudents.length === 0 && effectiveUsers.length > 0) {
        synthesizedStudents = effectiveUsers.filter((u) => u.role === "murid" || !u.role && u.studentId).map((u) => ({
          id: u.studentId || u.uid || u.id,
          name: u.name,
          username: u.username,
          password: u.password || u.nis || "123456",
          nis: u.nis || "",
          nisn: u.nisn || "",
          kelas: u.kelas || "7A Tahfizh",
          term: u.term || "II (Dua)",
          parentName: u.parentName || "",
          parentPhone: u.parentPhone || u.phone || "",
          halaqah: u.halaqah || "",
          updatedAt: u.updatedAt
        }));
      }
      if (effectiveUsers.length === 0 && synthesizedStudents.length > 0) {
        effectiveUsers = synthesizedStudents.map((s) => ({
          id: `usr-${s.id}`,
          uid: `usr-${s.id}`,
          name: s.name,
          username: s.username,
          password: s.password || s.nis || "123456",
          role: "murid",
          studentId: s.id,
          nis: s.nis,
          nisn: s.nisn,
          kelas: s.kelas,
          kelasDiampu: s.kelas,
          term: s.term,
          parentName: s.parentName,
          parentPhone: s.parentPhone,
          halaqah: s.halaqah,
          updatedAt: s.updatedAt
        }));
      }
      res.json({
        success: true,
        source: !sbUsersRes.error && !sbDailyLogsRes.error ? "supabase" : "postgresql-fallback",
        serverTime: (/* @__PURE__ */ new Date()).toISOString(),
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
          users: effectiveUsers
        }
      });
    } catch (error) {
      console.error("Error in /api/bootstrap:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  const mapStudentToSupabase = (s, explicitIso) => ({
    id: s.id,
    name: s.name,
    nis: s.nis || "",
    nisn: s.nisn || "",
    kelas: s.kelas || "7A Tahfizh",
    term: s.term || "II (Dua)",
    parent_name: s.parentName || "",
    parent_phone: s.parentPhone || "",
    username: s.username || "",
    halaqah: s.halaqah || null,
    musyrif_tahfizh: s.musyrifTahfizh || null,
    target_juz: s.targetJuz || null,
    capaian_juz: s.capaianJuz || null,
    surah_terakhir_tahfizh: s.surahTerakhirTahfizh || null,
    predikat_tahfizh: s.predikatTahfizh || null,
    updated_at: explicitIso || resolveEffectiveWriteIso(s.updatedAt).iso
  });
  app.post("/api/students", async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow("students", "id", incoming.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbStudentToClient(existing);
        try {
          await upsertStudent(winnerClient);
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          student: winnerClient,
          resolvedRecord: winnerClient
        });
      }
      const sbRow = mapStudentToSupabase(incoming, incomingIso);
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("students").upsert(sbRow, { onConflict: "id" }),
        "students.upsert"
      );
      const resolved = mapSbStudentToClient(sbRow);
      try {
        await upsertStudent(resolved);
      } catch (pgErr) {
        console.warn("PG students.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        student: resolved,
        resolvedRecord: resolved
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/students/bulk", async (req, res) => {
    try {
      const studentList = Array.isArray(req.body?.students) ? req.body.students : [];
      const ids = studentList.map((s) => s?.id).filter(Boolean);
      const existingMap = await fetchExistingSupabaseRowsByIds("students", "id", ids);
      const toWrite = [];
      const conflicts = [];
      const resolvedRecords = [];
      for (const s of studentList) {
        if (!s?.id) continue;
        const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(s.updatedAt);
        const hasClientTs = parseTimestampMs(s.updatedAt) > 0;
        const existing = existingMap.get(s.id);
        const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
        if (existing && hasClientTs && existingMs > incomingMs) {
          const winnerClient = mapSbStudentToClient(existing);
          conflicts.push({ id: s.id, winner: "supabase", serverUpdatedAt: winnerClient.updatedAt, resolvedRecord: winnerClient });
          resolvedRecords.push(winnerClient);
          try {
            await upsertStudent(winnerClient);
          } catch {
          }
        } else {
          const sbRow = mapStudentToSupabase(s, incomingIso);
          toWrite.push(sbRow);
          resolvedRecords.push(mapSbStudentToClient(sbRow));
        }
      }
      let supabaseSynced = true;
      let warning;
      if (toWrite.length > 0) {
        const CHUNK = 150;
        for (let i = 0; i < toWrite.length; i += CHUNK) {
          const batch = toWrite.slice(i, i + CHUNK);
          const sbRes = await safeSupabaseSync(
            serverSupabase.from("students").upsert(batch, { onConflict: "id" }),
            "students.bulkUpsert"
          );
          if (!sbRes.ok) {
            supabaseSynced = false;
            warning = sbRes.error;
          }
        }
      }
      try {
        await bulkUpsertStudents(toWrite.map(mapSbStudentToClient));
      } catch (pgErr) {
        console.warn("PG students.bulkUpsert note:", pgErr?.message);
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
        supabaseSynced: true
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.delete("/api/students/:id", async (req, res) => {
    try {
      const studentId = req.params.id;
      const usernameParam = typeof req.query.username === "string" ? req.query.username.toLowerCase().trim() : "";
      const sbDelStudent = await safeSupabaseSync(serverSupabase.from("students").delete().eq("id", studentId), "students.delete");
      await Promise.all([
        safeSupabaseSync(serverSupabase.from("daily_logs").delete().eq("student_id", studentId), "daily_logs.deleteByStudent"),
        safeSupabaseSync(serverSupabase.from("exam_records").delete().eq("id", studentId), "exam_records.deleteByStudent"),
        safeSupabaseSync(serverSupabase.from("budaya_awards").delete().eq("student_id", studentId), "budaya_awards.deleteByStudent"),
        safeSupabaseSync(serverSupabase.from("budaya_violations").delete().eq("student_id", studentId), "budaya_violations.deleteByStudent"),
        safeSupabaseSync(serverSupabase.from("student_attendances").delete().eq("student_id", studentId), "student_attendances.deleteByStudent"),
        safeSupabaseSync(serverSupabase.from("report_overrides").delete().eq("id", studentId), "report_overrides.deleteByStudent"),
        safeSupabaseSync(serverSupabase.from("users").delete().eq("student_id", studentId), "users.deleteByStudent"),
        safeSupabaseSync(serverSupabase.from("users").delete().eq("uid", `usr-${studentId}`), "users.deleteByUid"),
        safeSupabaseSync(serverSupabase.from("users").delete().eq("uid", studentId), "users.deleteByRawId"),
        ...usernameParam ? [safeSupabaseSync(serverSupabase.from("users").delete().eq("username", usernameParam).eq("role", "murid"), "users.deleteByUsername")] : []
      ]);
      try {
        await deleteStudentById(studentId);
        await deleteUsersByStudentId(studentId);
        await deleteUserByUid(`usr-${studentId}`).catch(() => {
        });
        await deleteUserByUid(studentId).catch(() => {
        });
      } catch (pgErr) {
        console.warn("PG students.delete note:", pgErr?.message);
      }
      if (!sbDelStudent.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbDelStudent.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/daily-logs", async (req, res) => {
    try {
      const log = req.body || {};
      const logId = log.id || `${log.studentId}_${log.date}`;
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(log.updatedAt);
      const hasClientTs = parseTimestampMs(log.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow("daily_logs", "id", logId);
      const existingMs = existing ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt)) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbDailyLogToClient(existing);
        try {
          await upsertDailyLog({
            id: winnerClient.id,
            studentId: winnerClient.studentId,
            date: winnerClient.date,
            data: winnerClient,
            isBerhalangan: Boolean(winnerClient.isBerhalangan),
            isSubmitted: Boolean(winnerClient.isSubmitted),
            parentVerified: Boolean(winnerClient.parentVerified),
            teacherVerified: Boolean(winnerClient.teacherVerified),
            updatedAt: winnerClient.updatedAt
          });
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          record: winnerClient,
          resolvedRecord: winnerClient
        });
      }
      const normalizedLog = { ...log, id: logId, updatedAt: incomingIso };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("daily_logs").upsert({
          id: logId,
          student_id: log.studentId,
          date: log.date,
          data: normalizedLog,
          is_berhalangan: Boolean(log.isBerhalangan),
          is_submitted: Boolean(log.isSubmitted),
          parent_verified: Boolean(log.parentVerified),
          teacher_verified: Boolean(log.teacherVerified),
          updated_at: incomingIso
        }, { onConflict: "id" }),
        "daily_logs.upsert"
      );
      try {
        await upsertDailyLog({
          id: logId,
          studentId: log.studentId,
          date: log.date,
          data: normalizedLog,
          isBerhalangan: Boolean(log.isBerhalangan),
          isSubmitted: Boolean(log.isSubmitted),
          parentVerified: Boolean(log.parentVerified),
          teacherVerified: Boolean(log.teacherVerified),
          updatedAt: incomingIso
        });
      } catch (pgErr) {
        console.warn("PG daily_logs.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        record: normalizedLog,
        resolvedRecord: normalizedLog
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/daily-logs/bulk", async (req, res) => {
    try {
      const logs = Array.isArray(req.body?.logs) ? req.body.logs : [];
      const ids = logs.map((l) => l?.id || `${l?.studentId}_${l?.date}`).filter(Boolean);
      const existingMap = await fetchExistingSupabaseRowsByIds("daily_logs", "id", ids);
      const toWriteMapped = [];
      const toWriteSupabase = [];
      const conflicts = [];
      const resolvedRecords = [];
      for (const log of logs) {
        if (!log?.studentId || !log?.date) continue;
        const logId = log.id || `${log.studentId}_${log.date}`;
        const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(log.updatedAt);
        const hasClientTs = parseTimestampMs(log.updatedAt) > 0;
        const existing = existingMap.get(logId);
        const existingMs = existing ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt)) : 0;
        if (existing && hasClientTs && existingMs > incomingMs) {
          const winnerClient = mapSbDailyLogToClient(existing);
          conflicts.push({ id: logId, winner: "supabase", serverUpdatedAt: winnerClient.updatedAt, resolvedRecord: winnerClient });
          resolvedRecords.push(winnerClient);
          try {
            await upsertDailyLog({
              id: logId,
              studentId: winnerClient.studentId,
              date: winnerClient.date,
              data: winnerClient,
              isBerhalangan: Boolean(winnerClient.isBerhalangan),
              isSubmitted: Boolean(winnerClient.isSubmitted),
              parentVerified: Boolean(winnerClient.parentVerified),
              teacherVerified: Boolean(winnerClient.teacherVerified),
              updatedAt: winnerClient.updatedAt
            });
          } catch {
          }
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
            updatedAt: incomingIso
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
            updated_at: incomingIso
          });
          resolvedRecords.push(normalizedLog);
        }
      }
      let supabaseSynced = true;
      let warning;
      const CHUNK = 100;
      for (let i = 0; i < toWriteSupabase.length; i += CHUNK) {
        const chunk = toWriteSupabase.slice(i, i + CHUNK);
        const sbRes = await safeSupabaseSync(
          serverSupabase.from("daily_logs").upsert(chunk, { onConflict: "id" }),
          "daily_logs.bulkUpsert"
        );
        if (!sbRes.ok) {
          supabaseSynced = false;
          warning = sbRes.error;
        }
      }
      if (toWriteMapped.length > 0) {
        try {
          await bulkUpsertDailyLogs(toWriteMapped);
        } catch (pgErr) {
          console.warn("PG daily_logs.bulkUpsert note:", pgErr?.message);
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
        supabaseSynced: true
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  const mapTeacherToSupabase = (t, explicitIso) => ({
    id: t.id,
    kelas: t.kelas,
    jenjang: t.jenjang,
    name: t.name,
    nik: t.nik,
    phone: t.phone,
    username: t.username,
    created_at: explicitIso || resolveEffectiveWriteIso(t.updatedAt).iso
  });
  app.post("/api/teachers", async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow("homeroom_teachers", "id", incoming.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbTeacherToClient(existing);
        try {
          await upsertHomeroomTeacher(winnerClient);
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          teacher: winnerClient,
          resolvedRecord: winnerClient
        });
      }
      const sbRow = mapTeacherToSupabase(incoming, incomingIso);
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("homeroom_teachers").upsert(sbRow, { onConflict: "id" }),
        "teachers.upsert"
      );
      const resolved = mapSbTeacherToClient(sbRow);
      try {
        await upsertHomeroomTeacher({ ...resolved, createdAt: incomingIso });
      } catch (pgErr) {
        console.warn("PG teachers.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        teacher: resolved,
        resolvedRecord: resolved
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/teachers/bulk", async (req, res) => {
    try {
      const teacherList = Array.isArray(req.body?.teachers) ? req.body.teachers : [];
      const ids = teacherList.map((t) => t?.id).filter(Boolean);
      const existingMap = await fetchExistingSupabaseRowsByIds("homeroom_teachers", "id", ids);
      const toWrite = [];
      const conflicts = [];
      const resolvedRecords = [];
      for (const t of teacherList) {
        if (!t?.id) continue;
        const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(t.updatedAt);
        const hasClientTs = parseTimestampMs(t.updatedAt) > 0;
        const existing = existingMap.get(t.id);
        const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
        if (existing && hasClientTs && existingMs > incomingMs) {
          const winnerClient = mapSbTeacherToClient(existing);
          conflicts.push({ id: t.id, winner: "supabase", serverUpdatedAt: winnerClient.updatedAt, resolvedRecord: winnerClient });
          resolvedRecords.push(winnerClient);
          try {
            await upsertHomeroomTeacher(winnerClient);
          } catch {
          }
        } else {
          const sbRow = mapTeacherToSupabase(t, incomingIso);
          toWrite.push(sbRow);
          resolvedRecords.push(mapSbTeacherToClient(sbRow));
        }
      }
      let sbRes = { ok: true };
      if (toWrite.length > 0) {
        sbRes = await safeSupabaseSync(
          serverSupabase.from("homeroom_teachers").upsert(toWrite, { onConflict: "id" }),
          "teachers.bulkUpsert"
        );
      }
      try {
        await bulkUpsertHomeroomTeachers(toWrite.map((r) => ({ ...mapSbTeacherToClient(r), createdAt: r.created_at })));
      } catch (pgErr) {
        console.warn("PG teachers.bulkUpsert note:", pgErr?.message);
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
        supabaseSynced: true
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.delete("/api/teachers/:id", async (req, res) => {
    try {
      const teacherId = req.params.id;
      const usernameParam = typeof req.query.username === "string" ? req.query.username.toLowerCase().trim() : "";
      const sbDelTeacher = await safeSupabaseSync(
        serverSupabase.from("homeroom_teachers").delete().eq("id", teacherId),
        "teachers.delete"
      );
      await Promise.all([
        safeSupabaseSync(serverSupabase.from("users").delete().eq("uid", `usr-${teacherId}`), "users.deleteTeacherUsr"),
        safeSupabaseSync(serverSupabase.from("users").delete().eq("uid", teacherId), "users.deleteTeacherRaw"),
        ...usernameParam ? [safeSupabaseSync(serverSupabase.from("users").delete().eq("username", usernameParam).eq("role", "guru"), "users.deleteTeacherUsername")] : []
      ]);
      try {
        await deleteHomeroomTeacherById(teacherId);
        await deleteUserByUid(`usr-${teacherId}`).catch(() => {
        });
        await deleteUserByUid(teacherId).catch(() => {
        });
      } catch (pgErr) {
        console.warn("PG teachers.delete note:", pgErr?.message);
      }
      if (!sbDelTeacher.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbDelTeacher.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/settings", async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow("school_settings", "id", "main");
      const existingMs = existing ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt)) : 0;
      const unionDeletedIds = Array.from(
        /* @__PURE__ */ new Set([
          ...Array.isArray(existing?.data?.deletedStudentIds) ? existing.data.deletedStudentIds : [],
          ...Array.isArray(incoming.deletedStudentIds) ? incoming.deletedStudentIds : []
        ])
      );
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerSettings = {
          ...existing.data || {},
          deletedStudentIds: unionDeletedIds,
          updatedAt: maxTimestampIso(existing.updated_at, existing.data?.updatedAt)
        };
        if (unionDeletedIds.length > (existing.data?.deletedStudentIds?.length || 0)) {
          await safeSupabaseSync(
            serverSupabase.from("school_settings").upsert({
              id: "main",
              data: winnerSettings,
              updated_at: winnerSettings.updatedAt
            }, { onConflict: "id" }),
            "settings.tombstoneUnion"
          );
        }
        try {
          await saveSchoolSettingsRecord(winnerSettings);
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerSettings.updatedAt,
          clientUpdatedAt: incomingIso,
          saved: winnerSettings,
          resolvedRecord: winnerSettings
        });
      }
      const nextSettings = {
        ...incoming,
        deletedStudentIds: unionDeletedIds,
        updatedAt: incomingIso
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("school_settings").upsert({
          id: "main",
          data: nextSettings,
          updated_at: incomingIso
        }, { onConflict: "id" }),
        "settings.upsert"
      );
      try {
        await saveSchoolSettingsRecord(nextSettings);
      } catch (pgErr) {
        console.warn("PG settings.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        saved: nextSettings,
        resolvedRecord: nextSettings
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/exam-records", async (req, res) => {
    try {
      const rec = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(rec.updatedAt);
      const hasClientTs = parseTimestampMs(rec.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow("exam_records", "id", rec.studentId);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.evaluated_at) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbExamToClient(existing);
        try {
          await saveExamRecord(winnerClient);
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          saved: winnerClient,
          resolvedRecord: winnerClient
        });
      }
      const sbRow = {
        id: rec.studentId,
        evaluator_name: rec.evaluatorName,
        evaluated_at: String(rec.evaluatedAt),
        indicators: rec.indicators || {},
        general_feedback: rec.generalFeedback || "",
        updated_at: incomingIso
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("exam_records").upsert(sbRow, { onConflict: "id" }),
        "exam_records.upsert"
      );
      const resolved = mapSbExamToClient(sbRow);
      try {
        await saveExamRecord({
          id: rec.studentId,
          evaluatorName: rec.evaluatorName,
          evaluatedAt: rec.evaluatedAt,
          indicators: rec.indicators,
          generalFeedback: rec.generalFeedback || "",
          updatedAt: incomingIso
        });
      } catch (pgErr) {
        console.warn("PG exam_records.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        saved: resolved,
        resolvedRecord: resolved
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/budaya/awards", async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow("budaya_awards", "id", incoming.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbAwardToClient(existing);
        try {
          await upsertBudayaAward(winnerClient);
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          award: winnerClient,
          resolvedRecord: winnerClient
        });
      }
      const sbRow = {
        id: incoming.id,
        student_id: incoming.studentId,
        date: incoming.date,
        semester: incoming.semester || null,
        jenis_lomba: incoming.jenisLomba || "Lomba",
        juara: incoming.juara || "Juara 1",
        tingkat: incoming.tingkat || "Sekolah",
        kategori_penyelenggara: incoming.kategoriPenyelenggara || null,
        deskripsi_raport: incoming.deskripsiRaport || "",
        certificate_data_url: incoming.certificateDataUrl || null,
        certificate_file_name: incoming.certificateFileName || null,
        created_by: incoming.createdBy || "Admin",
        created_at: incomingIso
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("budaya_awards").upsert(sbRow, { onConflict: "id" }),
        "budaya_awards.upsert"
      );
      const resolved = mapSbAwardToClient(sbRow);
      try {
        await upsertBudayaAward({ ...resolved, createdAt: incomingIso });
      } catch (pgErr) {
        console.warn("PG budaya_awards.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        award: resolved,
        resolvedRecord: resolved
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.delete("/api/budaya/awards/:id", async (req, res) => {
    try {
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("budaya_awards").delete().eq("id", req.params.id),
        "budaya_awards.delete"
      );
      try {
        await deleteBudayaAwardById(req.params.id);
      } catch (pgErr) {
        console.warn("PG budaya_awards.delete note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/budaya/violations", async (req, res) => {
    try {
      const v = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(v.updatedAt);
      const hasClientTs = parseTimestampMs(v.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow("budaya_violations", "id", v.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbViolationToClient(existing);
        try {
          await upsertBudayaViolation(winnerClient);
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          violation: winnerClient,
          resolvedRecord: winnerClient
        });
      }
      const cleanPayload = {
        id: v.id,
        student_id: v.studentId,
        date: v.date,
        semester: v.semester || null,
        riwayat_tanggal: Array.isArray(v.riwayatTanggal) ? v.riwayatTanggal : [],
        kode: v.kode || "B1",
        deskripsi: v.deskripsi || "Catatan Pelanggaran",
        tingkatan: v.tingkatan || "Ringan",
        kategori_label: v.kategoriLabel || "Kedisiplinan",
        jumlah_kali: Number(v.jumlahKali || 1),
        catatan_tindak_lanjut: v.catatanTindakLanjut || null,
        created_by: v.createdBy || "System",
        created_at: incomingIso
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("budaya_violations").upsert(cleanPayload, { onConflict: "id" }),
        "budaya_violations.upsert"
      );
      const resolved = mapSbViolationToClient(cleanPayload);
      try {
        await upsertBudayaViolation({ ...resolved, createdAt: incomingIso });
      } catch (pgErr) {
        console.warn("PG budaya_violations.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        violation: resolved,
        resolvedRecord: resolved
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.delete("/api/budaya/violations/:id", async (req, res) => {
    try {
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("budaya_violations").delete().eq("id", req.params.id),
        "budaya_violations.delete"
      );
      try {
        await deleteBudayaViolationById(req.params.id);
      } catch (pgErr) {
        console.warn("PG budaya_violations.delete note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/calendar", async (req, res) => {
    try {
      const incoming = req.body || {};
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(incoming.updatedAt);
      const hasClientTs = parseTimestampMs(incoming.updatedAt) > 0;
      const existing = await fetchExistingSupabaseRow("calendar_events", "id", incoming.id);
      const existingMs = existing ? parseTimestampMs(existing.updated_at || existing.created_at) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerClient = mapSbCalendarToClient(existing);
        try {
          await upsertCalendarEvent(winnerClient);
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerClient.updatedAt,
          clientUpdatedAt: incomingIso,
          event: winnerClient,
          resolvedRecord: winnerClient
        });
      }
      const sbRow = {
        id: incoming.id,
        title: incoming.title || "Kegiatan Sekolah",
        date: incoming.date,
        start_time: incoming.startTime || "07:00",
        end_time: incoming.endTime || null,
        category: incoming.category || "Agenda Sekolah",
        location: incoming.location || "SMP Islam Al Azhar 21 Sukoharjo",
        description: incoming.description || "",
        created_at: incomingIso
      };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("calendar_events").upsert(sbRow, { onConflict: "id" }),
        "calendar_events.upsert"
      );
      const resolved = mapSbCalendarToClient(sbRow);
      try {
        await upsertCalendarEvent({ ...resolved, createdAt: incomingIso });
      } catch (pgErr) {
        console.warn("PG calendar_events.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        event: resolved,
        resolvedRecord: resolved
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.delete("/api/calendar/:id", async (req, res) => {
    try {
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("calendar_events").delete().eq("id", req.params.id),
        "calendar_events.delete"
      );
      try {
        await deleteCalendarEventById(req.params.id);
      } catch (pgErr) {
        console.warn("PG calendar_events.delete note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/attendance", async (req, res) => {
    try {
      const body = req.body || {};
      const studentId = body.studentId || "";
      const date = body.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(body.updatedAt);
      const hasClientTs = parseTimestampMs(body.updatedAt) > 0;
      const sessionRows = [];
      const sessionPairs = [
        ["KEDATANGAN", body.kedatangan],
        ["SHOLAT_DZUHUR", body.sholatDzuhur],
        ["SHOLAT_ASHAR", body.sholatAshar],
        ["KEPULANGAN", body.kepulangan]
      ];
      for (const [sessionName, detail] of sessionPairs) {
        if (detail) {
          sessionRows.push({
            id: `${studentId}_${date}__${sessionName}`,
            studentId,
            date,
            session: sessionName,
            status: detail.status || "Hadir",
            method: detail.method || "MANUAL",
            time: detail.time || "07:00",
            verifiedBy: JSON.stringify({
              deviceCode: detail.deviceCode || "System",
              updatedAt: incomingIso,
              ...detail.lokasi ? { lokasi: detail.lokasi } : {},
              ...body.catatan ? { catatan: body.catatan } : {},
              ...detail.waNotifSent !== void 0 ? { waNotifSent: detail.waNotifSent } : {},
              ...detail.waNotifSentAt ? { waNotifSentAt: detail.waNotifSentAt } : {},
              ...detail.waParentPhone ? { waParentPhone: detail.waParentPhone } : {}
            }),
            createdAt: incomingIso
          });
        }
      }
      if (sessionRows.length === 0) {
        const cleanSession = body.session || "KEDATANGAN";
        sessionRows.push({
          id: `${studentId}_${date}__${cleanSession}`,
          studentId,
          date,
          session: cleanSession,
          status: body.status || "Hadir",
          method: body.method || "MANUAL",
          time: body.time || "07:00",
          verifiedBy: JSON.stringify({
            deviceCode: body.verifiedBy || "System",
            updatedAt: incomingIso,
            ...body.catatan ? { catatan: body.catatan } : {}
          }),
          createdAt: incomingIso
        });
      }
      const basePrefix = `${studentId}_${date}__`;
      const { data: existingSessionsData } = await serverSupabase.from("student_attendances").select("*").like("id", `${basePrefix}%`);
      const existingSessionMap = /* @__PURE__ */ new Map();
      if (Array.isArray(existingSessionsData)) {
        for (const r of existingSessionsData) {
          if (r?.id) existingSessionMap.set(r.id, r);
        }
      }
      const toWriteRows = [];
      let hadConflictSupabaseWinner = false;
      const finalCombinedMap = new Map(existingSessionMap);
      for (const row of sessionRows) {
        const existingRow = existingSessionMap.get(row.id);
        const existingMeta = existingRow ? parseAttendanceVerifiedMeta(existingRow.verified_by) : null;
        const existingMs = existingRow ? Math.max(parseTimestampMs(existingMeta?.updatedAt), parseTimestampMs(existingRow.created_at)) : 0;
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
            created_at: row.createdAt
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
          created_at: row.createdAt
        }));
        const sbRes = await safeSupabaseSync(
          serverSupabase.from("student_attendances").upsert(sbPayload, { onConflict: "id" }),
          "student_attendances.upsert"
        );
        for (const row of toWriteRows) {
          try {
            await upsertAttendance(row);
          } catch (pgErr) {
            console.warn("PG student_attendances.upsert note:", pgErr?.message);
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
        winner: hadConflictSupabaseWinner ? "supabase" : "client",
        serverUpdatedAt: resolvedRecord?.updatedAt || incomingIso,
        resolvedRecord
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.delete("/api/attendance/:id", async (req, res) => {
    try {
      const id = req.params.id;
      const [sbExact, sbPrefixed] = await Promise.all([
        safeSupabaseSync(serverSupabase.from("student_attendances").delete().eq("id", id), "student_attendances.deleteExact"),
        safeSupabaseSync(serverSupabase.from("student_attendances").delete().like("id", `${id}__%`), "student_attendances.deleteSessions")
      ]);
      try {
        await deleteAttendanceById(id);
        for (const sess of ["KEDATANGAN", "SHOLAT_DZUHUR", "SHOLAT_ASHAR", "KEPULANGAN", "HARIAN"]) {
          await deleteAttendanceById(`${id}__${sess}`);
        }
      } catch (pgErr) {
        console.warn("PG student_attendances.delete note:", pgErr?.message);
      }
      if (!sbExact.ok && !sbPrefixed.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbExact.error || sbPrefixed.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/report-overrides", async (req, res) => {
    try {
      const { studentId, data, updatedAt } = req.body || {};
      const rawTs = updatedAt || data?.updatedAt;
      const { iso: incomingIso, ms: incomingMs } = resolveEffectiveWriteIso(rawTs);
      const hasClientTs = parseTimestampMs(rawTs) > 0;
      const existing = await fetchExistingSupabaseRow("report_overrides", "id", studentId);
      const existingMs = existing ? Math.max(parseTimestampMs(existing.updated_at), parseTimestampMs(existing.data?.updatedAt)) : 0;
      if (existing && hasClientTs && existingMs > incomingMs) {
        const winnerData = {
          ...existing.data || {},
          updatedAt: maxTimestampIso(existing.updated_at, existing.data?.updatedAt)
        };
        try {
          await saveReportOverrideRecord(studentId, winnerData);
        } catch {
        }
        return res.json({
          success: true,
          supabaseSynced: true,
          conflictResolved: true,
          winner: "supabase",
          serverUpdatedAt: winnerData.updatedAt,
          clientUpdatedAt: incomingIso,
          saved: winnerData,
          resolvedRecord: winnerData
        });
      }
      const nextData = { ...data || {}, updatedAt: incomingIso };
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("report_overrides").upsert({
          id: studentId,
          data: nextData,
          updated_at: incomingIso
        }, { onConflict: "id" }),
        "report_overrides.upsert"
      );
      try {
        await saveReportOverrideRecord(studentId, nextData);
      } catch (pgErr) {
        console.warn("PG report_overrides.upsert note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({
        success: true,
        supabaseSynced: true,
        conflictResolved: false,
        winner: "client",
        serverUpdatedAt: incomingIso,
        saved: nextData,
        resolvedRecord: nextData
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/operational/reset", async (req, res) => {
    try {
      const {
        clearDailyLogs,
        clearExams,
        clearAttendance,
        clearViolations,
        clearAwards,
        resetEpoch,
        resetBy
      } = req.body || {};
      const tasks = [];
      if (clearDailyLogs) {
        tasks.push(safeSupabaseSync(serverSupabase.from("daily_logs").delete().not("id", "is", null), "reset.daily_logs"));
      }
      if (clearExams) {
        tasks.push(safeSupabaseSync(serverSupabase.from("exam_records").delete().not("id", "is", null), "reset.exam_records"));
      }
      if (clearAttendance) {
        tasks.push(safeSupabaseSync(serverSupabase.from("student_attendances").delete().not("id", "is", null), "reset.student_attendances"));
      }
      if (clearViolations) {
        tasks.push(safeSupabaseSync(serverSupabase.from("budaya_violations").delete().not("id", "is", null), "reset.budaya_violations"));
      }
      if (clearAwards) {
        tasks.push(safeSupabaseSync(serverSupabase.from("budaya_awards").delete().not("id", "is", null), "reset.budaya_awards"));
      }
      const results = await Promise.all(tasks);
      const failed = results.find((r) => !r.ok);
      if (resetEpoch) {
        try {
          const { data: existingSettings } = await serverSupabase.from("school_settings").select("*").eq("id", "main").limit(1);
          const existingData = Array.isArray(existingSettings) && existingSettings[0]?.data ? existingSettings[0].data : {};
          const nowIso = (/* @__PURE__ */ new Date()).toISOString();
          const nextSettingsData = {
            ...existingData,
            lastOperationalResetEpoch: resetEpoch,
            lastOperationalResetAt: nowIso,
            lastOperationalResetBy: resetBy || "Administrator",
            updatedAt: nowIso
          };
          await safeSupabaseSync(
            serverSupabase.from("school_settings").upsert({
              id: "main",
              data: nextSettingsData,
              updated_at: nowIso
            }, { onConflict: "id" }),
            "reset.school_settings"
          );
          await saveSchoolSettingsRecord(nextSettingsData).catch(() => {
          });
        } catch (settingsErr) {
          console.warn("Reset settings epoch note:", settingsErr);
        }
      }
      await resetOperationalTables({
        clearDailyLogs: Boolean(clearDailyLogs),
        clearExams: Boolean(clearExams),
        clearAttendance: Boolean(clearAttendance),
        clearViolations: Boolean(clearViolations),
        clearAwards: Boolean(clearAwards)
      });
      if (failed) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: failed.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/master/reset", async (req, res) => {
    try {
      const resetEpoch = Number(req.body?.resetEpoch) || Date.now();
      const resetBy = typeof req.body?.resetBy === "string" && req.body.resetBy.trim() ? req.body.resetBy.trim() : "Administrator";
      const deleteTasks = [
        safeSupabaseSync(serverSupabase.from("daily_logs").delete().not("id", "is", null), "fullreset.daily_logs"),
        safeSupabaseSync(serverSupabase.from("exam_records").delete().not("id", "is", null), "fullreset.exam_records"),
        safeSupabaseSync(serverSupabase.from("student_attendances").delete().not("id", "is", null), "fullreset.student_attendances"),
        safeSupabaseSync(serverSupabase.from("budaya_violations").delete().not("id", "is", null), "fullreset.budaya_violations"),
        safeSupabaseSync(serverSupabase.from("budaya_awards").delete().not("id", "is", null), "fullreset.budaya_awards"),
        safeSupabaseSync(serverSupabase.from("calendar_events").delete().not("id", "is", null), "fullreset.calendar_events"),
        safeSupabaseSync(serverSupabase.from("report_overrides").delete().not("id", "is", null), "fullreset.report_overrides"),
        safeSupabaseSync(serverSupabase.from("students").delete().not("id", "is", null), "fullreset.students"),
        safeSupabaseSync(serverSupabase.from("homeroom_teachers").delete().not("id", "is", null), "fullreset.homeroom_teachers"),
        safeSupabaseSync(
          serverSupabase.from("users").delete().neq("role", "admin").neq("uid", "usr-admin-1"),
          "fullreset.users_non_admin"
        )
      ];
      const results = await Promise.all(deleteTasks);
      const failed = results.find((r) => !r.ok);
      try {
        const { data: existingSettings } = await serverSupabase.from("school_settings").select("*").eq("id", "main").limit(1);
        const existingData = Array.isArray(existingSettings) && existingSettings[0]?.data ? existingSettings[0].data : {};
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        const nextSettingsData = {
          ...existingData,
          deletedStudentIds: [],
          lastOperationalResetEpoch: resetEpoch,
          lastOperationalResetAt: nowIso,
          lastOperationalResetBy: resetBy,
          lastFullResetEpoch: resetEpoch,
          updatedAt: nowIso
        };
        await safeSupabaseSync(
          serverSupabase.from("school_settings").upsert({
            id: "main",
            data: nextSettingsData,
            updated_at: nowIso
          }, { onConflict: "id" }),
          "fullreset.school_settings"
        );
        await saveSchoolSettingsRecord(nextSettingsData).catch(() => {
        });
      } catch (settingsErr) {
        console.warn("Full reset settings note:", settingsErr);
      }
      await resetAllMasterAndOperationalTables().catch(() => {
      });
      if (failed) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: failed.error });
      }
      res.json({ success: true, supabaseSynced: true, resetEpoch });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.post("/api/users/sync", async (req, res) => {
    try {
      const userList = Array.isArray(req.body?.users) ? req.body.users : [];
      const uids = userList.map((u) => u?.id || u?.uid || u?.username ? String(u.uid || u.id || `usr-${u.username}`) : "").filter(Boolean);
      const existingUsersMap = await fetchExistingSupabaseRowsByIds("users", "uid", uids);
      const supabaseUsers = [];
      const seenUsernames = /* @__PURE__ */ new Set();
      const syncedUsers = [];
      const conflicts = [];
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
            winner: "supabase",
            serverUpdatedAt: winnerClient.updatedAt,
            resolvedRecord: winnerClient
          });
          syncedUsers.push(winnerClient);
          try {
            await upsertUserRecord(winnerClient);
          } catch {
          }
          continue;
        }
        let rawUsername = (u.username || `user_${safeUid.slice(-6)}`).toLowerCase().trim();
        if (!rawUsername) rawUsername = `user_${safeUid.slice(-6)}`;
        let safeUsername = rawUsername;
        if (seenUsernames.has(safeUsername)) {
          safeUsername = `${rawUsername}_${safeUid.replace(/[^a-zA-Z0-9]/g, "").slice(-4) || "dup"}`;
        }
        seenUsernames.add(safeUsername);
        const safeEmail = u.email || `${safeUsername}@smpalazhar21.sch.id`;
        const safeName = u.name || safeUsername;
        const safeRole = u.role || "murid";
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
          updated_at: incomingIso
        };
        supabaseUsers.push(sbRow);
        try {
          await upsertUserRecord({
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
            updatedAt: incomingIso
          });
        } catch (pgErr) {
          console.warn("PG users.upsert note:", pgErr?.message);
        }
        syncedUsers.push(mapDbUserToClient(sbRow));
      }
      let supabaseSynced = true;
      let warning;
      if (supabaseUsers.length > 0) {
        const CHUNK = 150;
        for (let i = 0; i < supabaseUsers.length; i += CHUNK) {
          const chunk = supabaseUsers.slice(i, i + CHUNK);
          const batchRes = await safeSupabaseSync(
            serverSupabase.from("users").upsert(chunk, { onConflict: "uid" }),
            "users.upsert"
          );
          if (!batchRes.ok) {
            for (const row of chunk) {
              const rowRes = await safeSupabaseSync(
                serverSupabase.from("users").upsert(row, { onConflict: "uid" }),
                `users.upsert(${row.uid})`
              );
              if (!rowRes.ok) {
                const suffix = String(row.uid).replace(/[^a-zA-Z0-9]/g, "").slice(-4) || "dup";
                const retryRow = {
                  ...row,
                  username: `${row.username}_${suffix}`,
                  email: `${row.username}_${suffix}@smpalazhar21.sch.id`
                };
                const retryRes = await safeSupabaseSync(
                  serverSupabase.from("users").upsert(retryRow, { onConflict: "uid" }),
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
          error: warning
        });
      }
      res.json({
        success: true,
        count: supabaseUsers.length,
        conflictCount: conflicts.length,
        conflicts,
        users: syncedUsers,
        resolvedRecords: syncedUsers,
        supabaseSynced: true
      });
    } catch (error) {
      console.warn("/api/users/sync note:", error.message);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.delete("/api/users/:uid", async (req, res) => {
    try {
      const uid = req.params.uid;
      const usernameParam = typeof req.query.username === "string" ? req.query.username.toLowerCase().trim() : "";
      const sbRes = await safeSupabaseSync(
        serverSupabase.from("users").delete().eq("uid", uid),
        "users.delete"
      );
      if (usernameParam) {
        await safeSupabaseSync(
          serverSupabase.from("users").delete().eq("username", usernameParam),
          "users.deleteByUsername"
        );
      }
      try {
        await deleteUserByUid(uid);
      } catch (pgErr) {
        console.warn("PG users.delete note:", pgErr?.message);
      }
      if (!sbRes.ok) {
        return res.status(500).json({ success: false, supabaseSynced: false, error: sbRes.error });
      }
      res.json({ success: true, supabaseSynced: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });
  app.all("/api/*", (req, res) => {
    res.status(404).json({
      success: false,
      error: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan di server.`
    });
  });
  if (!isVercelRuntime) {
    if (!isProd) {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
    } else {
      app.use(express.static(path.resolve(__dirname, "dist")));
      app.get("*", (req, res) => {
        res.sendFile(path.resolve(__dirname, "dist", "index.html"));
      });
    }
  }
  return app;
}
var cachedAppPromise = null;
function getServerApp() {
  if (!cachedAppPromise) {
    cachedAppPromise = createServerApp().catch((err) => {
      cachedAppPromise = null;
      throw err;
    });
  }
  return cachedAppPromise;
}
var isVercelEnv = Boolean(process.env.VERCEL || process.env.NOW_REGION);
if (!isVercelEnv) {
  getServerApp().then((app) => {
    const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3e3;
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server listening on http://0.0.0.0:${PORT} (PostgreSQL Cloud SQL backend)`);
    });
  }).catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

// scripts/vercel-api.ts
async function handler(req, res) {
  try {
    const rawUrl = typeof req.url === "string" ? req.url : "/";
    if (rawUrl.includes("__api_path=")) {
      const parsed = new URL(rawUrl, "http://localhost");
      const apiPath = parsed.searchParams.get("__api_path") || "";
      parsed.searchParams.delete("__api_path");
      const remainingSearch = parsed.searchParams.toString();
      const normalizedPath = apiPath.replace(/^\/+/, "");
      req.url = `/api/${normalizedPath}${remainingSearch ? `?${remainingSearch}` : ""}`;
    }
    const app = await getServerApp();
    return app(req, res);
  } catch (err) {
    console.error("Vercel API handler error:", err);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: err?.message || "Internal Server Error"
      });
    }
  }
}
export {
  handler as default
};
