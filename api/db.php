<?php
// File ini buat nyambungin PHP ke database MySQL.
ini_set('display_errors', '0'); // sembunyiin pesan error PHP biar nggak tampil di layar

$config = require __DIR__ . '/config.php'; 
date_default_timezone_set($config['timezone']); 

// Izin halaman buat Live Server/ ngerun
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (preg_match('#^http://(localhost|127\.0\.0\.1):\d+$#', $origin)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Fungsi buat ngirim jawaban ke JavaScript (berupa JSON)
function respond($code, $data)
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

// Fungsi buat nyambung ke database (cuma nyambung sekali, habis itu dipakai terus)
function db()
{
    static $pdo = null;
    global $config;
    if ($pdo !== null) {
        return $pdo;
    }
    try {

        // Nyambung ke MySQL pakai PDO (cara aman, biar nggak bisa dibobol SQL injection)
        $pdo = new PDO(
            'mysql:host=' . $config['host'] . ';port=' . $config['port'] . ';charset=utf8mb4',
            $config['user'],
            $config['pass'],
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );

        // Bikin database kalau belum ada, terus dipakai
        $name = preg_replace('/[^A-Za-z0-9_]/', '', $config['name']);
        $pdo->exec("CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo->exec("USE `$name`");

        // Tabel categories: nyimpen daftar kategori (namanya nggak boleh sama)
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS categories (
                id    INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                name  VARCHAR(24) NOT NULL,
                UNIQUE KEY uq_category_name (name)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );

        // Tabel tasks: nyimpen tugas. Kolom category_id nyambung ke tabel categories (ini yang disebut relasi)
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS tasks (
                id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                text        VARCHAR(200) NOT NULL,
                task_date   DATE NOT NULL,
                priority    ENUM('tinggi','sedang','rendah') NOT NULL DEFAULT 'sedang',
                category_id INT UNSIGNED NULL,
                done        TINYINT(1) NOT NULL DEFAULT 0,
                created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_task_date (task_date),
                CONSTRAINT fk_tasks_category FOREIGN KEY (category_id)
                    REFERENCES categories (id) ON DELETE SET NULL ON UPDATE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );
        // Kalau sebuah kategori dihapus, tugasnya tetap ada, cuma kategorinya jadi kosong

        // Kolom sort_order = urutan kartu yang diatur lewat tombol atas/bawah.
        // Ditambah otomatis kalau belum ada, data lama nggak hilang.
        if (!$pdo->query("SHOW COLUMNS FROM tasks LIKE 'sort_order'")->fetch()) {
            $pdo->exec("ALTER TABLE tasks ADD COLUMN sort_order INT UNSIGNED NOT NULL DEFAULT 0 AFTER done");
            $pdo->exec("SET @i = 0");
            $pdo->exec("UPDATE tasks SET sort_order = (@i := @i + 1) ORDER BY task_date, id");
        }

    } catch (PDOException $e) {
        // Kalau MySQL mati atau password salah, tampilkan pesan yang gampang dimengerti
        respond(500, ['error' => 'Koneksi database gagal. Pastikan MySQL sudah menyala dan cek api/config.php.']);
    }
    return $pdo;
}