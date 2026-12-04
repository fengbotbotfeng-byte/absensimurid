const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const todayKey = () => new Date().toISOString().slice(0, 10);
const MENU = [["dashboard", "📊 Dashboard"], ["attendance", "✅ Absensi"], ["scan", "📷 Scan & Wajah"], ["leave", "📝 Izin"], ["reports", "📑 Laporan"], ["timetable", "🗓️ Jadwal"], ["notice", "📢 Notice Board"], ["settings", "⚙️ Pengaturan"]];
let chart = null, scanner = null, stream = null, page = "dashboard";

function seed() {
  const att = {}, pool = ["Hadir", "Hadir", "Hadir", "Hadir", "Terlambat", "Sakit", "Izin", "Alpa"];
  for (let d = 1; d <= 25; d++) {
    const dt = new Date(); dt.setDate(dt.getDate() - d);
    if (dt.getDay() % 6 === 0) continue;
    const k = dt.toISOString().slice(0, 10); att[k] = {};
    DB.students.forEach(s => att[k][s.id] = { s: pool[(s.id * 7 + d * 3) % pool.length], note: "" });
  }
  return { att, leaves: [], role: "admin", tpl: "Pemberitahuan: Anak Anda [Nama] telah [Status] pada pukul [Waktu]." };
}
let S; try { S = JSON.parse(localStorage.getItem("srms")) || seed(); } catch { S = seed(); }
const save = () => { try { localStorage.setItem("srms", JSON.stringify(S)); } catch { toast("Penyimpanan lokal penuh", "err"); } };

function toast(m, t = "") { const e = document.createElement("div"); e.className = "toast " + t; e.textContent = m; $("#toasts").append(e); setTimeout(() => e.remove(), 3500); }
const loading = on => $("#load").style.display = on ? "grid" : "none";
const canEdit = () => S.role !== "siswa";
const visible = () => DB.students.filter(s => (S.role !== "siswa" || s.id === 1) && s.name.toLowerCase().includes($("#q").value.toLowerCase()));
const badge = s => `<span class="b ${esc(s)}">${esc(s || "-")}</span>`;

function mark(id, status, note = "") {
  if (!STATUSES.includes(status)) return toast("Status tidak valid", "err");
  const st = DB.students.find(x => x.id === id); if (!st) return toast("Siswa tidak ditemukan", "err");
  if (status === "Haid" && st.g !== "P") return toast("Opsi Haid hanya untuk siswa perempuan", "err");
  (S.att[todayKey()] ??= {})[id] = { s: status, note };
  save();
  if (["Hadir", "Terlambat", "Alpa"].includes(status)) notify(st, status);
}
function notify(st, status) {
  const msg = S.tpl.replace("[Nama]", st.name).replace("[Status]", status).replace("[Waktu]", new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
  toast("📲 WA/SMS/Email (simulasi): " + msg);
}
function totals(ids) {
  const t = { Hadir: 0, Terlambat: 0, Sakit: 0, Izin: 0, Alpa: 0 };
  Object.values(S.att).forEach(day => Object.entries(day).forEach(([id, r]) => { if (ids.includes(+id) && r.s in t) t[r.s]++; }));
  return t;
}
const pct = t => { const n = Object.values(t).reduce((a, b) => a + b, 0); return n ? Math.round((t.Hadir + t.Terlambat) / n * 100) : 0; };

const views = {
  dashboard() {
    const ids = visible().map(s => s.id), t = totals(ids), p = pct(t);
    const card = (l, v, c) => `<div class="card"><small>${l}</small><b class="n" style="color:${c}">${v}</b></div>`;
    const rows = ids.map(id => DB.students.find(s => s.id === id)).slice(0, 5).map(s => `<tr><td>${esc(s.name)}</td><td>${esc(s.cls)}</td><td>${badge(S.att[todayKey()]?.[s.id]?.s)}</td></tr>`).join("");
    return `<div class="hero"><h2>Selamat Datang, ${esc(DB.users[S.role])}! 👋</h2><p>Pantau kehadiran siswa hari ini.</p></div>
    <div class="grid stats">${card("Hadir", t.Hadir, "#16a34a")}${card("Terlambat", t.Terlambat, "#ca8a04")}${card("Sakit/Izin", t.Sakit + t.Izin, "#2563EB")}${card("Alpa", t.Alpa, "#dc2626")}${card("Kehadiran", p + "%", "#2563EB")}</div>
    <div class="grid two"><div class="card"><h3>Absensi Hari Ini</h3><div class="tw"><table><tr><th>Nama</th><th>Kelas</th><th>Status</th></tr>${rows || "<tr><td>Tidak ada data</td></tr>"}</table></div></div>
    <div class="card"><h3>Performance Overview</h3><canvas id="ch" height="200"></canvas><h2 style="text-align:center">${p}%</h2></div></div>`;
  },
  attendance() {
    const rows = visible().map(s => { const r = S.att[todayKey()]?.[s.id]; return `<tr><td>${esc(s.nis)}</td><td>${esc(s.name)}</td><td>${badge(r?.s)}</td><td>${canEdit() ? `<select data-id="${s.id}" class="st"><option value="">Pilih</option>${STATUSES.filter(x => x !== "Haid" || s.g === "P").map(x => `<option ${r?.s === x ? "selected" : ""}>${x}</option>`).join("")}</select>` : "-"}</td></tr>`; }).join("");
    return `<div class="card"><h3>Absensi ${todayKey()}</h3>${canEdit() ? "" : "<p>Mode lihat saja.</p>"}<div class="tw"><table><tr><th>NIS</th><th>Nama</th><th>Status</th><th>Ubah</th></tr>${rows}</table></div></div>`;
  },
  scan() {
    return `<div class="grid two"><div class="card"><h3>QR / Barcode</h3><div id="reader"></div><button id="qrs">Mulai Scan</button><h3 style="margin-top:14px">Tap Kartu (simulasi RFID/NFC)</h3><div class="row"><input id="nis" placeholder="NIS kartu"><button id="tap">Tap</button></div></div>
    <div class="card"><h3>Wajah & Lokasi</h3><video id="cam" autoplay playsinline muted></video><div class="row"><button id="camb">Buka Kamera</button><button id="ver">Verifikasi</button></div><p id="vr"></p><small>Pencocokan wajah masih simulasi (belum ada model nyata).</small></div></div>`;
  },
  leave() {
    const mine = S.leaves.filter(l => S.role !== "siswa" || l.sid === 1);
    const rows = mine.map((l, i) => `<tr><td>${esc(l.name)}</td><td>${esc(l.date)}</td><td>${esc(l.type)}</td><td>${esc(l.note)}</td><td>${l.proof ? `<img src="${l.proof}" width="40" alt="bukti">` : "-"}</td><td>${badge(l.st)}</td><td>${canEdit() && l.st === "Menunggu" ? `<button class="g" data-ap="${i}">Setujui</button> <button class="r" data-rj="${i}">Tolak</button>` : ""}</td></tr>`).join("");
    return `<div class="grid two"><div class="card"><h3>Ajukan Izin</h3><label>Tanggal<input type="date" id="ld" required></label><label>Jenis<select id="lt"><option>Sakit</option><option>Izin</option><option>Haid</option></select></label><label>Bukti (foto, maks 1 MB)<input type="file" id="lf" accept="image/png,image/jpeg"></label><label>Keterangan<textarea id="ln" maxlength="200"></textarea></label><button id="ls">Kirim</button></div>
    <div class="card"><h3>Daftar Pengajuan</h3><div class="tw"><table><tr><th>Nama</th><th>Tgl</th><th>Jenis</th><th>Ket</th><th>Bukti</th><th>Status</th><th></th></tr>${rows}</table></div></div></div>`;
  },
  reports() {
    return `<div class="card"><h3>Laporan Rekap</h3><div class="row"><input type="month" id="rm" value="${todayKey().slice(0, 7)}"><select id="rc"><option value="">Semua Kelas</option>${DB.classes.map(c => `<option>${c}</option>`).join("")}</select><select id="rs">${DB.subjects.map(c => `<option>${c}</option>`).join("")}</select><button id="rx">Export Excel</button><button id="rp">Export PDF</button></div><div id="rt" class="tw"></div></div>`;
  },
  timetable() { return `<div class="card"><h3>Jadwal</h3><table><tr><th>Hari</th><th>Jam</th><th>Mapel</th><th>Guru</th></tr>${DB.schedule.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div>`; },
  notice() { return DB.notices.map(n => `<div class="card" style="margin-bottom:12px"><b>${esc(n[0])}</b><p>${esc(n[1])}</p></div>`).join(""); },
  settings() {
    return `<div class="card"><h3>Notifikasi Orang Tua</h3><label>Template<textarea id="tp" maxlength="200">${esc(S.tpl)}</textarea></label><div class="row"><button id="tps">Simpan</button><button id="sync">☁️ Sync Cloud</button><button class="r" id="rst">Reset Data</button></div></div>`;
  }
};

function reportRows() {
  const m = $("#rm").value, c = $("#rc").value;
  return DB.students.filter(s => (!c || s.cls === c) && (S.role !== "siswa" || s.id === 1)).map(s => {
    const t = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
    Object.entries(S.att).filter(([k]) => k.startsWith(m)).forEach(([, d]) => { const r = d[s.id]; if (r && r.s in t) t[r.s]++; });
    const n = t.Hadir + t.Sakit + t.Izin + t.Alpa;
    return { Nama: s.name, NIS: s.nis, Hadir: t.Hadir, Sakit: t.Sakit, Izin: t.Izin, Alpa: t.Alpa, Persentase: (n ? Math.round(t.Hadir / n * 100) : 0) + "%" };
  });
}
function drawReport() {
  const r = reportRows(), k = ["Nama", "NIS", "Hadir", "Sakit", "Izin", "Alpa", "Persentase"];
  $("#rt").innerHTML = `<table id="rtab"><tr>${k.map(x => `<th>${x}</th>`).join("")}</tr>${r.map(o => `<tr>${k.map(x => `<td>${esc(o[x])}</td>`).join("")}</tr>`).join("")}</table>`;
}

function stopMedia() { try { scanner?.isScanning && scanner.stop(); } catch {} scanner = null; stream?.getTracks().forEach(t => t.stop()); stream = null; }
function go(p) {
  stopMedia(); chart?.destroy(); chart = null; page = p;
  $("#nav").innerHTML = MENU.map(([k, l]) => `<a data-p="${k}" class="${k === p ? "on" : ""}">${l}</a>`).join("") + `<a data-p="logout">🚪 Logout</a>`;
  const v = $("#view"); v.style.animation = "none"; v.offsetHeight; v.style.animation = "";
  v.innerHTML = views[p](); $("#who").textContent = DB.users[S.role]; $("#side").classList.remove("open");
  if (p === "dashboard") { const t = totals(visible().map(s => s.id)); chart = new Chart($("#ch"), { type: "doughnut", data: { labels: Object.keys(t), datasets: [{ data: Object.values(t), backgroundColor: ["#22c55e", "#eab308", "#3b82f6", "#a855f7", "#ef4444"] }] }, options: { cutout: "70%", plugins: { legend: { position: "bottom" } } } }); }
  if (p === "reports") { drawReport(); ["rm", "rc"].forEach(i => $("#" + i).onchange = drawReport); }
}

document.addEventListener("click", async e => {
  const t = e.target, d = t.dataset;
  if (d.p) { if (d.p === "logout") { S.role = "siswa"; $("#role").value = "siswa"; save(); toast("Anda keluar (kembali ke peran Siswa)"); go("dashboard"); } else go(d.p); }
  if (t.id === "burger") $("#side").classList.toggle("open");
  if (d.ap || d.rj) {
    if (!canEdit()) return toast("Tidak diizinkan", "err");
    const l = S.leaves[d.ap ?? d.rj], ok = d.ap !== undefined; l.st = ok ? "Disetujui" : "Ditolak";
    if (ok) (S.att[l.date] ??= {})[l.sid] = { s: l.type === "Haid" ? "Haid" : l.type, note: "Izin disetujui" };
    save(); toast(ok ? "Izin disetujui, absensi diperbarui" : "Izin ditolak", ok ? "ok" : ""); go("leave");
  }
  if (t.id === "ls") {
    const date = $("#ld").value, type = $("#lt").value, f = $("#lf").files[0];
    if (!date) return toast("Tanggal wajib diisi", "err");
    if (type === "Haid" && DB.students[0].g !== "P" && S.role === "siswa") return toast("Opsi Haid hanya untuk siswa perempuan", "err");
    const done = proof => { S.leaves.push({ sid: 1, name: DB.students[0].name, date, type, note: $("#ln").value.slice(0, 200), proof, st: "Menunggu" }); save(); toast("Pengajuan terkirim", "ok"); go("leave"); };
    if (!f) return done("");
    if (!["image/png", "image/jpeg"].includes(f.type) || f.size > 1048576) return toast("Bukti harus PNG/JPG maks 1 MB", "err");
    const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(f);
  }
  if (t.id === "qrs") {
    try { scanner = new Html5Qrcode("reader"); await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 200 }, txt => { const s = DB.students.find(x => x.nis === txt.trim()); if (s) { mark(s.id, "Hadir"); toast(s.name + " tercatat Hadir", "ok"); } else toast("QR tidak dikenal", "err"); }); }
    catch { toast("Kamera tidak bisa diakses", "err"); }
  }
  if (t.id === "tap") { const s = DB.students.find(x => x.nis === $("#nis").value.trim()); if (!canEdit()) return toast("Tidak diizinkan", "err"); s ? (mark(s.id, "Hadir"), toast("Kartu terbaca: " + s.name, "ok")) : toast("Kartu tidak dikenal", "err"); }
  if (t.id === "camb") { try { stream = await navigator.mediaDevices.getUserMedia({ video: true }); $("#cam").srcObject = stream; } catch { toast("Kamera ditolak/tidak tersedia", "err"); } }
  if (t.id === "ver") {
    if (!stream) return toast("Buka kamera dulu", "err");
    navigator.geolocation.getCurrentPosition(p => {
      const R = 6371000, r = x => x * Math.PI / 180, a = Math.sin(r(p.coords.latitude - SCHOOL.lat) / 2) ** 2 + Math.cos(r(SCHOOL.lat)) * Math.cos(r(p.coords.latitude)) * Math.sin(r(p.coords.longitude - SCHOOL.lng) / 2) ** 2;
      const dist = 2 * R * Math.asin(Math.sqrt(a)), ok = dist <= SCHOOL.radius;
      $("#vr").innerHTML = `✅ Wajah Cocok (simulasi) · ${ok ? "✅ Lokasi Sesuai" : "❌ Lokasi di luar area (" + Math.round(dist) + " m)"}`;
      if (ok) { mark(1, "Hadir"); toast("Absensi wajah berhasil", "ok"); } else toast("Lokasi tidak sesuai", "err");
    }, () => toast("Izin lokasi ditolak", "err"));
  }
  if (t.id === "rx") { const ws = XLSX.utils.json_to_sheet(reportRows()), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Rekap"); loading(true); setTimeout(() => { XLSX.writeFile(wb, "rekap-absensi.xlsx"); loading(false); toast("Excel diekspor", "ok"); }, 600); }
  if (t.id === "rp") { loading(true); try { const c = await html2canvas($("#rtab")), pdf = new jspdf.jsPDF("l", "mm", "a4"); pdf.text("Rekap Absensi", 14, 12); pdf.addImage(c.toDataURL("image/png"), "PNG", 10, 18, 277, 277 * c.height / c.width); pdf.save("rekap-absensi.pdf"); toast("PDF diekspor", "ok"); } catch { toast("Gagal ekspor PDF", "err"); } loading(false); }
  if (t.id === "tps") { if (!canEdit()) return toast("Tidak diizinkan", "err"); S.tpl = $("#tp").value.slice(0, 200); save(); toast("Template disimpan", "ok"); }
  if (t.id === "rst") { if (S.role !== "admin") return toast("Hanya Admin", "err"); if (confirm("Hapus semua data lokal?")) { localStorage.removeItem("srms"); S = seed(); go("dashboard"); toast("Data direset"); } }
  if (t.id === "sync") {
    if (S.role !== "admin") return toast("Hanya Admin yang boleh sync", "err");
    loading(true);
    try {
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      await firebase.auth().signInAnonymously();
      const { leaves, att, tpl } = S; // proof images dipangkas agar < 1 MB per dokumen
      await firebase.firestore().collection("srms").doc("state").set({ att: JSON.stringify(att), leaves: JSON.stringify(leaves.map(l => ({ ...l, proof: "" }))), tpl, at: firebase.firestore.FieldValue.serverTimestamp() });
      toast("Sinkronisasi Berhasil", "ok");
    } catch (err) { toast("Sync gagal: " + (err.code || "periksa koneksi & Rules"), "err"); }
    loading(false);
  }
});
document.addEventListener("change", e => { if (e.target.classList.contains("st")) { if (!canEdit()) return toast("Tidak diizinkan", "err"); mark(+e.target.dataset.id, e.target.value); toast("Status diperbarui", "ok"); go("attendance"); } });
$("#role").onchange = e => { S.role = e.target.value; save(); go(page); };
$("#q").oninput = () => { if (["dashboard", "attendance"].includes(page)) go(page); };
$("#role").value = S.role; go("dashboard");
