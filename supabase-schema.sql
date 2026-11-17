-- ==============================================================================
-- SCHEMA LENGKAP SUPABASE UNTUK APLIKASI BUKU MUTABA'AH & ADAB SANTRI
-- Jalankan skrip ini langsung di menu: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ==============================================================================

-- 1. Tabel Users (Akun & Kredensial Siswa, Guru, Admin, Tim Budaya)
CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    uid TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password TEXT,
    role TEXT NOT NULL, -- 'admin' | 'guru' | 'murid' | 'tim_budaya'
    student_id TEXT,
    nis TEXT,
    nisn TEXT,
    kelas TEXT,
    kelas_diampu TEXT,
    term TEXT,
    parent_name TEXT,
    parent_phone TEXT,
    halaqah TEXT,
    phone TEXT,
    nik TEXT,
    jabatan TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 2. Tabel Students (Data Pokok Siswa & Capaian Tahfizh)
CREATE TABLE IF NOT EXISTS public.students (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    nis TEXT NOT NULL,
    nisn TEXT NOT NULL,
    kelas TEXT NOT NULL,
    term TEXT NOT NULL,
    parent_name TEXT NOT NULL,
    parent_phone TEXT NOT NULL,
    username TEXT NOT NULL,
    halaqah TEXT,
    musyrif_tahfizh TEXT,
    target_juz TEXT,
    capaian_juz TEXT,
    surah_terakhir_tahfizh TEXT,
    predikat_tahfizh TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 3. Tabel Daily Logs (Checklist Harian Adab, Sholat, Izin Berhalangan/Haid)
CREATE TABLE IF NOT EXISTS public.daily_logs (
    id TEXT PRIMARY KEY, -- format: {student_id}_{date}
    student_id TEXT NOT NULL,
    date TEXT NOT NULL, -- YYYY-MM-DD
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_berhalangan BOOLEAN DEFAULT FALSE,
    is_submitted BOOLEAN DEFAULT FALSE,
    parent_verified BOOLEAN DEFAULT FALSE,
    teacher_verified BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 4. Tabel Homeroom Teachers (Wali Kelas)
CREATE TABLE IF NOT EXISTS public.homeroom_teachers (
    id TEXT PRIMARY KEY,
    kelas TEXT NOT NULL,
    jenjang TEXT NOT NULL,
    name TEXT NOT NULL,
    nik TEXT NOT NULL,
    phone TEXT NOT NULL,
    username TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 5. Tabel School Settings (Pengaturan Sekolah, Kalender, Kepala Sekolah, Bobot Nilai)
CREATE TABLE IF NOT EXISTS public.school_settings (
    id TEXT PRIMARY KEY DEFAULT 'main',
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 6. Tabel Exam Records (Penilaian Ujian Praktik Ibadah & Adab)
CREATE TABLE IF NOT EXISTS public.exam_records (
    id TEXT PRIMARY KEY, -- student_id
    evaluator_name TEXT NOT NULL,
    evaluated_at TEXT NOT NULL,
    indicators JSONB NOT NULL DEFAULT '{}'::jsonb,
    general_feedback TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 7. Tabel Budaya Awards (Prestasi & Penghargaan Santri)
CREATE TABLE IF NOT EXISTS public.budaya_awards (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    date TEXT NOT NULL,
    semester TEXT,
    jenis_lomba TEXT NOT NULL,
    juara TEXT NOT NULL,
    tingkat TEXT NOT NULL,
    kategori_penyelenggara TEXT,
    deskripsi_raport TEXT NOT NULL,
    certificate_data_url TEXT,
    certificate_file_name TEXT,
    created_by TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 8. Tabel Budaya Violations (Pelanggaran & Pembinaan Santri)
CREATE TABLE IF NOT EXISTS public.budaya_violations (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    date TEXT NOT NULL,
    semester TEXT,
    riwayat_tanggal JSONB DEFAULT '[]'::jsonb,
    kode TEXT NOT NULL,
    deskripsi TEXT NOT NULL,
    tingkatan TEXT NOT NULL,
    kategori_label TEXT NOT NULL,
    jumlah_kali INTEGER NOT NULL DEFAULT 1,
    catatan_tindak_lanjut TEXT,
    created_by TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 9. Tabel Calendar Events (Kalender Akademik & Agenda Kegiatan)
CREATE TABLE IF NOT EXISTS public.calendar_events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT,
    category TEXT NOT NULL,
    location TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 10. Tabel Student Attendances (Presensi Kehadiran Santri)
CREATE TABLE IF NOT EXISTS public.student_attendances (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    date TEXT NOT NULL,
    session TEXT NOT NULL,
    status TEXT NOT NULL,
    method TEXT NOT NULL,
    time TEXT NOT NULL,
    verified_by TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 11. Tabel Report Overrides (Catatan Khusus & Penyesuaian Raport)
CREATE TABLE IF NOT EXISTS public.report_overrides (
    id TEXT PRIMARY KEY, -- student_id
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- INDEXING UNTUK PERFORMA TINGGI
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_users_username ON public.users(username);
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_students_kelas ON public.students(kelas);
CREATE INDEX IF NOT EXISTS idx_daily_logs_student ON public.daily_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_daily_logs_date ON public.daily_logs(date);
CREATE INDEX IF NOT EXISTS idx_budaya_awards_student ON public.budaya_awards(student_id);
CREATE INDEX IF NOT EXISTS idx_budaya_violations_student ON public.budaya_violations(student_id);
CREATE INDEX IF NOT EXISTS idx_student_attendances_student ON public.student_attendances(student_id);
CREATE INDEX IF NOT EXISTS idx_student_attendances_date ON public.student_attendances(date);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) & POLICIES
-- Supabase mewajibkan RLS untuk keamanan data
-- ==============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homeroom_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budaya_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budaya_violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_attendances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_overrides ENABLE ROW LEVEL SECURITY;

-- Kebijakan Akses Penuh untuk Klien Aplikasi Terautentikasi (anon/authenticated)
-- Anda dapat memperketat aturan ini sesuai kebutuhan sistem peran Anda
DO $$
BEGIN
    -- users
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'users' AND policyname = 'Public read write users') THEN
        CREATE POLICY "Public read write users" ON public.users FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- students
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'students' AND policyname = 'Public read write students') THEN
        CREATE POLICY "Public read write students" ON public.students FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- daily_logs
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'daily_logs' AND policyname = 'Public read write daily_logs') THEN
        CREATE POLICY "Public read write daily_logs" ON public.daily_logs FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- homeroom_teachers
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'homeroom_teachers' AND policyname = 'Public read write homeroom_teachers') THEN
        CREATE POLICY "Public read write homeroom_teachers" ON public.homeroom_teachers FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- school_settings
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'school_settings' AND policyname = 'Public read write school_settings') THEN
        CREATE POLICY "Public read write school_settings" ON public.school_settings FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- exam_records
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'exam_records' AND policyname = 'Public read write exam_records') THEN
        CREATE POLICY "Public read write exam_records" ON public.exam_records FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- budaya_awards
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'budaya_awards' AND policyname = 'Public read write budaya_awards') THEN
        CREATE POLICY "Public read write budaya_awards" ON public.budaya_awards FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- budaya_violations
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'budaya_violations' AND policyname = 'Public read write budaya_violations') THEN
        CREATE POLICY "Public read write budaya_violations" ON public.budaya_violations FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- calendar_events
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'calendar_events' AND policyname = 'Public read write calendar_events') THEN
        CREATE POLICY "Public read write calendar_events" ON public.calendar_events FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- student_attendances
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'student_attendances' AND policyname = 'Public read write student_attendances') THEN
        CREATE POLICY "Public read write student_attendances" ON public.student_attendances FOR ALL USING (true) WITH CHECK (true);
    END IF;

    -- report_overrides
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'report_overrides' AND policyname = 'Public read write report_overrides') THEN
        CREATE POLICY "Public read write report_overrides" ON public.report_overrides FOR ALL USING (true) WITH CHECK (true);
    END IF;
END $$;
