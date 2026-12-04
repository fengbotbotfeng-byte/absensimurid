const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCLWFEBrSlftPPUoGPeoxAdICyg8rKBqsI",
  authDomain: "absensi-siswa-e8ac3.firebaseapp.com",
  projectId: "absensi-siswa-e8ac3",
  storageBucket: "absensi-siswa-e8ac3.firebasestorage.app",
  messagingSenderId: "472757922068",
  appId: "1:472757922068:web:c9c11c32400d0365357a01"
};
const SCHOOL = { lat: -6.2, lng: 106.8, radius: 500 };
const STATUSES = ["Hadir", "Terlambat", "Sakit", "Izin", "Alpa", "Pulang", "Haid"];
const DB = {
  classes: ["X-A", "X-B"],
  subjects: ["Matematika", "Fisika", "Informatika", "Bahasa Inggris"],
  users: { admin: "Kepala Sekolah", guru: "Bu Sari (Wali Kelas)", siswa: "Abdul Rahman" },
  students: [
    { id: 1, nis: "2024001", name: "Abdul Rahman", cls: "X-A", g: "L" },
    { id: 2, nis: "2024002", name: "Aisyah Putri", cls: "X-A", g: "P" },
    { id: 3, nis: "2024003", name: "Budi Santoso", cls: "X-A", g: "L" },
    { id: 4, nis: "2024004", name: "Citra Dewi", cls: "X-A", g: "P" },
    { id: 5, nis: "2024005", name: "Dimas Pratama", cls: "X-B", g: "L" },
    { id: 6, nis: "2024006", name: "Eka Lestari", cls: "X-B", g: "P" },
    { id: 7, nis: "2024007", name: "Fajar Nugroho", cls: "X-B", g: "L" },
    { id: 8, nis: "2024008", name: "Gita Anjani", cls: "X-B", g: "P" }
  ],
  schedule: [
    ["Senin", "07:00", "Matematika", "Pak Hadi"], ["Senin", "09:00", "Fisika", "Bu Rina"],
    ["Selasa", "07:00", "Informatika", "Pak Dani"], ["Rabu", "08:00", "Bahasa Inggris", "Bu Sari"],
    ["Kamis", "07:00", "Matematika", "Pak Hadi"], ["Jumat", "07:30", "Fisika", "Bu Rina"]
  ],
  notices: [
    ["Ujian Tengah Semester", "UTS dimulai 15 Desember 2026."],
    ["Pembagian Rapor", "Rapor dibagikan 22 Desember 2026."],
    ["Libur Semester", "Libur mulai 28 Desember 2026."]
  ]
};
