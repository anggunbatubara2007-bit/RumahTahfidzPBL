
const express = require("express");
const router = express.Router();

const {
    getAllHafalan,
    getUstadzDashboard,
    getSantriBimbingan,
    tambahSetoran,
    getProfilHafalanSantri,
} = require("../controllers/hafalanController");

const {
    verifyToken,
    authorizeRoles,
} = require("../middleware/authMiddleware");

// ==========================================
// ADMIN: Seluruh riwayat hafalan
// GET /api/hafalan
// ==========================================
router.get(
    "/",
    verifyToken,
    authorizeRoles("Admin"),
    getAllHafalan
);

// ==========================================
// USTADZ: Dashboard
// GET /api/hafalan/dashboard
// ==========================================
router.get(
    "/dashboard",
    verifyToken,
    authorizeRoles("Ustadz"),
    getUstadzDashboard
);

// ==========================================
// USTADZ: Daftar santri bimbingan
// GET /api/hafalan/santri-bimbingan
// ==========================================
router.get(
    "/santri-bimbingan",
    verifyToken,
    authorizeRoles("Ustadz"),
    getSantriBimbingan
);

// ==========================================
// USTADZ: Tambah setoran
// POST /api/hafalan/setoran
// ==========================================
router.post(
    "/setoran",
    verifyToken,
    authorizeRoles("Ustadz"),
    tambahSetoran
);

// ==========================================
// SANTRI: Profil, target, dan riwayat hafalan
// GET /api/hafalan/profil-saya
// ==========================================
router.get(
    "/profil-saya",
    verifyToken,
    authorizeRoles("Santri"),
    getProfilHafalanSantri
);

module.exports = router;
