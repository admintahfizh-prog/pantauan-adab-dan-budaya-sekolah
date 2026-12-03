<?php
/**
 * Hostinger MySQL REST API Backend
 * Pantauan Adab & Ibadah Al Azhar 21
 */

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Konfigurasi Database Hostinger MySQL (Sesuaikan dengan cPanel Anda)
$db_host = 'localhost';
$db_name = 'u123456789_adab'; // Ganti dengan nama database Hostinger Anda
$db_user = 'u123456789_user'; // Ganti dengan username database Hostinger Anda
$db_pass = 'PasswordAnda123'; // Ganti dengan password database Hostinger Anda

try {
    $pdo = new PDO("mysql:host=$db_host;dbname=$db_name;charset=utf8mb4", $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException $e) {
    echo json_encode(["success" => false, "error" => "Database connection failed: " . $e->getMessage()]);
    exit();
}

$action = $_GET['action'] ?? '';
$input = json_decode(file_get_contents('php://input'), true);

switch ($action) {
    case 'bootstrap':
        try {
            $students = $pdo->query("SELECT * FROM students")->fetchAll();
            $teachers = $pdo->query("SELECT * FROM homeroom_teachers")->fetchAll();
            $dailyLogs = $pdo->query("SELECT * FROM daily_logs")->fetchAll();
            // Decode json fields
            foreach ($dailyLogs as &$log) {
                $log['data'] = json_decode($log['data'], true);
            }
            $settingsRow = $pdo->query("SELECT * FROM school_settings WHERE id = 'main'")->fetch();
            $settings = $settingsRow ? json_decode($settingsRow['data'], true) : null;

            $exams = $pdo->query("SELECT * FROM exam_records")->fetchAll();
            foreach ($exams as &$ex) {
                $ex['indicators'] = json_decode($ex['indicators'], true);
            }

            $awards = $pdo->query("SELECT * FROM budaya_awards")->fetchAll();
            $violations = $pdo->query("SELECT * FROM budaya_violations")->fetchAll();
            foreach ($violations as &$v) {
                $v['riwayatTanggal'] = json_decode($v['riwayatTanggal'], true);
            }

            $calendar = $pdo->query("SELECT * FROM calendar_events")->fetchAll();
            $attendances = $pdo->query("SELECT * FROM student_attendances")->fetchAll();

            $overridesRaw = $pdo->query("SELECT * FROM report_overrides")->fetchAll();
            $overrides = [];
            foreach ($overridesRaw as $ov) {
                $overrides[$ov['id']] = json_decode($ov['data'], true);
            }

            $users = $pdo->query("SELECT * FROM users")->fetchAll();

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
            ]);
        } catch (Exception $e) {
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_dailylog':
        try {
            $log = $input['log'] ?? null;
            if (!$log) throw new Exception("Invalid payload");
            $stmt = $pdo->prepare("REPLACE INTO daily_logs (id, student_id, date, data, is_berhalangan, is_submitted, parent_verified, teacher_verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $log['id'],
                $log['studentId'],
                $log['date'],
                json_encode($log['data']),
                $log['isBerhalangan'] ? 1 : 0,
                $log['isSubmitted'] ? 1 : 0,
                $log['parentVerified'] ? 1 : 0,
                $log['teacherVerified'] ? 1 : 0,
            ]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_student':
        try {
            $s = $input['student'] ?? null;
            if (!$s) throw new Exception("Invalid payload");
            $stmt = $pdo->prepare("REPLACE INTO students (id, name, nis, nisn, kelas, term, parent_name, parent_phone, username, halaqah, musyrif_tahfizh, target_juz, capaian_juz, surah_terakhir_tahfizh, predikat_tahfizh) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $s['id'], $s['name'], $s['nis'], $s['nisn'], $s['kelas'], $s['term'],
                $s['parentName'], $s['parentPhone'], $s['username'], $s['halaqah'] ?? null,
                $s['musyrifTahfizh'] ?? null, $s['targetJuz'] ?? null, $s['capaianJuz'] ?? null,
                $s['surahTerakhirTahfizh'] ?? null, $s['predikatTahfizh'] ?? null
            ]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'delete_student':
        try {
            $id = $input['id'] ?? '';
            $stmt = $pdo->prepare("DELETE FROM students WHERE id = ?");
            $stmt->execute([$id]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    case 'sync_settings':
        try {
            $settings = $input['settings'] ?? null;
            if (!$settings) throw new Exception("Invalid payload");
            $stmt = $pdo->prepare("REPLACE INTO school_settings (id, data) VALUES ('main', ?)");
            $stmt->execute([json_encode($settings)]);
            echo json_encode(["success" => true]);
        } catch (Exception $e) {
            echo json_encode(["success" => false, "error" => $e->getMessage()]);
        }
        break;

    default:
        echo json_encode(["success" => false, "error" => "Unknown action"]);
        break;
}
