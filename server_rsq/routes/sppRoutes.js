
const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const router = express.Router();

const {
    verifyToken,
    authorizeRoles,
} = require("../middleware/authMiddleware");

const {
    getDataSpp,
    getVerifikasi,
    prosesVerifikasi,
    previewTagihan,
    simpanPengaturan,
    buatTagihanOtomatis,
} = require("../controllers/sppController");

const {
    getPembayaranSantri,
    uploadBuktiSantri,
} = require("../controllers/santriSppController");

// Folder penyimpanan bukti pembayaran SPP.
const folderUpload = path.join(
    __dirname,
    "..",
    "uploads",
    "spp"
);

if (!fs.existsSync(folderUpload)) {
    fs.mkdirSync(folderUpload, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, folderUpload);
    },

    filename: (req, file, cb) => {
        const ekstensi = path.extname(file.originalname).toLowerCase();

        const namaFile = `spp-${Date.now()}-${Math.round(
            Math.random() * 1e9
        )}${ekstensi}`;

        cb(null, namaFile);
    },
});

const upload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024,
    },
    fileFilter: (req, file, cb) => {
        const tipeDiizinkan = [
            "image/jpeg",
            "image/png",
            "application/pdf",
        ];

        if (!tipeDiizinkan.includes(file.mimetype)) {
            return cb(
                new Error("Format file harus JPG, PNG, atau PDF.")
            );
        }

        cb(null, true);
    },
});

// =====================================================
// ENDPOINT KHUSUS SANTRI
// =====================================================

// Mengambil tagihan dan riwayat pembayaran Santri login.
router.get(
    "/santri",
    verifyToken,
    authorizeRoles("Santri"),
    getPembayaranSantri
);

// Mengunggah bukti pembayaran milik Santri login.
router.post(
    "/santri/:idTagihan/bukti",
    verifyToken,
    authorizeRoles("Santri"),
    upload.single("bukti"),
    uploadBuktiSantri
);

// =====================================================
// ENDPOINT KHUSUS ADMIN
// =====================================================

// Mengambil data SPP dan tagihan.
router.get(
    "/",
    verifyToken,
    authorizeRoles("Admin"),
    getDataSpp
);

// Preview tagihan.
router.get(
    "/preview",
    verifyToken,
    authorizeRoles("Admin"),
    previewTagihan
);

// Data verifikasi pembayaran.
router.get(
    "/verifikasi",
    verifyToken,
    authorizeRoles("Admin"),
    getVerifikasi
);

// Proses persetujuan atau penolakan pembayaran.
router.put(
    "/pembayaran/:id/verifikasi",
    verifyToken,
    authorizeRoles("Admin"),
    prosesVerifikasi
);

// Pengaturan SPP.
router.post(
    "/pengaturan",
    verifyToken,
    authorizeRoles("Admin"),
    simpanPengaturan
);

// Pembuatan tagihan otomatis.
router.post(
    "/tagihan/otomatis",
    verifyToken,
    authorizeRoles("Admin"),
    buatTagihanOtomatis
);

// Penanganan kesalahan upload.
router.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({
                message: "Ukuran file maksimal 5 MB.",
            });
        }

        return res.status(400).json({
            message: err.message || "Gagal mengunggah file.",
        });
    }

    if (err) {
        return res.status(400).json({
            message: err.message || "Gagal mengunggah file.",
        });
    }

    next();
});

module.exports = router;
