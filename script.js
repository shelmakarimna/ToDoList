// File ini adalah bagian tampilan (front-end): ngatur tombol, form, daftar tugas,
// dan ngobrol sama database lewat API PHP.
(function () {
  "use strict";

  // Alamat API PHP di Laragon
  var API = "http://localhost/todo/api/tasks.php";
  // Teks prioritas (kunci dari database -> tulisan yang tampil)
  var PRIO = { tinggi: "Tinggi", sedang: "Sedang", rendah: "Rendah" };
  // Angka prioritas, dipakai buat ngurutin (3 = paling penting)
  var PRIO_N = { tinggi: 3, sedang: 2, rendah: 1 };
  var RANGE_LABEL = { all: "Semua tanggal", today: "Hari ini", yesterday: "Kemarin", thisweek: "Minggu ini", lastweek: "Minggu kemarin" };
  var EDIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>';
  var DEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v6M14 11v6"/></svg>';

  /* ---------- Tanggal ---------- */
  function pad(n) { return n < 10 ? "0" + n : "" + n; }   // 5 -> "05"
  function isoOf(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); } 
  function parse(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }            
  function today() { return isoOf(new Date()); }                                                       
  function plus(n) { var d = new Date(); d.setDate(d.getDate() + n); return isoOf(d); }                

  function fmt(iso) {
    var d = parse(iso), o = { day: "numeric", month: "short" };
    if (d.getFullYear() !== new Date().getFullYear()) o.year = "numeric";
    return d.toLocaleDateString("id-ID", o);
  }
  // Keterangan jarak hari: "hari ini", "besok", "3 hari lagi", "2 hari lalu"
  function relative(iso) {
    var diff = Math.round((parse(iso) - parse(today())) / 86400000);
    if (diff === 0) return "hari ini";
    if (diff === 1) return "besok";
    if (diff === -1) return "kemarin";
    return diff > 0 ? diff + " hari lagi" : Math.abs(diff) + " hari lalu";
  }

  /* Minggu dihitung Senin–Minggu */
  function weekStartOffset() { return -((new Date().getDay() + 6) % 7); }
  // Bikin daftar tanggal sesuai filter yang dipilih (hari ini, kemarin, minggu ini, dst)
  function datesInRange() {
    var list = [], s = weekStartOffset(), i; // 📦 ARRAY: "list" itu wadah kosong yang nanti diisi tanggal-tanggal
    if (range === "today") list.push(plus(0));         // push = masukin 1 tanggal ke dalam wadah
    else if (range === "yesterday") list.push(plus(-1));
    else if (range === "thisweek") {
      // 🔁 LOOPING (for): ngulang 7 kali (Senin sampai Minggu), tiap putaran masukin 1 tanggal ke wadah
      for (i = 0; i < 7; i++) list.push(plus(s + i));
    } else if (range === "lastweek") {
      // 🔁 LOOPING (for): sama, tapi buat 7 hari di minggu kemarin
      for (i = 0; i < 7; i++) list.push(plus(s - 7 + i));
    }
    return list;
  }

  /* ---------- Notifikasi kecil ---------- */
  // Ikon untuk tiap jenis notifikasi
  var NOTIF_ICON = {
    add: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6.5 7l1 13h9l1-13"/></svg>',
    done: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    undone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    export: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/></svg>',
    remind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/></svg>',
    error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  // Munculin pesan kecil di pojok layar (misal "Tugas ditambahkan"), hilang sendiri setelah ~3 detik
  function notify(type, text, ms) {
    var box = document.getElementById("toasts");
    var name = text.length > 28 ? text.slice(0, 28) + "…" : text; 
    var msg = {
      add: "Tugas ditambahkan: " + name,
      edit: "Tugas diperbarui: " + name,
      del: "Tugas dihapus: " + name,
      done: "Selesai: " + name,
      undone: "Dibuka lagi: " + name,
      export: text,
      remind: text,
      error: text
    }[type];
    var n = document.createElement("div");
    n.className = "toast " + type;
    var ic = document.createElement("span");
    ic.className = "ti";
    ic.innerHTML = NOTIF_ICON[type];
    var tx = document.createElement("span");
    tx.className = "tt";
    tx.textContent = msg;
    n.appendChild(ic);
    n.appendChild(tx);
    box.appendChild(n);
    // 🔁 LOOPING (while): ngulang terus selama notifikasinya lebih dari 4, tiap putaran hapus yang paling lama. Berhenti kalau tinggal 4
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(function () {
      n.classList.add("leaving");
      setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 220);
    }, ms || 2800); // pengingat tampil lebih lama (ms), notif biasa 2,8 detik
  }

  /* ---------- Data ---------- */
  // 📦 ARRAY: "tasks" itu wadah yang nyimpen SEMUA tugas dari database. Hampir semua tampilan dibuat dari wadah ini
  var tasks = [];
  var tab = "all";
  var range = "all";
  var query = "";
  var editingId = null;
  var editDate = null;
  var shownList = [];
  var dragId = null;       // id kartu yang lagi di-drag
  var newId = null;        // id tugas yang baru ditambah (buat animasi muncul)
  var loaded = false;
  var loadError = "";

  function byId(id) { return tasks.filter(function (t) { return t.id === id; })[0]; } // cari tugas dari id

  function statusOf(t) { return t.done ? "done" : t.date < today() ? "late" : "open"; }
  // Kasih warna kategori yang beda-beda (dihitung dari namanya, jadi selalu sama)
  function catClass(name) {
    var h = 0;
    // 🔁 LOOPING (for): ngulang buat tiap huruf di nama kategori. Tiap huruf diubah jadi angka, lalu dijumlah buat nentuin warna label
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 6;
    return "cat-" + h;
  }

  /* ---------- Database lewat API (PHP + MySQL) ---------- */
  // Fungsi buat ngirim permintaan ke tasks.php.
  // method: GET (lihat) / POST (tambah) / PUT (ubah) / DELETE (hapus)
  function api(method, id, body) {
    var url = API + (id != null ? "?id=" + encodeURIComponent(id) : "");
    return fetch(url, {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    }).catch(function () {
      // gagal nyambung (Laragon belum nyala, dll)
      throw new Error("Tidak bisa terhubung ke server. Pastikan Apache & MySQL di Laragon menyala.");
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        // kalau server balas error (mis. 422), lempar pesannya
        if (!r.ok) throw new Error(j.error || "Terjadi kesalahan pada server.");
        return j;
      });
    });
  }
  // Dipanggil kalau ada permintaan yang gagal: tampilkan pesan error
  function fail(err) {
    notify("error", err && err.message ? err.message : "Terjadi kesalahan.");
    render();
  }
  // Ambil semua tugas dari database waktu halaman dibuka
  function loadTasks() {
    api("GET").then(function (list) {
      tasks = list;
      loaded = true;
      loadError = "";
      render();
      remindNow(); // pas halaman dibuka, langsung ingetin
    }).catch(function (err) {
      loaded = true;
      loadError = err.message;
      render();
    });
  }

  /* ---------- DOM ---------- */
  var $ = function (id) { return document.getElementById(id); };
  // Bikin elemen HTML baru (tag, class, teks)
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // Bikin tombol ikon (ubah / hapus)
  function iconBtn(cls, label, html, onClick) {
    var b = el("button", "icon-btn " + cls);
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.title = label;
    b.innerHTML = html;
    b.addEventListener("click", onClick);
    return b;
  }

  // Bikin satu kartu tugas di daftar
  function buildItem(t) {
    var li = el("li", "task" + (t.done ? " done" : "") + (t.id === newId ? " pop" : ""));

    // Kartu bisa di-drag (tahan lalu geser) buat pindah urutan
    li.draggable = true;
    li.addEventListener("dragstart", function (e) {
      dragId = t.id;
      li.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(t.id));
    });
    li.addEventListener("dragend", function () {
      dragId = null;
      li.classList.remove("dragging");
      clearDrop();
    });
    li.addEventListener("dragover", function (e) {
      var from = byId(dragId);
      if (!from || from.id === t.id || from.done !== t.done) return; // cuma boleh sesama (belum selesai / selesai)
      e.preventDefault();
      var r = li.getBoundingClientRect();
      var after = e.clientY > r.top + r.height / 2; // kursor di separuh bawah kartu = taruh di bawahnya
      clearDrop();
      li.classList.add(after ? "drop-after" : "drop-before"); // garis kuning penanda tempat jatuh
    });
    li.addEventListener("drop", function (e) {
      e.preventDefault();
      var after = li.classList.contains("drop-after");
      clearDrop();
      moveTo(byId(dragId), t, after);
    });

    // Kotak centang bundar: kalau diklik, status selesai disimpan ke database
    var cb = el("input", "check");
    cb.type = "checkbox";
    cb.checked = t.done;
    cb.setAttribute("aria-label", "Tandai selesai: " + t.text);
    cb.addEventListener("change", function () {
      api("PUT", t.id, { done: cb.checked }).then(function (res) {
        t.done = res.done;
        render();
        notify(t.done ? "done" : "undone", t.text);
      }).catch(fail);
    });
    li.appendChild(cb);

    // Nama tugas + info (tanggal, kategori, prioritas)
    var main = el("div", "tmain");
    main.appendChild(el("div", "ttext", t.text));
    var meta = el("div", "tmeta");
    var st = statusOf(t);
    var when = el("span", st === "late" ? "late" : "", fmt(t.date) + (t.done ? "" : " (" + relative(t.date) + ")"));
    meta.appendChild(when);
    if (t.category) meta.appendChild(el("span", "chip " + catClass(t.category), t.category));
    var prio = el("span", "prio p" + PRIO_N[t.priority]);
    var bars = el("span", "bars"); // 3 garis kecil penanda prioritas
    bars.setAttribute("aria-hidden", "true");
    bars.appendChild(el("i")); bars.appendChild(el("i")); bars.appendChild(el("i"));
    prio.appendChild(bars);
    prio.appendChild(document.createTextNode(PRIO[t.priority]));
    meta.appendChild(prio);
    main.appendChild(meta);
    li.appendChild(main);

    // Tombol ubah dan hapus
    var acts = el("div", "acts");
    acts.appendChild(iconBtn("", "Ubah tugas", EDIT, function () { openModal(t.id); }));
    acts.appendChild(iconBtn("del", "Hapus tugas", DEL, function () {
      api("DELETE", t.id).then(function () {
        tasks = tasks.filter(function (x) { return x.id !== t.id; });
        render();
        notify("del", t.text);
      }).catch(fail);
    }));
    li.appendChild(acts);
    return li;
  }

  // Gambar ulang seluruh tampilan (progres, tab, daftar tugas) setiap ada perubahan data
  function render() {
    var tdy = today();
    var done = tasks.filter(function (t) { return t.done; }).length;
    var pct = tasks.length ? Math.round(done / tasks.length * 100) : 0; // persentase selesai

    // warna kotak progres: 0-49% merah, 50-79% kuning, 80-99% hijau tua, 100% hijau muda
    $("s-bar").closest(".tile").className = "tile prog " +
      (pct >= 100 ? "p-full" : pct >= 80 ? "p-high" : pct >= 50 ? "p-mid" : "p-low");
    $("s-pct").textContent = pct + "%";
    $("s-fill").style.width = pct + "%";
    $("s-bar").setAttribute("aria-valuenow", String(pct));
    var late = tasks.filter(function (t) { return statusOf(t) === "late"; }).length; // 📦 ARRAY: filter = hitung tugas yang terlambat
    $("s-done").textContent = done;
    $("s-open").textContent = tasks.length - done - late; // belum selesai tapi belum lewat tanggal
    $("s-late").textContent = late;

    renderReminder(tdy);

    // Saring tugas sesuai filter tanggal dan kata pencarian
    var allowed = range === "all" ? null : datesInRange();
    var base = tasks.filter(function (t) {
      if (allowed && allowed.indexOf(t.date) === -1) return false;
      if (!query) return true;
      return (t.text + " " + t.category).toLowerCase().indexOf(query) !== -1;
    });
    // Hitung angka di tiap tab
    var counts = {
      all: base.length,
      done: base.filter(function (t) { return t.done; }).length,
      open: base.filter(function (t) { return statusOf(t) === "open"; }).length,
      late: base.filter(function (t) { return statusOf(t) === "late"; }).length
    };
    Array.prototype.forEach.call($("tabs").querySelectorAll("button"), function (b) {
      b.setAttribute("aria-selected", String(b.dataset.tab === tab));
      $("t-" + b.dataset.tab).textContent = counts[b.dataset.tab];
    });

    // Saring lagi sesuai tab aktif
    var shown = base.filter(function (t) {
      return tab === "all" || tab === statusOf(t); // tab "done" / "open" / "late" cocok dengan status tugas
    });
    // Urutan: yang belum selesai dulu, lalu tanggal terdekat, lalu prioritas (tinggi → sedang → rendah)
    shown.sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;                        
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;              
      if (PRIO_N[a.priority] !== PRIO_N[b.priority]) return PRIO_N[b.priority] - PRIO_N[a.priority]; // prioritas tinggi di atas
      return a.order - b.order;                                             // kalau sama semua, ikut urutan lama
    });
    shownList = shown;
    $("btn-ekspor").disabled = !shown.length;

    // Tampilkan kartu tugas ke layar
    var ul = $("list");
    ul.textContent = "";
    // 🔁 LOOPING (forEach): ngulang buat SETIAP tugas di wadah, tiap tugas dibikinin satu kartu di layar
    shown.forEach(function (t) { ul.appendChild(buildItem(t)); });
    newId = null; // animasi "muncul" cuma sekali

    var empty = $("kosong");
    empty.hidden = shown.length > 0;
    if (!shown.length) {
      empty.textContent = !loaded ? "Memuat data..."
        : loadError ? loadError
        : !tasks.length ? "Belum ada tugas. Tekan Tambah Tugas untuk membuat yang pertama."
        : query ? "Tidak ada tugas yang cocok dengan pencarian."
        : range !== "all" ? "Tidak ada tugas pada rentang \"" + RANGE_LABEL[range] + "\"."
        : tab === "late" ? "Tidak ada tugas yang terlambat. Mantap!"
        : tab === "open" ? "Tidak ada tugas yang belum selesai."
        : tab === "done" ? "Belum ada tugas yang selesai."
        : "Tidak ada tugas di sini.";
    }

    // Isi saran kategori di kolom Kategori (dari kategori yang sudah pernah dipakai)
    var cats = {};
    tasks.forEach(function (t) { if (t.category) cats[t.category] = true; });
    var dl = $("daftar-kategori");
    dl.textContent = "";
    Object.keys(cats).forEach(function (c) { var o = el("option"); o.value = c; dl.appendChild(o); });
  }

  // Pengingat: tugas HARI INI dan BESOK yang belum selesai. Selalu tampil, hilang hanya kalau tugasnya selesai.
  function renderReminder(tdy) {
    var todayCount = fillReminder("today", tdy, "Semua tugas hari ini sudah selesai.", "Tidak ada tugas hari ini.");
    fillReminder("tomorrow", plus(1), "Semua tugas besok sudah selesai.", "Tidak ada tugas besok.");
    document.title = (todayCount ? "(" + todayCount + ") " : "") + "To Do List"; // jumlah tugas hari ini muncul di tab browser
  }

  // Munculin notif "jangan lupa ngerjain" kalau masih ada tugas hari ini atau yang terlambat
  function remindNow() {
    var tdy = today();
    var nToday = tasks.filter(function (t) { return !t.done && t.date === tdy; }).length;
    var nLate = tasks.filter(function (t) { return statusOf(t) === "late"; }).length;
    if (!nToday && !nLate) return;
    var m = "Jangan lupa ngerjain! ";
    if (nToday) m += nToday + " tugas hari ini";
    if (nToday && nLate) m += " dan ";
    if (nLate) m += nLate + " tugas terlambat";
    notify("remind", m, 8000);
  }

  // Isi satu kolom pengingat (name = "today" / "tomorrow"), mengembalikan jumlah tugas yang belum selesai
  function fillReminder(name, date, msgAllDone, msgNone) {
    var list = tasks.filter(function (t) { return t.date === date && !t.done; });
    var total = tasks.filter(function (t) { return t.date === date; }).length;
    list.sort(function (a, b) { return a.order - b.order; });
    var ul = $("rl-" + name);
    ul.textContent = "";
    list.forEach(function (t) {
      var li = el("li", "rp" + PRIO_N[t.priority]); // rp3/rp2/rp1 = warna garis kiri sesuai prioritas
      li.appendChild(el("span", "r-text", t.text));
      li.appendChild(el("span", "r-prio", PRIO[t.priority]));
      if (t.category) li.appendChild(el("span", "r-cat", t.category));
      ul.appendChild(li);
    });
    $("rc-" + name).textContent = list.length;
    $("rc-" + name).hidden = !list.length;
    $("rm-" + name).textContent = total ? msgAllDone : msgNone;
    $("rm-" + name).hidden = list.length > 0 || !loaded;
    return list.length;
  }

  // Hapus garis kuning penanda tempat jatuh dari semua kartu
  function clearDrop() {
    Array.prototype.forEach.call(document.querySelectorAll(".drop-before, .drop-after"), function (x) {
      x.classList.remove("drop-before", "drop-after");
    });
  }

  // Pindahin kartu "from" ke atas / bawah kartu "target", lalu simpan urutan barunya ke database
  function moveTo(from, target, after) {
    if (!from || from.id === target.id || from.done !== target.done) return;
    // 📦 ARRAY: "group" = wadah berisi kartu-kartu yang statusnya sama (sama-sama belum selesai, atau sama-sama selesai)
    var group = shownList.filter(function (x) { return x.done === from.done; });
    // 📦 ARRAY: "orders" = wadah berisi nomor urut lama dari kartu-kartu tadi
    var orders = group.map(function (x) { return x.order; });
    group.splice(group.indexOf(from), 1);                           // cabut kartu dari posisi lama
    group.splice(group.indexOf(target) + (after ? 1 : 0), 0, from); // sisipkan di posisi baru
    // 📦 ARRAY: "changed" = wadah kosong buat nampung kartu yang nomor urutnya berubah (cuma ini yang disimpan ke database)
    var changed = [];

    // 🔁 LOOPING (forEach): ngulang buat tiap kartu di wadah, bagiin nomor urut yang baru sesuai posisinya sekarang
    group.forEach(function (x, i) {
      if (x.order !== orders[i]) { x.order = orders[i]; changed.push(x); }
    });
    if (!changed.length) return;
    render();
    Promise.all(changed.map(function (x) { return api("PUT", x.id, { order: x.order }); })).catch(function (err) {
      fail(err);
      loadTasks();
    });
  }

  /* ---------- Ekspor Excel ---------- */
  function exportExcel() {
    if (!shownList.length) return;
    if (!window.ExcelJS) { notify("export", "Gagal memuat library Excel (cek koneksi)"); return; }
    var STATUS = { done: "Selesai", late: "Terlambat", open: "Belum selesai" };
    var STATUS_FILL = { done: "FFA9C39B", late: "FFE8806D", open: "FFF2C25B" }; // warna sel status
    var ws, wb = new ExcelJS.Workbook();
    ws = wb.addWorksheet("Daftar Tugas", { views: [{ state: "frozen", ySplit: 4, showGridLines: false }] });
    ws.columns = [
      { width: 6 }, { width: 46 }, { width: 16 }, { width: 13 }, { width: 16 }, { width: 16 }
    ];
    var thin = { style: "thin", color: { argb: "FFCFAE8E" } };
    var border = { top: thin, left: thin, bottom: thin, right: thin };

    // Judul di baris 1
    ws.mergeCells("A1:F1");
    var title = ws.getCell("A1");
    title.value = "Daftar Tugas";
    title.font = { name: "Calibri", size: 18, bold: true, color: { argb: "FF7A3548" } };
    title.alignment = { vertical: "middle" };
    ws.getRow(1).height = 30;

    // Keterangan di baris 2 (filter, tanggal ekspor, total)
    ws.mergeCells("A2:F2");
    var info = ws.getCell("A2");
    info.value = "Filter tanggal: " + RANGE_LABEL[range] + "   |   Diekspor: " +
      new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) +
      "   |   Total: " + shownList.length + " tugas";
    info.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF8A5560" } };

    // Judul kolom di baris 4
    var head = ws.getRow(4);
    head.values = ["No", "Tugas", "Kategori", "Prioritas", "Tanggal", "Status"];
    head.height = 24;
    head.eachCell(function (c) {
      c.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFBF0DC" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF7A3548" } };
      c.alignment = { vertical: "middle", horizontal: "center" };
      c.border = border;
    });

    // Isi data: satu tugas = satu baris
    shownList.forEach(function (t, i) {
      var r = ws.getRow(5 + i);
      var st = statusOf(t);
      r.values = [i + 1, t.text, t.category || "-", PRIO[t.priority], parse(t.date), STATUS[st]];
      r.height = 20;
      r.eachCell(function (c, col) {
        c.font = { name: "Calibri", size: 11, color: { argb: "FF4A1C2B" } };
        c.border = border;
        c.alignment = { vertical: "middle", horizontal: col === 2 ? "left" : "center", wrapText: col === 2, indent: col === 2 ? 1 : 0 };
        if (i % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFBF0DC" } }; // baris belang-belang
      });
      r.getCell(5).numFmt = "dd mmm yyyy";
      var sc = r.getCell(6);
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: STATUS_FILL[st] } };
      sc.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF3D1410" } };
    });

    ws.autoFilter = { from: "A4", to: "F" + (4 + shownList.length) };
    ws.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

    // Bikin file lalu otomatis didownload
    wb.xlsx.writeBuffer().then(function (buf) {
      var blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "daftar-tugas-" + today() + ".xlsx";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      notify("export", "Diekspor ke Excel: " + shownList.length + " tugas");
    }).catch(function () { notify("export", "Ekspor gagal, coba lagi"); });
  }

  /* ---------- Form tambah / ubah ---------- */
  // Kolom yang wajib diisi: nama kunci -> id inputnya
  var FIELDS = { teks: "f-teks", tanggal: "f-tanggal", kat: "f-kat" };
  // Tampilkan peringatan merah di bawah kolom
  function showError(key, msg) {
    var e = $("err-" + key);
    e.textContent = msg;
    e.hidden = false;
    $(FIELDS[key]).classList.add("invalid");
    $(FIELDS[key]).setAttribute("aria-invalid", "true");
  }
  // Hilangkan peringatan satu kolom
  function clearError(key) {
    $("err-" + key).hidden = true;
    $(FIELDS[key]).classList.remove("invalid");
    $(FIELDS[key]).removeAttribute("aria-invalid");
  }
  // Hilangkan peringatan semua kolom
  function clearErrors() { Object.keys(FIELDS).forEach(clearError); }

  // Buka form. Kalau ada id = mode ubah (kolom diisi data lama), kalau kosong = mode tambah
  function openModal(id) {
    editingId = id || null;
    var t = id ? byId(id) : null;
    $("modal-judul").textContent = t ? "Ubah Tugas" : "Tambah Tugas";
    $("f-teks").value = t ? t.text : "";
    $("f-tanggal").value = t ? t.date : today();
    $("f-tanggal").min = today(); // kalender nggak bisa pilih tanggal kemarin
    clearErrors();
    editDate = t ? t.date : null;
    $("f-prio").value = t ? t.priority : "sedang";
    $("f-kat").value = t ? t.category : "";
    $("overlay").hidden = false;
    $("f-teks").focus();
  }
  function closeModal() { $("overlay").hidden = true; editingId = null; }

  // Waktu tombol Simpan ditekan
  $("form").addEventListener("submit", function (e) {
    e.preventDefault(); // jangan reload halaman
    var text = $("f-teks").value.trim();
    var chosen = $("f-tanggal").value;
    var kat = $("f-kat").value.trim();

    // semua kolom wajib diisi; yang kosong diberi peringatan
    clearErrors();
    var firstBad = null; // kolom pertama yang bermasalah, buat difokuskan
    if (!text) { showError("teks", "Nama tugas harus diisi."); firstBad = firstBad || "f-teks"; }
    if (!chosen) {
      showError("tanggal", "Tanggal harus diisi.");
      firstBad = firstBad || "f-tanggal";
    } else if (chosen < today() && chosen !== editDate) {
      showError("tanggal", "Tanggal tidak boleh sebelum hari ini.");
      firstBad = firstBad || "f-tanggal";
    }
    if (!kat) { showError("kat", "Kategori harus diisi."); firstBad = firstBad || "f-kat"; }
    if (firstBad) { $(firstBad).focus(); return; } // ada yang salah -> berhenti, form tetap terbuka

    // Semua benar -> kirim ke database
    var data = {
      text: text,
      date: chosen,
      priority: $("f-prio").value,
      category: kat
    };
    var t = editingId ? byId(editingId) : null;
    var btn = $("form").querySelector('button[type="submit"]');
    btn.disabled = true; // cegah klik dobel
    var req = t ? api("PUT", t.id, data) : api("POST", null, data); // ubah atau tambah
    req.then(function (saved) {
      if (t) {
        t.text = saved.text; t.date = saved.date; t.priority = saved.priority;
        t.category = saved.category; t.done = saved.done;
      } else {
        tasks.push(saved);
        newId = saved.id;
      }
      closeModal();
      render();
      notify(t ? "edit" : "add", saved.text);
    }).catch(function (err) {
      // Kalau server nolak, tampilkan pesannya di kolom yang sesuai
      var m = err.message;
      if (/tanggal/i.test(m)) showError("tanggal", m);
      else if (/kategori/i.test(m)) showError("kat", m);
      else if (/nama tugas/i.test(m)) showError("teks", m);
      else notify("error", m);
    }).then(function () { btn.disabled = false; });
  });

  // Peringatan hilang otomatis waktu kolomnya mulai diketik
  Object.keys(FIELDS).forEach(function (k) {
    $(FIELDS[k]).addEventListener("input", function () { clearError(k); });
  });

  // Pasang aksi ke tombol-tombol
  $("btn-tambah").addEventListener("click", function () { openModal(null); });
  $("btn-batal").addEventListener("click", closeModal);
  $("btn-ekspor").addEventListener("click", exportExcel);
  $("overlay").addEventListener("mousedown", function (e) { if (e.target === $("overlay")) closeModal(); }); // klik area gelap = tutup
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("overlay").hidden) closeModal(); }); // tombol Esc = tutup

  // Klik tab (Semua / Selesai / Belum Selesai / Terlambat)
  $("tabs").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-tab]");
    if (!b) return;
    tab = b.dataset.tab;
    render();
  });
  // Ganti filter tanggal
  $("rentang").addEventListener("change", function (e) { range = e.target.value; render(); });
  // Ketik di kolom cari
  $("cari").addEventListener("input", function (e) { query = e.target.value.trim().toLowerCase(); render(); });

  // Awal halaman dibuka: tampilkan tanggal hari ini, gambar tampilan, lalu ambil data dari database
  $("tanggal").textContent = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  render();
  loadTasks();
  setInterval(remindNow, 30 * 60000); // ingetin lagi tiap 30 menit
  setInterval(render, 60000); // segarkan tiap menit, jadi pengingat ikut ganti kalau lewat tengah malam
})();