
const express = require("express");
const router = express.Router();

const {
    verifyToken,
    authorizeRoles,
} = require("../middleware/authMiddleware");

const {
    getProfilSantri,
} = require("../controllers/santriController");

// Profil Santri yang sedang login
router.get(
    "/profil",
    verifyToken,
    authorizeRoles("Santri"),
    getProfilSantri
);

module.exports = router;
