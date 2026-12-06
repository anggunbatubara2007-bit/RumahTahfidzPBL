
const db = require("../config/db");

// Mengambil profil Santri yang sedang login
const getProfilSantri = (req, res) => {
    const idPengguna = req.user.id_pengguna;

    const sql = `
        SELECT
            s.id_santri,
            s.id_pengguna,
            s.nis,
            s.nama,
            s.status,
            s.id_kelompok,
            k.nama_kelompok,
            u.id_ustadz,
            u.nama AS nama_ustadz
        FROM santri s
        LEFT JOIN kelompok_tahfidz k
            ON s.id_kelompok = k.id_kelompok
        LEFT JOIN ustadz u
            ON k.id_ustadz = u.id_ustadz
        WHERE s.id_pengguna = ?
        LIMIT 1
    `;

    db.query(sql, [idPengguna], (err, results) => {
        if (err) {
            console.error("Gagal mengambil profil Santri:", err.message);

            return res.status(500).json({
                message: "Gagal mengambil data profil Santri.",
                error: err.message,
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Data profil Santri tidak ditemukan.",
            });
        }

        const data = results[0];

        return res.status(200).json({
            message: "Profil Santri berhasil diambil.",
            santri: {
                id_santri: data.id_santri,
                id_pengguna: data.id_pengguna,
                nama: data.nama,
                nis: data.nis,
                status: data.status,
                id_kelompok: data.id_kelompok,
                kelompok: data.nama_kelompok || "-",
                id_ustadz: data.id_ustadz,
                ustadz: data.nama_ustadz || "-",
            },
        });
    });
};

module.exports = {
    getProfilSantri,
};
