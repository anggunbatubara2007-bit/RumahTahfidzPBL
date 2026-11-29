
const db = require("../config/db");

// Menampilkan seluruh riwayat setoran untuk Admin
const getAllHafalan = (req, res) => {
    const sql = `
        SELECT
            st.id_setoran AS id,
            st.id_santri,
            DATE_FORMAT(st.tanggal, '%Y-%m-%d') AS tanggal,
            san.nama AS santri,
            COALESCE(kt.nama_kelompok, '-') AS kelompok,
            st.jenis,
            st.surat_ayat AS surat,
            COALESCE(st.jumlah_halaman, 0) AS halaman,
            u.nama AS nama_ustadz
        FROM setoran st
        INNER JOIN santri san
            ON st.id_santri = san.id_santri
        LEFT JOIN kelompok_tahfidz kt
            ON san.id_kelompok = kt.id_kelompok
        LEFT JOIN ustadz u
            ON st.id_ustadz = u.id_ustadz
        ORDER BY st.tanggal DESC, st.id_setoran DESC
    `;

    db.query(sql, (err, hasil) => {
        if (err) {
            console.error("Gagal mengambil data hafalan:", err.message);

            return res.status(500).json({
                message: "Gagal mengambil riwayat hafalan.",
            });
        }

        const data = hasil.map((item) => ({
            ...item,
            jenis:
                item.jenis === "Murajaah" ||
                item.jenis === "Muraja'ah"
                    ? "Muraja'ah"
                    : item.jenis,
        }));

        const sqlKelompok = `
            SELECT id_kelompok, nama_kelompok
            FROM kelompok_tahfidz
            ORDER BY nama_kelompok ASC
        `;

        db.query(sqlKelompok, (errKelompok, kelompok) => {
            if (errKelompok) {
                console.error(
                    "Gagal mengambil kelompok:",
                    errKelompok.message
                );

                return res.status(500).json({
                    message: "Gagal mengambil daftar kelompok.",
                });
            }

            return res.status(200).json({
                message: "Riwayat hafalan berhasil diambil.",
                data,
                kelompok,
            });
        });
    });
};

module.exports = {
    getAllHafalan,
};
