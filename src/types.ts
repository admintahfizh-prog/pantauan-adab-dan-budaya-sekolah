export enum UserRole {
  ADMIN = 'admin',
  GURU = 'guru',
  MURID = 'murid',
  TIM_BUDAYA = 'tim_budaya',
}

export interface StudentProfile {
  id: string;
  name: string;
  nis: string;
  nisn: string;
  kelas: string;
  term: string;
  parentName: string;
  parentPhone: string;
  username: string;
  halaqah?: string;
  musyrifTahfizh?: string;
  targetJuz?: string;
  capaianJuz?: string;
  surahTerakhirTahfizh?: string;
  predikatTahfizh?: 'A' | 'B' | 'C' | 'Mumtaz' | 'Jayyid Jiddan' | 'Jayyid';
  updatedAt?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  password?: string;
  role: UserRole;
  studentId?: string; // Linked student for murid/parent role
  nis?: string;
  nisn?: string;
  kelas?: string;
  kelasDiampu?: string; // Class managed by teacher / student class
  term?: string;
  parentName?: string; // nama_ortu
  parentPhone?: string; // no_hp
  halaqah?: string; // Optional Halaqah / Kelompok Tahfizh
  phone?: string;
  nik?: string;
  jabatan?: string;
  updatedAt?: string;
}

export type PrayerMode =
  | 'Berjamaah Masjid'
  | 'Berjamaah Sekolah'
  | 'Berjamaah Rumah'
  | 'Munfarid';

export interface PrayerStatus {
  done: boolean;
  time: string; // e.g., "04:25" (Subuh wajib keterangan jam)
  mode: PrayerMode;
  onTime: boolean;
}

export interface DailyLog {
  id: string; // `${studentId}_${date}`
  studentId: string;
  date: string; // YYYY-MM-DD
  sholatWajib: {
    subuh: PrayerStatus;
    dzuhur: PrayerStatus;
    ashar: PrayerStatus;
    maghrib: PrayerStatus;
    isya: PrayerStatus;
  };
  dhuha: {
    done: boolean;
    rakaat: number;
    time: string;
  };
  dzikirDoa: {
    done: boolean;
    subuh: boolean;
    dzuhur: boolean;
    ashar: boolean;
    maghrib: boolean;
    isya: boolean;
    catatan: string;
  };
  tilawah: {
    done: boolean;
    surah: string;
    ayatTerakhir: string;
    jmlHalaman: number;
    jenisSetoran?: 'Tilawah Harian' | 'Ziyadah Hafalan' | 'Murajaah Hafalan';
    juz?: number;
    catatanTajwid?: string;
  };
  puasaSunnah: {
    done: boolean;
    jenis:
      | 'Tidak Puasa'
      | 'Puasa Senin'
      | 'Puasa Kamis'
      | 'Puasa Ayyamul Bidh'
      | 'Puasa Daud'
      | 'Puasa Sunnah Lainnya';
  };
  belajarMandiri: {
    done: boolean;
    jamBangunPagi?: string; // e.g., "04:15"
    jamTidurCepat?: string; // e.g., "21:00"
    durasiMenit: number;
    materi: string;
  };
  tugasAdab: {
    done: boolean;
    judulTugas: string;
    deskripsi: string;
    photoDataUrl?: string;
    photoFileName?: string;
    uploadedAt?: string;
  };
  isBerhalangan?: boolean; // Keterangan berhalangan bagi anak/siswi yang sedang haid (udzur syar'i)
  berhalanganNote?: string; // e.g. "Haid hari ke-1", "Haid hari ke-2", dll
  isSubmitted?: boolean; // Konfirmasi resmi sudah mengisi checklist harian
  submittedAt?: string; // Waktu pengiriman checklist (e.g. "20:15 WIB")
  submittedBy?: string; // Nama pengirim (siswa atau wali murid)
  parentVerified: boolean;
  parentVerifiedBy?: string;
  parentVerifiedAt?: string;
  teacherVerified: boolean;
  teacherVerifiedBy?: string;
  teacherNote?: string;
  updatedAt: string;
  synced: boolean;
}

export interface ExamIndicator {
  id: string;
  category: 'Gerakan Sholat' | 'Bacaan Sholat' | 'Dzikir Ba\'da Sholat' | 'Doa Setelah Sholat';
  name: string;
  arabic: string;
  latin: string;
  translation: string;
  score: number; // 0 - 100
  predicate: 'A' | 'B' | 'C' | 'D';
  note: string;
}

export interface StudentExamRecord {
  studentId: string;
  evaluatorName: string;
  evaluatedAt: string;
  indicators: ExamIndicator[];
  generalFeedback: string;
  updatedAt?: string;
}

export type AdabGrade = 'A' | 'B' | 'C' | '';

export interface AdabReportRow {
  no: number;
  key:
    | 'shalatWajib'
    | 'shalatDhuha'
    | 'tilawah'
    | 'dzikirDoa'
    | 'puasaSunah'
    | 'belajarMandiri'
    | 'tugasAdab';
  adab: string;
  monthlyCount: number; // X value (0 - 30)
  nilai: AdabGrade;
  deskripsi: string;
}

export interface PraktikIbadahReportItem {
  key: 'shalat' | 'dzikirDoa' | 'doaHarian';
  label: string;
  angka: string;
  huruf: string;
}

export interface StudentReportOverride {
  studentId: string;
  useManualOverride: boolean;
  rows: Record<
    string,
    {
      nilai: AdabGrade;
      deskripsi: string;
      monthlyCount?: number;
    }
  >;
  useManualPraktikIbadah?: boolean;
  praktikIbadah?: Record<
    'shalat' | 'dzikirDoa' | 'doaHarian',
    {
      angka: string;
      huruf: string;
    }
  >;
  updatedAt?: string;
}

export type ReportBorderStyle =
  | 'classic-double'
  | 'ornate-islamic'
  | 'emerald-gold'
  | 'royal-blue'
  | 'custom-image';

export interface SchoolSettings {
  schoolName: string;
  semester: string;
  tahunPelajaran: string;
  defaultTerm: string;
  reportPlaceDate: string;
  principalName: string;
  principalNik: string;
  coordinatorName: string;
  coordinatorNik: string;
  budayaCoordinatorName?: string;
  budayaCoordinatorNik?: string;
  logoAlAzharUrl?: string;
  logoYayasanUrl?: string;
  bismillahImageUrl?: string;
  bismillahText?: string;
  reportBorderImageUrl?: string;
  reportBorderStyle?: ReportBorderStyle;
  principalSignatureUrl?: string;
  coordinatorSignatureUrl?: string;
  budayaCoordinatorSignatureUrl?: string;
  homeroomTeachersList?: HomeroomTeacher[];
  studentsList?: StudentProfile[];
  deletedStudentIds?: string[];
  lastOperationalResetEpoch?: number;
  lastOperationalResetAt?: string;
  lastOperationalResetBy?: string;
  lastFullResetEpoch?: number;
  updatedAt?: string;
}

export type AwardLevel =
  | 'Sekolah'
  | 'Kecamatan'
  | 'Kabupaten/Kota'
  | 'Provinsi'
  | 'YPI Al Azhar Se-Indonesia'
  | 'Nasional'
  | 'Internasional';

export interface BudayaAwardRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  semester?: string; // e.g., '1 (Satu)' | '2 (Dua)'
  jenisLomba: string; // Jenis lomba / penghargaan budaya sekolah
  juara: string; // Juara 1, Juara 2, Medali Emas, Tertib Budaya, Peringkat Kelas, dll.
  tingkat: AwardLevel;
  kategoriPenyelenggara?: 'Internal Al Azhar' | 'Eksternal Al Azhar' | 'Budaya Sekolah';
  deskripsiRaport: string; // Ditampilkan pada tabel I. PENGHARGAAN Raport Budaya Sekolah
  certificateDataUrl?: string; // File gambar / PDF sertifikat yang diunggah
  certificateFileName?: string;
  createdBy: string;
  updatedAt?: string;
}

export type ViolationSeverity = 'Ringan' | 'Sedang' | 'Berat';

export type ViolationAspect =
  | 'Keagamaan'
  | 'Kedisiplinan'
  | 'Kebersihan'
  | 'Kerapian'
  | 'Ketertiban'
  | 'Perilaku'
  | 'Lainnya';

export interface ViolationCodeMaster {
  kode: string; // A1-A17, B1-B7, C1-C5, D1-D13, E1-E21, F1-F29, atau kode baru
  aspek: ViolationAspect;
  jenisPelanggaran: string;
  tingkatan: ViolationSeverity;
  kategoriDetail: string; // 'Ringan' | 'Sedang' | 'Sedang 1' | 'Sedang 2' | 'Sedang 3' | 'Berat'
  konsekuensi?: string;
}

export interface BudayaViolationRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD (Tanggal kejadian terakhir)
  semester?: string; // '1 (Satu)' | '2 (Dua)'
  riwayatTanggal?: string[]; // Daftar tanggal kejadian selama semester tersebut
  kode: string; // e.g., B1, A4, F11
  deskripsi: string; // Keterangan pelanggaran
  tingkatan: ViolationSeverity; // Ringan | Sedang | Berat
  kategoriLabel: string; // Ditampilkan pada kolom Kategori Raport Budaya Sekolah
  jumlahKali: number; // Akumulasi berapa kali pelanggaran pada semester tersebut (Jml)
  catatanTindakLanjut?: string;
  createdBy: string;
  updatedAt?: string;
}

export interface UploadedFlipbookDocument {
  id: string;
  title: string;
  uploadedAt: string;
  fileName: string;
  pageImages: string[]; // Array of DataURLs for each page of the book
}

export interface HomeroomTeacher {
  id: string;
  kelas: string; // 7A-7E, 8A-8E, 9A-9E
  jenjang: '7' | '8' | '9';
  name: string;
  nik: string;
  phone: string;
  username: string;
  updatedAt?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  endTime?: string;
  startTime: string;
  category: 'Ibadah Sunnah' | 'Ujian Praktik' | 'PHBI & Kajian' | 'Mabit & Tasmi\'' | 'Batas Raport';
  location: string;
  description: string;
  targetAudience: string;
  updatedAt?: string;
}

export interface AppNotification {
  id: string;
  studentId?: string; // null/undefined means broadcast
  targetRole: UserRole | 'all';
  title: string;
  message: string;
  type: 'warning' | 'reminder' | 'verified' | 'info';
  createdAt: string;
  read: boolean;
  senderName: string;
}

export interface OfflineQueueItem {
  id: string;
  action: string;
  studentName: string;
  timestamp: string;
  status: 'pending' | 'synced';
}

export interface DriveSyncRecord {
  id: string;
  fileName: string;
  syncedAt: string;
  sizeBytes: number;
  encrypted: boolean;
  driveFileId?: string;
  method: 'Google Drive API' | 'Local Encrypted Vault';
}

export interface FocusAlertItem {
  id: string;
  category: 'prayer_deadline' | 'adab_task_unuploaded';
  prayerKey?: keyof DailyLog['sholatWajib'];
  title: string;
  subtitle: string;
  deadlineTime: string;
  severity: 'gentle_amber' | 'gentle_emerald';
}

export interface CsvUserImportRow {
  name: string;
  username: string;
  password?: string;
  role: UserRole;
  nis?: string;
  nisn?: string;
  kelas?: string;
  halaqah?: string;
  musyrifTahfizh?: string;
  targetJuz?: string;
  capaianJuz?: string;
  surahTerakhirTahfizh?: string;
  predikatTahfizh?: string;
  jmlHariTilawah?: number;
  term?: string;
  parentName?: string;
  parentPhone?: string;
  jabatan?: string;
  nik?: string;
}

export type ColorThemeId =
  | 'zamrud'
  | 'samudra'
  | 'mentari'
  | 'angkasa'
  | 'sakura'
  | 'pelangi';

export interface ColorThemeConfig {
  id: ColorThemeId;
  name: string;
  tagline: string;
  badgeText: string;
  gradientClass: string;
  cardBgClass: string;
  accentHex: string;
  secondaryHex: string;
  cheerMessage: string;
}

export type AttendanceMethod = 'BARCODE' | 'RFID' | 'FINGERPRINT' | 'MANUAL';

export type AttendanceSessionType =
  | 'KEDATANGAN'
  | 'SHOLAT_DZUHUR'
  | 'SHOLAT_ASHAR'
  | 'KEPULANGAN';

export type AttendanceStatusLabel =
  | 'Tepat Waktu'
  | 'Terlambat'
  | 'Hadir Berjamaah'
  | 'Pulang Tertib'
  | 'Izin'
  | 'Sakit'
  | 'Alfa';

export interface StudentAttendanceRecord {
  id: string; // `${studentId}_${date}`
  studentId: string;
  date: string; // YYYY-MM-DD
  kedatangan?: {
    time: string; // HH:mm:ss or HH:mm
    method: AttendanceMethod;
    status: AttendanceStatusLabel;
    deviceCode: string; // Barcode / RFID UID / Fingerprint ID
    waNotifSent: boolean;
    waNotifSentAt?: string;
    waParentPhone?: string;
  };
  sholatDzuhur?: {
    time: string;
    method: AttendanceMethod;
    status: AttendanceStatusLabel;
    deviceCode: string;
    lokasi: string;
  };
  sholatAshar?: {
    time: string;
    method: AttendanceMethod;
    status: AttendanceStatusLabel;
    deviceCode: string;
    lokasi: string;
  };
  kepulangan?: {
    time: string;
    method: AttendanceMethod;
    status: AttendanceStatusLabel;
    deviceCode: string;
    waNotifSent?: boolean;
    waNotifSentAt?: string;
  };
  catatan?: string;
  updatedAt: string;
}

export interface WhatsAppAttendanceNotifLog {
  id: string;
  studentId: string;
  studentName: string;
  kelas: string;
  parentName: string;
  parentPhone: string;
  session: AttendanceSessionType;
  scanTime: string;
  date: string;
  method: AttendanceMethod;
  status: AttendanceStatusLabel;
  messageText: string;
  waUrl: string;
  deliveryMode: 'AUTO_GATEWAY' | 'WA_DIRECT';
  sentStatus: 'Terkirim Otomatis' | 'Siap Kirim WA';
  createdAt: string;
}



