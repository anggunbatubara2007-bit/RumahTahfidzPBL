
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
    getTransaksi,
    tambahTransaksi,
    ubahTransaksi,
    hapusTransaksi,
} = require("../controllers/keuanganController");

// Folder penyimpanan bukti transaksi
const folderUpload = path.join(
    __dirname,
    "..",
    "uploads",
    "keuangan"
);

if (!fs.existsSync(folderUpload)) {
    fs.mkdirSync(folderUpload, { recursive: true });
}

// Pengaturan penyimpanan file
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, folderUpload);
    },

    filename: (req, file, cb) => {
        const ekstensi = path.extname(file.originalname).toLowerCase();

        const nama = `keuangan-${Date.now()}-${Math.round(
            Math.random() * 1e9
        )}${ekstensi}`;

        cb(null, nama);
    },
});

const upload = multer({
    storage,

    limits: {
        fileSize: 1024 * 1024,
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

// Semua endpoint hanya dapat diakses Admin
router.use(verifyToken, authorizeRoles("Admin"));

// Mengambil seluruh transaksi
router.get("/", getTransaksi);

// Menambahkan transaksi
router.post("/", upload.single("bukti"), tambahTransaksi);

// Mengubah transaksi
router.put("/:id", upload.single("bukti"), ubahTransaksi);

// Menghapus transaksi
router.delete("/:id", hapusTransaksi);

// Penanganan kesalahan unggahan
router.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({
                message: "Ukuran file maksimal 1 MB.",
            });
        }
    }

    if (err) {
        return res.status(400).json({
            message: err.message || "Gagal mengunggah file.",
        });
    }

    next();
});

module.exports = router;
