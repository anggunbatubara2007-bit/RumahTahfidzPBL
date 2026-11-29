
const express = require("express");
const router = express.Router();

const { getAllHafalan } = require("../controllers/hafalanController");

const {
    verifyToken,
    authorizeRoles,
} = require("../middleware/authMiddleware");

// Halaman Hafalan Admin hanya dapat diakses Admin
router.get(
    "/",
    verifyToken,
    authorizeRoles("Admin"),
    getAllHafalan
);

module.exports = router;
