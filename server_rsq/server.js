
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const path = require("path");
const db = require("./config/db");

// Routes
const authRoutes = require("./routes/authRoutes");
const penggunaRoutes = require("./routes/penggunaRoutes");
const adminDashboardRoutes = require("./routes/adminDashboardRoutes");
const kelompokRoutes = require("./routes/kelompokRoutes");
const hafalanRoutes = require("./routes/hafalanRoutes");
const sppRoutes = require("./routes/sppRoutes");
const keuanganRoutes = require("./routes/keuanganRoutes");
const santriRoutes = require("./routes/santriRoutes");

// Middleware autentikasi
const {
    verifyToken,
    authorizeRoles,
} = require("./middleware/authMiddleware");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware utama
app.use(cors());
app.use(express.json());

// Akses file bukti transaksi
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Menghubungkan routes
app.use("/api/auth", authRoutes);
app.use("/api/pengguna", penggunaRoutes);
app.use("/api/admin", adminDashboardRoutes);
app.use("/api/kelompok", kelompokRoutes);
app.use("/api/hafalan", hafalanRoutes);
app.use("/api/spp", sppRoutes);
app.use("/api/keuangan", keuanganRoutes);
app.use("/api/santri", santriRoutes);

// =====================================
// ENDPOINT PENGUJIAN ROLE
// =====================================

app.get(
    "/api/admin/test",
    verifyToken,
    authorizeRoles("Admin"),
    (req, res) => {
        res.json({
            message: "Akses berhasil! Kamu login sebagai Admin.",
            user: req.user,
        });
    }
);

app.get(
    "/api/ustadz/test",
    verifyToken,
    authorizeRoles("Ustadz"),
    (req, res) => {
        res.json({
            message: "Akses berhasil! Kamu login sebagai Ustadz.",
            user: req.user,
        });
    }
);

app.get(
    "/api/santri/test",
    verifyToken,
    authorizeRoles("Santri"),
    (req, res) => {
        res.json({
            message: "Akses berhasil! Kamu login sebagai Santri.",
            user: req.user,
        });
    }
);

// =====================================
// ENDPOINT UTAMA
// =====================================

app.get("/", (req, res) => {
    res.json({
        message: "Backend Aplikasi Pondok Tahfidz RSQ Berhasil Berjalan",
    });
});

// =====================================
// MENGUJI KONEKSI DATABASE
// =====================================

app.get("/test-db", (req, res) => {
    db.query("SELECT 1 AS hasil", (err, results) => {
        if (err) {
            return res.status(500).json({
                message: "Koneksi database gagal",
                error: err.message,
            });
        }

        res.json({
            message: "Database RSQ berhasil terhubung!",
            data: results,
        });
    });
});

// =====================================
// MENGECEK DAFTAR TABEL DATABASE
// =====================================

app.get("/api/tables", (req, res) => {
    db.query("SHOW TABLES", (err, results) => {
        if (err) {
            return res.status(500).json({
                message: "Gagal mengambil daftar tabel",
                error: err.message,
            });
        }

        res.json({
            message: "Daftar tabel database RSQ",
            data: results,
        });
    });
});

// =====================================
// MENJALANKAN SERVER
// =====================================

app.listen(PORT, () => {
    console.log(`Server RSQ berjalan di http://localhost:${PORT}`);
});
