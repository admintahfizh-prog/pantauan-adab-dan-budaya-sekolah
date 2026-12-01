import {
  FirestoreBootstrapData,
  SyncTransportMode,
  SyncWriteResult,
  BulkSyncWriteResult,
  fetchBootstrapFromFirestore,
  getLastSyncTransportState,
  syncDailyLogToFirestore,
  bulkSyncDailyLogsToFirestore,
  syncStudentToFirestore,
  bulkSyncStudentsToFirestore,
  deleteStudentFromFirestore,
  syncTeacherToFirestore,
  bulkSyncTeachersToFirestore,
  deleteTeacherFromFirestore,
  syncSettingsToFirestore,
  syncExamRecordToFirestore,
  syncAwardToFirestore,
  deleteAwardFromFirestore,
  syncViolationToFirestore,
  deleteViolationFromFirestore,
  syncCalendarToFirestore,
  deleteCalendarFromFirestore,
  syncAttendanceToFirestore,
  deleteAttendanceFromFirestore,
  syncReportOverrideToFirestore,
  syncUsersBatchToFirestore,
  deleteUserFromFirestore,
  resetOperationalInFirestore,
  resetAllMasterInFirestore,
} from './firebaseSync.ts';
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

// Adapter kompatibilitas: seluruh panggilan sync diarahkan 100% ke Cloud Firebase Firestore (Supabase dinonaktifkan).

export type PostgresBootstrapData = FirestoreBootstrapData;
export type { SyncTransportMode, SyncWriteResult, BulkSyncWriteResult };
export { getLastSyncTransportState };

export const fetchBootstrapFromPostgres = fetchBootstrapFromFirestore;

export const syncDailyLogLww = syncDailyLogToFirestore;
export async function syncDailyLogToPostgres(log: DailyLog): Promise<boolean> {
  return (await syncDailyLogToFirestore(log)).ok;
}
export const bulkSyncDailyLogsLww = bulkSyncDailyLogsToFirestore;
export async function bulkSyncDailyLogsToPostgres(logs: DailyLog[]): Promise<boolean> {
  return (await bulkSyncDailyLogsToFirestore(logs)).ok;
}

export const syncStudentLww = syncStudentToFirestore;
export async function syncStudentToPostgres(student: StudentProfile): Promise<boolean> {
  return (await syncStudentToFirestore(student)).ok;
}
export const bulkSyncStudentsLww = bulkSyncStudentsToFirestore;
export async function bulkSyncStudentsToPostgres(students: StudentProfile[]): Promise<boolean> {
  return (await bulkSyncStudentsToFirestore(students)).ok;
}
export const deleteStudentFromPostgres = deleteStudentFromFirestore;

export const syncTeacherLww = syncTeacherToFirestore;
export async function syncTeacherToPostgres(teacher: HomeroomTeacher): Promise<boolean> {
  return (await syncTeacherToFirestore(teacher)).ok;
}
export const bulkSyncTeachersLww = bulkSyncTeachersToFirestore;
export async function bulkSyncTeachersToPostgres(teachers: HomeroomTeacher[]): Promise<boolean> {
  return (await bulkSyncTeachersToFirestore(teachers)).ok;
}
export const deleteTeacherFromPostgres = deleteTeacherFromFirestore;

export const syncSettingsLww = syncSettingsToFirestore;
export async function syncSettingsToPostgres(settings: SchoolSettings): Promise<boolean> {
  return (await syncSettingsToFirestore(settings)).ok;
}

export const syncExamRecordLww = syncExamRecordToFirestore;
export async function syncExamRecordToPostgres(record: StudentExamRecord): Promise<boolean> {
  return (await syncExamRecordToFirestore(record)).ok;
}

export const syncAwardLww = syncAwardToFirestore;
export async function syncAwardToPostgres(award: BudayaAwardRecord): Promise<boolean> {
  return (await syncAwardToFirestore(award)).ok;
}
export const deleteAwardFromPostgres = deleteAwardFromFirestore;

export const syncViolationLww = syncViolationToFirestore;
export async function syncViolationToPostgres(violation: BudayaViolationRecord): Promise<boolean> {
  return (await syncViolationToFirestore(violation)).ok;
}
export const deleteViolationFromPostgres = deleteViolationFromFirestore;

export const syncCalendarLww = syncCalendarToFirestore;
export async function syncCalendarToPostgres(event: CalendarEvent): Promise<boolean> {
  return (await syncCalendarToFirestore(event)).ok;
}
export const deleteCalendarFromPostgres = deleteCalendarFromFirestore;

export const resetOperationalPostgres = resetOperationalInFirestore;
export const resetAllMasterPostgres = resetAllMasterInFirestore;

export const syncAttendanceLww = syncAttendanceToFirestore;
export async function syncAttendanceToPostgres(att: StudentAttendanceRecord): Promise<boolean> {
  return (await syncAttendanceToFirestore(att)).ok;
}
export const deleteAttendanceFromPostgres = deleteAttendanceFromFirestore;

export async function syncReportOverrideLww(
  studentId: string,
  data: StudentReportOverride | any
): Promise<SyncWriteResult<StudentReportOverride>> {
  return syncReportOverrideToFirestore(studentId, data);
}
export async function syncReportOverrideToPostgres(studentId: string, data: any): Promise<boolean> {
  return (await syncReportOverrideToFirestore(studentId, data)).ok;
}

export const syncUsersLww = syncUsersBatchToFirestore;
export async function syncUsersToPostgres(userAccounts: UserAccount[]): Promise<boolean> {
  return (await syncUsersBatchToFirestore(userAccounts)).ok;
}
export async function deleteUserFromPostgres(uid: string, _username?: string): Promise<boolean> {
  return deleteUserFromFirestore(uid);
}
