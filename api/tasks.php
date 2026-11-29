<?php
// File ini adalah API: yang nerima permintaan dari JavaScript (tambah, lihat, ubah, hapus tugas)
require __DIR__ . '/db.php';

// Jaga-jaga kalau PHP belum aktifin mb_strlen (fungsi hitung panjang teks)
if (!function_exists('mb_strlen')) {
    function mb_strlen($s) { return preg_match_all('/./us', $s); }
}

$pdo    = db();                        // koneksi ke database
$method = $_SERVER['REQUEST_METHOD'];  // jenis permintaan: GET / POST / PUT / DELETE
$id     = isset($_GET['id']) ? (int) $_GET['id'] : 0; // id tugas dari alamat (?id=5)
$input  = json_decode(file_get_contents('php://input'), true); // data yang dikirim JavaScript
if (!is_array($input)) {
    $input = [];
}

// Ubah satu baris dari database jadi bentuk yang dipakai JavaScript
function task_out($r)
{
    return [
        'id'       => (int) $r['id'],
        'text'     => $r['text'],
        'date'     => $r['task_date'],
        'priority' => $r['priority'],
        'category' => $r['category'] ?? '',
        'done'     => (bool) $r['done'],
        'order'    => (int) $r['sort_order'], // urutan kartu
    ];
}

// Cek tanggal valid atau nggak (misal 2026-02-30 itu nggak valid)
function valid_date($s)
{
    if (!is_string($s)) {
        return false;
    }
    $d = DateTime::createFromFormat('Y-m-d', $s);
    return $d && $d->format('Y-m-d') === $s;
}

// Ambil satu tugas beserta nama kategorinya (JOIN = gabungin tabel tasks dan categories)
function find_task($pdo, $id)
{
    $st = $pdo->prepare(
        'SELECT t.*, c.name AS category FROM tasks t
         LEFT JOIN categories c ON c.id = t.category_id WHERE t.id = ?'
    );
    $st->execute([$id]);
    return $st->fetch();
}

// Cari id kategori dari namanya. Kalau belum ada, dibuat baru.
function category_id($pdo, $name)
{
    if ($name === '') {
        return null;
    }
    $st = $pdo->prepare('SELECT id FROM categories WHERE name = ?');
    $st->execute([$name]);
    $id = $st->fetchColumn();
    if ($id) {
        return (int) $id; // kategori sudah ada, pakai yang lama
    }
    $st = $pdo->prepare('INSERT INTO categories (name) VALUES (?)'); // belum ada, bikin baru
    $st->execute([$name]);
    return (int) $pdo->lastInsertId();
}

// Cek isi tiap kolom. Kalau salah, langsung berhenti dan kirim pesan error (kode 422).
function clean($field, $value, $existingDate = null)
{
    switch ($field) {
        case 'text': // nama tugas: nggak boleh kosong, maksimal 200 huruf
            $v = is_string($value) ? trim($value) : '';
            if ($v === '') {
                respond(422, ['error' => 'Nama tugas tidak boleh kosong.']);
            }
            if (mb_strlen($v) > 200) {
                respond(422, ['error' => 'Nama tugas maksimal 200 karakter.']);
            }
            return $v;
        case 'date': // tanggal: harus valid dan nggak boleh sebelum hari ini
            if (!valid_date($value)) {
                respond(422, ['error' => 'Format tanggal tidak valid.']);
            }
            // tanggal lama milik tugas yang lagi diedit dikecualikan
            if ($value < date('Y-m-d') && $value !== $existingDate) {
                respond(422, ['error' => 'Tanggal tidak boleh sebelum hari ini.']);
            }
            return $value;
        case 'priority': // prioritas: cuma boleh tinggi / sedang / rendah
            if (!in_array($value, ['tinggi', 'sedang', 'rendah'], true)) {
                respond(422, ['error' => 'Prioritas tidak valid.']);
            }
            return $value;
        case 'category': // kategori: wajib diisi, maksimal 24 huruf
            $v = is_string($value) ? trim($value) : '';
            if ($v === '') {
                respond(422, ['error' => 'Kategori harus diisi.']);
            }
            if (mb_strlen($v) > 24) {
                respond(422, ['error' => 'Kategori maksimal 24 karakter.']);
            }
            return $v;
        case 'done': // status selesai: 1 = selesai, 0 = belum
            return $value ? 1 : 0;
        case 'order': // urutan kartu: harus angka bulat, nggak negatif
            if (!is_int($value) || $value < 0) {
                respond(422, ['error' => 'Urutan tidak valid.']);
            }
            return $value;
    }
    return null;
}

try {
    // Pilih aksi sesuai jenis permintaan
    switch ($method) {
        case 'GET': // LIHAT: ambil semua tugas, urut sesuai urutan kartu
            $rows = $pdo->query(
                'SELECT t.*, c.name AS category FROM tasks t
                 LEFT JOIN categories c ON c.id = t.category_id
                 ORDER BY t.sort_order ASC, t.id ASC'
            )->fetchAll();
            respond(200, array_map('task_out', $rows));

        case 'POST': // TAMBAH: cek semua kolom, lalu simpan tugas baru (urutannya paling bawah)
            $text     = clean('text', $input['text'] ?? '');
            $date     = clean('date', $input['date'] ?? date('Y-m-d'));
            $priority = clean('priority', $input['priority'] ?? 'sedang');
            $category = clean('category', $input['category'] ?? '');
            $next = (int) $pdo->query('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM tasks')->fetchColumn();
            $st = $pdo->prepare('INSERT INTO tasks (text, task_date, priority, category_id, done, sort_order) VALUES (?, ?, ?, ?, 0, ?)');
            $st->execute([$text, $date, $priority, category_id($pdo, $category), $next]);
            respond(201, task_out(find_task($pdo, (int) $pdo->lastInsertId())));

        case 'PUT': // UBAH: update tugas. Kolom yang nggak dikirim tetap pakai nilai lama
            if ($id <= 0 || !($row = find_task($pdo, $id))) {
                respond(404, ['error' => 'Tugas tidak ditemukan.']);
            }
            $text     = array_key_exists('text', $input)     ? clean('text', $input['text'])                         : $row['text'];
            $date     = array_key_exists('date', $input)     ? clean('date', $input['date'], $row['task_date'])     : $row['task_date'];
            $priority = array_key_exists('priority', $input) ? clean('priority', $input['priority'])                 : $row['priority'];
            $catId    = array_key_exists('category', $input) ? category_id($pdo, clean('category', $input['category'])) : $row['category_id'];
            $done     = array_key_exists('done', $input)     ? clean('done', $input['done'])                         : (int) $row['done'];
            $order    = array_key_exists('order', $input)    ? clean('order', $input['order'])                       : (int) $row['sort_order'];
            $st = $pdo->prepare('UPDATE tasks SET text = ?, task_date = ?, priority = ?, category_id = ?, done = ?, sort_order = ? WHERE id = ?');
            $st->execute([$text, $date, $priority, $catId, $done, $order, $id]);
            respond(200, task_out(find_task($pdo, $id)));

        case 'DELETE': // HAPUS: hapus tugas berdasarkan id
            if ($id <= 0 || !find_task($pdo, $id)) {
                respond(404, ['error' => 'Tugas tidak ditemukan.']);
            }
            $st = $pdo->prepare('DELETE FROM tasks WHERE id = ?');
            $st->execute([$id]);
            respond(200, ['ok' => true]);

        default: // jenis permintaan lain nggak didukung
            respond(405, ['error' => 'Metode tidak didukung.']);
    }
} catch (Throwable $e) {
    // Kalau ada error tak terduga, kirim pesannya
    respond(500, ['error' => 'Gagal: ' . $e->getMessage()]);
}