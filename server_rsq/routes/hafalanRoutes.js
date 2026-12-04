
const express = require("express");
const router = express.Router();

const {
    getAllHafalan,
    getUstadzDashboard,
    getSantriBimbingan,
    tambahSetoran,
} = require("../controllers/hafalanController");

const {
    verifyToken,
    authorizeRoles,
} = require("../middleware/authMiddleware");

// ADMIN: seluruh riwayat hafalan
router.get(
    "/",
    verifyToken,
    authorizeRoles("Admin"),
    getAllHafalan
);

// USTADZ: dashboard
router.get(
    "/dashboard",
    verifyToken,
    authorizeRoles("Ustadz"),
    getUstadzDashboard
);

// USTADZ: daftar santri bimbingan dan riwayat setoran
router.get(
    "/santri-bimbingan",
    verifyToken,
    authorizeRoles("Ustadz"),
    getSantriBimbingan
);

// USTADZ: tambah setoran
router.post(
    "/setoran",
    verifyToken,
    authorizeRoles("Ustadz"),
    tambahSetoran
);

module.exports = router;
