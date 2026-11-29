
const express = require("express");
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

// Semua endpoint SPP hanya dapat diakses Admin.
router.use(verifyToken, authorizeRoles("Admin"));

// Data SPP
router.get("/", getDataSpp);
router.get("/preview", previewTagihan);

// Verifikasi pembayaran
router.get("/verifikasi", getVerifikasi);
router.put("/pembayaran/:id/verifikasi", prosesVerifikasi);

// Pengaturan dan pembuatan tagihan
router.post("/pengaturan", simpanPengaturan);
router.post("/tagihan/otomatis", buatTagihanOtomatis);

module.exports = router;
