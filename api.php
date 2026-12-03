<?php
/**
 * Hostinger MySQL REST API Backend
 * Aplikasi Pantauan Adab & Ibadah Al Azhar 21
 * Mendukung koneksi paralel untuk 365+ siswa & wali kelas secara bersamaan.
 */

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// =========================================================================
// KONFIGURASI DATABASE MYSQL HOSTINGER (WAJIB DISESUAIKAN DENGAN hPanel/cPanel)
// =========================================================================
$db_host = 'localhost';
$db_name = 'u123456789_adab';     // Ganti dengan nama database MySQL Hostinger Anda
$db_user = 'u123456789_user';     // Ganti dengan username MySQL Hostinger Anda
$db_pass = 'PasswordAnda123';     // Ganti dengan password MySQL Hostinger Anda

try {
    $pdo = new PDO("mysql:host=$db_host;dbname=$db_name;charset=utf8mb4", $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "error" => "Koneksi MySQL gagal. Periksa konfigurasi db_name/db_user/db_pass di api.php: " . $e->getMessage()
    ]);
    exit();
}

$action = $_GET['action'] ?? '';
$rawBody = file_get_contents('php://input');
$input = $rawBody ? json_decode($rawBody, true) : [];
if (!is_array($input)) {
    $input = [];
}

function jsonDecodeSafe($val, $default = null) {
    if ($val === null || $val === '') return $default;
    if (is_array($val)) return $val;
    $decoded = json_decode($val, true);
    return json_last_error() === JSON_ERROR_NONE ? $decoded : $default;
}

function mapStudentRow($s) {
    return [
        "id" => $s['id'],
        "name" => $s['name'],
        "nis" => $s['nis'] ?? '',
        "nisn" => $s['nisn'] ?? '',
        "kelas" => $s['kelas'] ?? '',
        "term" => $s['term'] ?? '',
        "parentName" => $s['parent_name'] ?? '',
        "parentPhone" => $s['parent_phone'] ?? '',
        "username" => $s['username'] ?? '',
        "halaqah" => $s['halaqah'] ?: null,
        "musyrifTahfizh" => $s['musyrif_tahfizh'] ?: null,
        "targetJuz" => $s['target_juz'] ?: null,
        "capaianJuz" => $s['capaian_juz'] ?: null,
        "surahTerakhirTahfizh" => $s['surah_terakhir_tahfizh'] ?: null,
        "predikatTahfizh" => $s['predikat_tahfizh'] ?: null,
        "updatedAt" => $s['updated_at'] ?? null,
    ];
}

function mapUserRow($u) {
    return [
        "id" => $u['uid'] ?: (string)$u['id'],
        "uid" => $u['uid'] ?: (string)$u['id'],
        "email" => $u['email'] ?? '',
        "name" => $u['name'],
        "username" => $u['username'],
        "password" => $u['password'] ?: null,
        "role" => $u['role'],
        "studentId" => $u['student_id'] ?: null,
        "nis" => $u['nis'] ?: null,
        "nisn" => $u['nisn'] ?: null,
        "kelas" => $u['kelas'] ?: null,
        "kelasDiampu" => $u['kelas_diampu'] ?: null,
        "term" => $u['term'] ?: null,
        "parentName" => $u['parent_name'] ?: null,
        "parentPhone" => $u['parent_phone'] ?: null,
        "halaqah" => $u['halaqah'] ?: null,
        "phone" => $u['phone'] ?: null,
        "nik" => $u['nik'] ?: null,
        "jabatan" => $u['jabatan'] ?: null,
        "updatedAt" => $u['updated_at'] ?? ($u['created_at'] ?? null),
    ];
}

function mapTeacherRow($t) {
    return [
        "id" => $t['id'],
        "kelas" => $t['kelas'],
        "jenjang" => $t['jenjang'],
        "name" => $t['name'],
        "nik" => $t['nik'],
        "phone" => $t['phone'],
        "username" => $t['username'],
        "updatedAt" => $t['created_at'] ?? null,
    ];
}

function mapDailyLogRow($row) {
    $payload = jsonDecodeSafe($row['data'] ?? null, []);
    if (!is_array($payload)) $payload = [];
    $payload['id'] = $row['id'];
    $payload['studentId'] = $row['student_id'];
    $payload['date'] = $row['date'];
    $payload['isBerhalangan'] = (bool)($row['is_berhalangan'] ?? ($payload['isBerhalangan'] ?? false));
    $payload['isSubmitted'] = (bool)($row['is_submitted'] ?? ($payload['isSubmitted'] ?? false));
    $payload['parentVerified'] = (bool)($row['parent_verified'] ?? ($payload['parentVerified'] ?? false));
    $payload['teacherVerified'] = (bool)($row['teacher_verified'] ?? ($payload['teacherVerified'] ?? false));
    $payload['synced'] = true;
    if (empty($payload['updatedAt']) && !empty($row['updated_at'])) {
        $payload['updatedAt'] = $row['updated_at'];
    }
    return $payload;
}

function upsertDailyLogRow(PDO $pdo, array $log) {
    $id = $log['id'] ?? (($log['studentId'] ?? '') . '_' . ($log['date'] ?? ''));
    $studentId = $log['studentId'] ?? '';
    $date = $log['date'] ?? '';
    if (!$id || !$studentId || !$date) return;

    $stmt = $pdo->prepare("
        INSERT INTO daily_logs (id, student_id, date, data, is_berhalangan, is_submitted, parent_verified, teacher_verified)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            student_id = VALUES(student_id),
            date = VALUES(date),
            data = VALUES(data),
            is_berhalangan = VALUES(is_berhalangan),
            is_submitted = VALUES(is_submitted),
            parent_verified = VALUES(parent_verified),
            teacher_verified = VALUES(teacher_verified),
            updated_at = CURRENT_TIMESTAMP
    ");
    $stmt->execute([
        $id,
        $studentId,
        $date,
        json_encode($log, JSON_UNESCAPED_UNICODE),
        !empty($log['isBerhalangan']) ? 1 : 0,
        !empty($log['isSubmitted']) ? 1 : 0,
        !empty($log['parentVerified']) ? 1 : 0,
        !empty($log['teacherVerified']) ? 1 : 0,
    ]);
}

function upsertStudentRow(PDO $pdo, array $s) {
    if (empty($s['id'])) return;
    $stmt = $pdo->prepare("
        INSERT INTO students (
            id, name, nis, nisn, kelas, term, parent_name, parent_phone, username,
            halaqah, musyrif_tahfizh, target_juz, capaian_juz, surah_terakhir_tahfizh, predikat_tahfizh
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            nis = VALUES(nis),
            nisn = VALUES(nisn),
            kelas = VALUES(kelas),
            term = VALUES(term),
            parent_name = VALUES(parent_name),
            parent_phone = VALUES(parent_phone),
            username = VALUES(username),
            halaqah = VALUES(halaqah),
            musyrif_tahfizh = VALUES(musyrif_tahfizh),
            target_juz = VALUES(target_juz),
            capaian_juz = VALUES(capaian_juz),
            surah_terakhir_tahfizh = VALUES(surah_terakhir_tahfizh),
            predikat_tahfizh = VALUES(predikat_tahfizh),
            updated_at = CURRENT_TIMESTAMP
    ");
    $stmt->execute([
        $s['id'],
        $s['name'] ?? '',
        $s['nis'] ?? '',
        $s['nisn'] ?? '',
        $s['kelas'] ?? '7A Tahfizh',
        $s['term'] ?? 'II (Dua)',
        $s['parentName'] ?? '',
        $s['parentPhone'] ?? '',
        $s['username'] ?? '',
        $s['halaqah'] ?? null,
        $s['musyrifTahfizh'] ?? null,
        $s['targetJuz'] ?? null,
        $s['capaianJuz'] ?? null,
        $s['surahTerakhirTahfizh'] ?? null,
        $s['predikatTahfizh'] ?? null,
    ]);
}

function upsertTeacherRow(PDO $pdo, array $t) {
    if (empty($t['id'])) return;
    $stmt = $pdo->prepare("
        INSERT INTO homeroom_teachers (id, kelas, jenjang, name, nik, phone, username)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            kelas = VALUES(kelas),
            jenjang = VALUES(jenjang),
            name = VALUES(name),
            nik = VALUES(nik),
            phone = VALUES(phone),
            username = VALUES(username)
    ");
    $stmt->execute([
        $t['id'],
        $t['kelas'] ?? '',
        $t['jenjang'] ?? '7',
        $t['name'] ?? '',
        $t['nik'] ?? '',
        $t['phone'] ?? '',
        $t['username'] ?? '',
    ]);
}

function upsertUserRow(PDO $pdo, array $u) {
    $uid = (string)($u['uid'] ?? ($u['id'] ?? ''));
    if ($uid === '' && !empty($u['username'])) {
        $uid = 'usr-' . $u['username'];
    }
    if ($uid === '') return;

    $username = strtolower(trim((string)($u['username'] ?? ('user_' . substr($uid, -6)))));
    if ($username === '') $username = 'user_' . substr($uid, -6);
    $email = $u['email'] ?? ($username . '@smpalazhar21.sch.id');

    $sql = "
        INSERT INTO users (
            uid, email, name, username, password, role, student_id, nis, nisn,
            kelas, kelas_diampu, term, parent_name, parent_phone, halaqah, phone, nik, jabatan
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            email = VALUES(email),
            name = VALUES(name),
            username = VALUES(username),
            password = VALUES(password),
            role = VALUES(role),
            student_id = VALUES(student_id),
            nis = VALUES(nis),
            nisn = VALUES(nisn),
            kelas = VALUES(kelas),
            kelas_diampu = VALUES(kelas_diampu),
            term = VALUES(term),
            parent_name = VALUES(parent_name),
            parent_phone = VALUES(parent_phone),
            halaqah = VALUES(halaqah),
            phone = VALUES(phone),
            nik = VALUES(nik),
            jabatan = VALUES(jabatan),
            updated_at = CURRENT_TIMESTAMP
    ";
    $params = [
        $uid,
        $email,
        $u['name'] ?? $username,
        $username,
        $u['password'] ?? null,
        $u['role'] ?? 'murid',
        $u['studentId'] ?? null,
        $u['nis'] ?? null,
        $u['nisn'] ?? null,
        $u['kelas'] ?? null,
        $u['kelasDiampu'] ?? null,
        $u['term'] ?? null,
        $u['parentName'] ?? null,
        $u['parentPhone'] ?? null,
        $u['halaqah'] ?? null,
        $u['phone'] ?? null,
        $u['nik'] ?? null,
        $u['jabatan'] ?? null,
    ];

    try {
        $pdo->prepare($sql)->execute($params);
    } catch (PDOException $e) {
        // Handle unique username conflict with a different uid cleanly
        $suffix = substr(preg_replace('/[^a-zA-Z0-9]/', '', $uid), -4) ?: 'dup';
        $params[3] = $username . '_' . $suffix;
        $params[1] = $username . '_' . $suffix . '@smpalazhar21.sch.id';
        $pdo->prepare($sql)->execute($params);
    }
}

switch ($action) {
    case 'ping':
        echo json_encode(["success" => true, "engine" => "MySQL Hostinger", "timestamp" => date('c')]);
        break;

    case 'bootstrap':
        try {
            $studentsRaw = $pdo->query("SELECT * FROM students")->fetchAll();
            $students = array_map('mapStudentRow', $studentsRaw);

            $teachersRaw = $pdo->query("SELECT * FROM homeroom_teachers")->fetchAll();
            $teachers = array_map('mapTeacherRow', $teachersRaw);

            $dailyLogsRaw = $pdo->query("SELECT * FROM daily_logs")->fetchAll();
            $dailyLogs = array_map('mapDailyLogRow', $dailyLogsRaw);

            $settingsRow = $pdo->query("SELECT * FROM school_settings WHERE id = 'main'")->fetch();
            $settings = $settingsRow ? jsonDecodeSafe($settingsRow['data'], null) : null;

            $examsRaw = $pdo->query("SELECT * FROM exam_records")->fetchAll();
            $exams = [];
            foreach ($examsRaw as $ex) {
                $exams[] = [
                    "studentId" => $ex['id'],
                    "evaluatorName" => $ex['evaluator_name'],
                    "evaluatedAt" => $ex['evaluated_at'],
                    "indicators" => jsonDecodeSafe($ex['indicators'], []),
                    "generalFeedback" => $ex['general_feedback'] ?? '',
                    "updatedAt" => $ex['updated_at'] ?? $ex['evaluated_at'],
                ];
            }

            $awardsRaw = $pdo->query("SELECT * FROM budaya_awards")->fetchAll();
            $awards = [];
            foreach ($awardsRaw as $a) {
                $awards[] = [
                    "id" => $a['id'],
                    "studentId" => $a['student_id'],
                    "date" => $a['date'],
                    "semester" => $a['semester'] ?: null,
                    "jenisLomba" => $a['jenis_lomba'],
                    "juara" => $a['juara'],
                    "tingkat" => $a['tingkat'],
                    "kategoriPenyelenggara" => $a['kategori_penyelenggara'] ?: null,
                    "deskripsiRaport" => $a['deskripsi_raport'],
                    "certificateDataUrl" => $a['certificate_data_url'] ?: null,
                    "certificateFileName" => $a['certificate_file_name'] ?: null,
                    "createdBy" => $a['created_by'],
                    "updatedAt" => $a['created_at'] ?? null,
                ];
            }

            $violationsRaw = $pdo->query("SELECT * FROM budaya_violations")->fetchAll();
            $violations = [];
            foreach ($violationsRaw as $v) {
                $violations[] = [
                    "id" => $v['id'],
                    "studentId" => $v['student_id'],
                    "date" => $v['date'],
                    "semester" => $v['semester'] ?: null,
                    "riwayatTanggal" => jsonDecodeSafe($v['riwayat_tanggal'] ?? null, []),
                    "kode" => $v['kode'],
                    "deskripsi" => $v['deskripsi'],
                    "tingkatan" => $v['tingkatan'],
                    "kategoriLabel" => $v['kategori_label'],
                    "jumlahKali" => (int)($v['jumlah_kali'] ?? 1),
                    "catatanTindakLanjut" => $v['catatan_tindak_lanjut'] ?: null,
                    "createdBy" => $v['created_by'],
                    "updatedAt" => $v['created_at'] ?? null,
                ];
            }

            $calendarRaw = $pdo->query("SELECT * FROM calendar_events")->fetchAll();
            $calendar = [];
            foreach ($calendarRaw as $c) {
                $calendar[] = [
                    "id" => $c['id'],
                    "title" => $c['title'],
                    "date" => $c['date'],
                    "startTime" => $c['start_time'],
                    "endTime" => $c['end_time'] ?: null,
                    "category" => $c['category'],
                    "location" => $c['location'],
                    "description" => $c['description'],
                    "targetAudience" => "Semua (Siswa, Guru & Orang Tua)",
                    "updatedAt" => $c['created_at'] ?? null,
                ];
            }

            // Group session rows in student_attendances into StudentAttendanceRecord per studentId_date
            $attRaw = $pdo->query("SELECT * FROM student_attendances")->fetchAll();
            $attGrouped = [];
            foreach ($attRaw as $att) {
                $sid = $att['student_id'];
                $dt = $att['date'];
                if (!$sid || !$dt) continue;
                $baseId = $sid . '_' . $dt;
                $meta = jsonDecodeSafe($att['verified_by'], null);
                if (!is_array($meta)) {
                    $meta = ["deviceCode" => $att['verified_by'] ?: "System"];
                }
                if (!isset($attGrouped[$baseId])) {
                    $attGrouped[$baseId] = [
                        "id" => $baseId,
                        "studentId" => $sid,
                        "date" => $dt,
                        "updatedAt" => $meta['updatedAt'] ?? ($att['created_at'] ?? date('c')),
                    ];
                }
                if (!empty($meta['catatan']) && empty($attGrouped[$baseId]['catatan'])) {
                    $attGrouped[$baseId]['catatan'] = $meta['catatan'];
                }
                $sessMap = [
                    'KEDATANGAN' => 'kedatangan',
                    'SHOLAT_DZUHUR' => 'sholatDzuhur',
                    'SHOLAT_ASHAR' => 'sholatAshar',
                    'KEPULANGAN' => 'kepulangan',
                ];
                $key = $sessMap[$att['session']] ?? null;
                if ($key) {
                    $entry = [
                        "status" => $att['status'],
                        "method" => $att['method'],
                        "time" => $att['time'],
                        "deviceCode" => $meta['deviceCode'] ?? 'System',
                    ];
                    if (!empty($meta['lokasi'])) $entry['lokasi'] = $meta['lokasi'];
                    if (isset($meta['waNotifSent'])) $entry['waNotifSent'] = $meta['waNotifSent'];
                    if (!empty($meta['waNotifSentAt'])) $entry['waNotifSentAt'] = $meta['waNotifSentAt'];
                    if (!empty($meta['waParentPhone'])) $entry['waParentPhone'] = $meta['waParentPhone'];
                    $attGrouped[$baseId][$key] = $entry;
                }
            }
            $attendances = array_values($attGrouped);

            $overridesRaw = $pdo->query("SELECT * FROM report_overrides")->fetchAll();
            $overrides = new stdClass();
            $ovArr = [];
            foreach ($overridesRaw as $ov) {
                $ovArr[$ov['id']] = jsonDecodeSafe($ov['data'], []);
            }
            if (!empty($ovArr)) $overrides = $ovArr;

            $usersRaw = $pdo->query("SELECT * FROM users")->fetchAll();
            $users = array_map('mapUserRow', $usersRaw);

            echo json_encode([
                "success" => true,
                "data" => [
                    "students" => $students,
                    "teachers" => $teachers,
                    "dailyLogs" => $dailyLogs,
                    "schoolSettings" => $settings,
                    "examRecords" => $exams,
                    "budayaAwards" => $awards,
                    "budayaViolations" => $violations,
                    "calendarEvents" => $calendar,
                    "studentAttendances" => $attendances,
                    "reportOverrides" => $overrides,
                    "users" => $users,
                ]
            ], JSON_UNESCAPED_UNICODE);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_dailylog':
        try {
            $log = $input['log'] ?? $input;
            if (!is_array($log) || empty($log['studentId'])) throw new Exception("Payload log tidak valid");
            upsertDailyLogRow($pdo, $log);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'bulk_sync_dailylogs':
        try {
            $logs = $input['logs'] ?? [];
            $pdo->beginTransaction();
            foreach ($logs as $log) {
                if (is_array($log)) upsertDailyLogRow($pdo, $log);
            }
            $pdo->commit();
            echo json_encode(["success" => true, "count" => count($logs)]);
        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_student':
        try {
            $s = $input['student'] ?? $input;
            if (!is_array($s) || empty($s['id'])) throw new Exception("Payload siswa tidak valid");
            upsertStudentRow($pdo, $s);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'bulk_sync_students':
        try {
            $students = $input['students'] ?? [];
            $pdo->beginTransaction();
            foreach ($students as $s) {
                if (is_array($s)) upsertStudentRow($pdo, $s);
            }
            $pdo->commit();
            echo json_encode(["success" => true, "count" => count($students)]);
        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'delete_student':
        try {
            $id = $input['id'] ?? '';
            if ($id !== '') {
                $pdo->prepare("DELETE FROM students WHERE id = ?")->execute([$id]);
                $pdo->prepare("DELETE FROM daily_logs WHERE student_id = ?")->execute([$id]);
                $pdo->prepare("DELETE FROM exam_records WHERE id = ?")->execute([$id]);
                $pdo->prepare("DELETE FROM budaya_awards WHERE student_id = ?")->execute([$id]);
                $pdo->prepare("DELETE FROM budaya_violations WHERE student_id = ?")->execute([$id]);
                $pdo->prepare("DELETE FROM student_attendances WHERE student_id = ?")->execute([$id]);
                $pdo->prepare("DELETE FROM report_overrides WHERE id = ?")->execute([$id]);
                $pdo->prepare("DELETE FROM users WHERE student_id = ? OR uid = ? OR uid = ?")->execute([$id, "usr-$id", $id]);
            }
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_teacher':
        try {
            $t = $input['teacher'] ?? $input;
            if (!is_array($t) || empty($t['id'])) throw new Exception("Payload wali kelas tidak valid");
            upsertTeacherRow($pdo, $t);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'bulk_sync_teachers':
        try {
            $teachers = $input['teachers'] ?? [];
            $pdo->beginTransaction();
            foreach ($teachers as $t) {
                if (is_array($t)) upsertTeacherRow($pdo, $t);
            }
            $pdo->commit();
            echo json_encode(["success" => true, "count" => count($teachers)]);
        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'delete_teacher':
        try {
            $id = $input['id'] ?? '';
            if ($id !== '') {
                $pdo->prepare("DELETE FROM homeroom_teachers WHERE id = ?")->execute([$id]);
                $pdo->prepare("DELETE FROM users WHERE uid = ? OR uid = ?")->execute(["usr-$id", $id]);
            }
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_users':
        try {
            $users = $input['users'] ?? [];
            $pdo->beginTransaction();
            foreach ($users as $u) {
                if (is_array($u)) upsertUserRow($pdo, $u);
            }
            $pdo->commit();
            echo json_encode(["success" => true, "count" => count($users)]);
        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'delete_user':
        try {
            $uid = $input['uid'] ?? '';
            $username = $input['username'] ?? '';
            if ($uid !== '') {
                $pdo->prepare("DELETE FROM users WHERE uid = ?")->execute([$uid]);
            }
            if ($username !== '') {
                $pdo->prepare("DELETE FROM users WHERE username = ? AND role <> 'admin'")->execute([strtolower(trim($username))]);
            }
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_settings':
        try {
            $settings = $input['settings'] ?? null;
            if (!$settings) throw new Exception("Payload pengaturan tidak valid");
            $stmt = $pdo->prepare("
                INSERT INTO school_settings (id, data) VALUES ('main', ?)
                ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = CURRENT_TIMESTAMP
            ");
            $stmt->execute([json_encode($settings, JSON_UNESCAPED_UNICODE)]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_exam':
        try {
            $r = $input['record'] ?? $input;
            if (!is_array($r) || empty($r['studentId'])) throw new Exception("Payload ujian tidak valid");
            $stmt = $pdo->prepare("
                INSERT INTO exam_records (id, evaluator_name, evaluated_at, indicators, general_feedback)
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    evaluator_name = VALUES(evaluator_name),
                    evaluated_at = VALUES(evaluated_at),
                    indicators = VALUES(indicators),
                    general_feedback = VALUES(general_feedback),
                    updated_at = CURRENT_TIMESTAMP
            ");
            $stmt->execute([
                $r['studentId'],
                $r['evaluatorName'] ?? '',
                $r['evaluatedAt'] ?? date('Y-m-d'),
                json_encode($r['indicators'] ?? [], JSON_UNESCAPED_UNICODE),
                $r['generalFeedback'] ?? '',
            ]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_award':
        try {
            $a = $input['award'] ?? $input;
            if (!is_array($a) || empty($a['id'])) throw new Exception("Payload prestasi tidak valid");
            $stmt = $pdo->prepare("
                INSERT INTO budaya_awards (
                    id, student_id, date, semester, jenis_lomba, juara, tingkat,
                    kategori_penyelenggara, deskripsi_raport, certificate_data_url, certificate_file_name, created_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    student_id = VALUES(student_id),
                    date = VALUES(date),
                    semester = VALUES(semester),
                    jenis_lomba = VALUES(jenis_lomba),
                    juara = VALUES(juara),
                    tingkat = VALUES(tingkat),
                    kategori_penyelenggara = VALUES(kategori_penyelenggara),
                    deskripsi_raport = VALUES(deskripsi_raport),
                    certificate_data_url = VALUES(certificate_data_url),
                    certificate_file_name = VALUES(certificate_file_name),
                    created_by = VALUES(created_by)
            ");
            $stmt->execute([
                $a['id'],
                $a['studentId'] ?? '',
                $a['date'] ?? date('Y-m-d'),
                $a['semester'] ?? null,
                $a['jenisLomba'] ?? '',
                $a['juara'] ?? '',
                $a['tingkat'] ?? 'Sekolah',
                $a['kategoriPenyelenggara'] ?? null,
                $a['deskripsiRaport'] ?? '',
                $a['certificateDataUrl'] ?? null,
                $a['certificateFileName'] ?? null,
                $a['createdBy'] ?? 'Tim Budaya',
            ]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'delete_award':
        try {
            $id = $input['id'] ?? '';
            if ($id !== '') $pdo->prepare("DELETE FROM budaya_awards WHERE id = ?")->execute([$id]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_violation':
        try {
            $v = $input['violation'] ?? $input;
            if (!is_array($v) || empty($v['id'])) throw new Exception("Payload pelanggaran tidak valid");
            $stmt = $pdo->prepare("
                INSERT INTO budaya_violations (
                    id, student_id, date, semester, riwayat_tanggal, kode, deskripsi,
                    tingkatan, kategori_label, jumlah_kali, catatan_tindak_lanjut, created_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    student_id = VALUES(student_id),
                    date = VALUES(date),
                    semester = VALUES(semester),
                    riwayat_tanggal = VALUES(riwayat_tanggal),
                    kode = VALUES(kode),
                    deskripsi = VALUES(deskripsi),
                    tingkatan = VALUES(tingkatan),
                    kategori_label = VALUES(kategori_label),
                    jumlah_kali = VALUES(jumlah_kali),
                    catatan_tindak_lanjut = VALUES(catatan_tindak_lanjut),
                    created_by = VALUES(created_by)
            ");
            $stmt->execute([
                $v['id'],
                $v['studentId'] ?? '',
                $v['date'] ?? date('Y-m-d'),
                $v['semester'] ?? null,
                json_encode($v['riwayatTanggal'] ?? [], JSON_UNESCAPED_UNICODE),
                $v['kode'] ?? '',
                $v['deskripsi'] ?? '',
                $v['tingkatan'] ?? 'Ringan',
                $v['kategoriLabel'] ?? '',
                (int)($v['jumlahKali'] ?? 1),
                $v['catatanTindakLanjut'] ?? null,
                $v['createdBy'] ?? 'Tim Budaya',
            ]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'delete_violation':
        try {
            $id = $input['id'] ?? '';
            if ($id !== '') $pdo->prepare("DELETE FROM budaya_violations WHERE id = ?")->execute([$id]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_calendar':
        try {
            $c = $input['event'] ?? $input;
            if (!is_array($c) || empty($c['id'])) throw new Exception("Payload kalender tidak valid");
            $stmt = $pdo->prepare("
                INSERT INTO calendar_events (id, title, date, start_time, end_time, category, location, description)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    title = VALUES(title),
                    date = VALUES(date),
                    start_time = VALUES(start_time),
                    end_time = VALUES(end_time),
                    category = VALUES(category),
                    location = VALUES(location),
                    description = VALUES(description)
            ");
            $stmt->execute([
                $c['id'],
                $c['title'] ?? '',
                $c['date'] ?? date('Y-m-d'),
                $c['startTime'] ?? '07:00',
                $c['endTime'] ?? null,
                $c['category'] ?? 'Ibadah Sunnah',
                $c['location'] ?? '',
                $c['description'] ?? '',
            ]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'delete_calendar':
        try {
            $id = $input['id'] ?? '';
            if ($id !== '') $pdo->prepare("DELETE FROM calendar_events WHERE id = ?")->execute([$id]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_attendance':
        try {
            $att = $input['attendance'] ?? $input;
            if (!is_array($att) || empty($att['studentId'])) throw new Exception("Payload absensi tidak valid");
            $sid = $att['studentId'];
            $dt = $att['date'] ?? date('Y-m-d');
            $updatedIso = $att['updatedAt'] ?? date('c');

            $stmt = $pdo->prepare("
                INSERT INTO student_attendances (id, student_id, date, session, status, method, time, verified_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    status = VALUES(status),
                    method = VALUES(method),
                    time = VALUES(time),
                    verified_by = VALUES(verified_by)
            ");

            $pairs = [
                'KEDATANGAN' => $att['kedatangan'] ?? null,
                'SHOLAT_DZUHUR' => $att['sholatDzuhur'] ?? null,
                'SHOLAT_ASHAR' => $att['sholatAshar'] ?? null,
                'KEPULANGAN' => $att['kepulangan'] ?? null,
            ];
            foreach ($pairs as $sess => $detail) {
                if (!is_array($detail)) continue;
                $meta = [
                    "deviceCode" => $detail['deviceCode'] ?? 'System',
                    "updatedAt" => $updatedIso,
                ];
                if (!empty($detail['lokasi'])) $meta['lokasi'] = $detail['lokasi'];
                if (!empty($att['catatan'])) $meta['catatan'] = $att['catatan'];
                if (isset($detail['waNotifSent'])) $meta['waNotifSent'] = $detail['waNotifSent'];
                if (!empty($detail['waNotifSentAt'])) $meta['waNotifSentAt'] = $detail['waNotifSentAt'];
                if (!empty($detail['waParentPhone'])) $meta['waParentPhone'] = $detail['waParentPhone'];

                $stmt->execute([
                    $sid . '_' . $dt . '__' . $sess,
                    $sid,
                    $dt,
                    $sess,
                    $detail['status'] ?? 'Hadir',
                    $detail['method'] ?? 'MANUAL',
                    $detail['time'] ?? '07:00',
                    json_encode($meta, JSON_UNESCAPED_UNICODE),
                ]);
            }
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'delete_attendance':
        try {
            $id = $input['id'] ?? '';
            if ($id !== '') {
                $pdo->prepare("DELETE FROM student_attendances WHERE id = ? OR id LIKE ?")->execute([$id, $id . '__%']);
            }
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_report_override':
        try {
            $sid = $input['studentId'] ?? '';
            $data = $input['data'] ?? null;
            if ($sid === '' || !$data) throw new Exception("Payload override raport tidak valid");
            $stmt = $pdo->prepare("
                INSERT INTO report_overrides (id, data) VALUES (?, ?)
                ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = CURRENT_TIMESTAMP
            ");
            $stmt->execute([$sid, json_encode($data, JSON_UNESCAPED_UNICODE)]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'reset_operational':
        try {
            if (!empty($input['clearDailyLogs'])) $pdo->exec("DELETE FROM daily_logs");
            if (!empty($input['clearExams'])) $pdo->exec("DELETE FROM exam_records");
            if (!empty($input['clearAttendance'])) $pdo->exec("DELETE FROM student_attendances");
            if (!empty($input['clearViolations'])) $pdo->exec("DELETE FROM budaya_violations");
            if (!empty($input['clearAwards'])) $pdo->exec("DELETE FROM budaya_awards");
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'reset_master':
        try {
            $pdo->exec("DELETE FROM daily_logs");
            $pdo->exec("DELETE FROM exam_records");
            $pdo->exec("DELETE FROM student_attendances");
            $pdo->exec("DELETE FROM budaya_violations");
            $pdo->exec("DELETE FROM budaya_awards");
            $pdo->exec("DELETE FROM calendar_events");
            $pdo->exec("DELETE FROM report_overrides");
            $pdo->exec("DELETE FROM students");
            $pdo->exec("DELETE FROM homeroom_teachers");
            $pdo->exec("DELETE FROM users WHERE role <> 'admin' AND uid <> 'usr-admin-1'");
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    default:
        http_response_code(400);
        echo json_encode(["success" => false, "error" => "Action tidak dikenal: " . $action]);
        break;
}
