
const db = require("../config/db");

const TARGET_BULANAN = 20;
const koneksi = db.promise();

const NILAI_ANGKA = {
    A: 4.00,
    "B+": 3.50,
    B: 3.00,
    "C+": 2.50,
    C: 2.00,
    D: 1.00,
};

const NILAI_HURUF = {
    "4.00": "A",
    "3.50": "B+",
    "3.00": "B",
    "2.50": "C+",
    "2.00": "C",
    "1.00": "D",
};

// Mengubah nilai angka database menjadi nilai huruf.
const ubahNilaiKeHuruf = (nilai) => {
    if (nilai === null || nilai === undefined || nilai === "") {
        return null;
    }

    const teks = String(nilai).trim().toUpperCase();

    // Jika sudah berupa huruf, langsung gunakan.
    if (Object.keys(NILAI_ANGKA).includes(teks)) {
        return teks;
    }

    const angka = Number(teks);

    if (Number.isNaN(angka)) {
        return "-";
    }

    return NILAI_HURUF[angka.toFixed(2)] || "-";
};

const ubahJenis = (jenis) =>
    jenis === "Muraja'ah" || jenis === "Murajaah"
        ? "Murajaah"
        : jenis;

// ==========================================
// ADMIN: Seluruh riwayat setoran
// ==========================================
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
            st.nilai,
            st.catatan,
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
            jenis: ubahJenis(item.jenis),
            halaman: Number(item.halaman),
            nilai: ubahNilaiKeHuruf(item.nilai),
        }));

        const sqlKelompok = `
            SELECT id_kelompok, nama_kelompok
            FROM kelompok_tahfidz
            ORDER BY nama_kelompok ASC
        `;

        db.query(sqlKelompok, (errKelompok, kelompok) => {
            if (errKelompok) {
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

// ==========================================
// USTADZ: Dashboard
// ==========================================
const getUstadzDashboard = async (req, res) => {
    try {
        const [dataUstadz] = await koneksi.query(
            `
            SELECT
                u.id_ustadz,
                u.nama,
                u.status,
                GROUP_CONCAT(
                    DISTINCT kt.nama_kelompok
                    ORDER BY kt.nama_kelompok
                    SEPARATOR ', '
                ) AS kelompok
            FROM ustadz u
            LEFT JOIN kelompok_tahfidz kt
                ON u.id_ustadz = kt.id_ustadz
            WHERE u.id_pengguna = ?
            GROUP BY u.id_ustadz, u.nama, u.status
            LIMIT 1
            `,
            [req.user.id_pengguna]
        );

        if (!dataUstadz.length) {
            return res.status(404).json({
                message: "Data Ustadz tidak ditemukan.",
            });
        }

        const ustadz = dataUstadz[0];
        const idUstadz = ustadz.id_ustadz;

        const [dataStatistik] = await koneksi.query(
            `
            SELECT
                COUNT(DISTINCT s.id_santri) AS jumlah_santri,
                (
                    SELECT COUNT(*)
                    FROM setoran st
                    WHERE st.id_ustadz = ?
                      AND st.tanggal = CURDATE()
                ) AS setoran_hari_ini
            FROM kelompok_tahfidz kt
            LEFT JOIN santri s
                ON s.id_kelompok = kt.id_kelompok
               AND s.status = 'Aktif'
            WHERE kt.id_ustadz = ?
            `,
            [idUstadz, idUstadz]
        );

        const [dataTarget] = await koneksi.query(
            `
            SELECT
                COUNT(DISTINCT th.id_santri) AS jumlah_santri_bertarget,
                COALESCE(SUM(th.target_halaman), 0) AS total_target,
                COALESCE(SUM(th.halaman_tercapai), 0) AS halaman_tercapai,
                COUNT(
                    DISTINCT CASE
                        WHEN th.status_beasiswa = 'Tertinggal'
                        THEN th.id_santri
                    END
                ) AS santri_tertinggal,
                COUNT(
                    DISTINCT CASE
                        WHEN th.status_beasiswa = 'Tercapai'
                        THEN th.id_santri
                    END
                ) AS santri_mencapai_target
            FROM target_hafalan th
            INNER JOIN santri s
                ON th.id_santri = s.id_santri
            INNER JOIN kelompok_tahfidz kt
                ON s.id_kelompok = kt.id_kelompok
            WHERE kt.id_ustadz = ?
              AND s.status = 'Aktif'
              AND th.bulan >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
              AND th.bulan < DATE_ADD(
                  DATE_FORMAT(CURDATE(), '%Y-%m-01'),
                  INTERVAL 1 MONTH
              )
            `,
            [idUstadz]
        );

        const [setoranTerbaru] = await koneksi.query(
            `
            SELECT
                st.id_setoran,
                st.id_santri,
                san.nama AS nama_santri,
                COALESCE(kt.nama_kelompok, '-') AS kelompok,
                st.jenis,
                st.surat_ayat,
                COALESCE(st.jumlah_halaman, 0) AS jumlah_halaman,
                st.nilai,
                DATE_FORMAT(st.tanggal, '%Y-%m-%d') AS tanggal,
                st.catatan
            FROM setoran st
            INNER JOIN santri san
                ON st.id_santri = san.id_santri
            LEFT JOIN kelompok_tahfidz kt
                ON san.id_kelompok = kt.id_kelompok
            WHERE st.id_ustadz = ?
              AND kt.id_ustadz = ?
            ORDER BY st.tanggal DESC, st.id_setoran DESC
            LIMIT 5
            `,
            [idUstadz, idUstadz]
        );

        const target = dataTarget[0];

        const persentaseCapaian =
            Number(target.total_target) > 0
                ? Math.min(
                    100,
                    Math.round(
                        (Number(target.halaman_tercapai) /
                            Number(target.total_target)) * 100
                    )
                )
                : 0;

        return res.status(200).json({
            message: "Dashboard Ustadz berhasil diambil.",
            ustadz: {
                id_ustadz: ustadz.id_ustadz,
                nama: ustadz.nama,
                status: ustadz.status,
                kelompok: ustadz.kelompok || "-",
            },
            statistik: {
                jumlah_santri: Number(dataStatistik[0].jumlah_santri),
                setoran_hari_ini: Number(dataStatistik[0].setoran_hari_ini),
                target_bulanan: Number(target.total_target),
                halaman_tercapai: Number(target.halaman_tercapai),
                persentase_capaian: persentaseCapaian,
                santri_tertinggal: Number(target.santri_tertinggal),
                santri_mencapai_target: Number(target.santri_mencapai_target),
            },
            setoranTerbaru: setoranTerbaru.map((item) => ({
                ...item,
                jenis: ubahJenis(item.jenis),
                jumlah_halaman: Number(item.jumlah_halaman),
                nilai: ubahNilaiKeHuruf(item.nilai),
            })),
        });
    } catch (err) {
        console.error("Gagal mengambil dashboard Ustadz:", err.message);
        return res.status(500).json({
            message: "Terjadi kesalahan saat mengambil dashboard Ustadz.",
        });
    }
};

// ==========================================
// USTADZ: Daftar santri bimbingan dan riwayat
// GET /api/hafalan/santri-bimbingan
// ==========================================
const getSantriBimbingan = async (req, res) => {
    try {
        const [dataUstadz] = await koneksi.query(
            `
            SELECT id_ustadz, nama, status
            FROM ustadz
            WHERE id_pengguna = ?
            LIMIT 1
            `,
            [req.user.id_pengguna]
        );

        if (!dataUstadz.length) {
            return res.status(404).json({
                message: "Data Ustadz tidak ditemukan.",
            });
        }

        const ustadz = dataUstadz[0];

        const [santri] = await koneksi.query(
            `
            SELECT
                s.id_santri,
                s.nis,
                s.nama,
                s.status,
                kt.id_kelompok,
                kt.nama_kelompok AS kelompok
            FROM santri s
            INNER JOIN kelompok_tahfidz kt
                ON s.id_kelompok = kt.id_kelompok
            WHERE kt.id_ustadz = ?
              AND s.status = 'Aktif'
            ORDER BY s.nama ASC
            `,
            [ustadz.id_ustadz]
        );

        const [setoran] = await koneksi.query(
            `
            SELECT
                st.id_setoran AS id,
                st.id_santri,
                DATE_FORMAT(st.tanggal, '%Y-%m-%d') AS tanggal,
                st.jenis,
                st.surat_ayat AS surat,
                COALESCE(st.jumlah_halaman, 0) AS halaman,
                st.nilai,
                st.catatan
            FROM setoran st
            INNER JOIN santri s
                ON st.id_santri = s.id_santri
            INNER JOIN kelompok_tahfidz kt
                ON s.id_kelompok = kt.id_kelompok
            WHERE st.id_ustadz = ?
              AND kt.id_ustadz = ?
            ORDER BY st.tanggal DESC, st.id_setoran DESC
            `,
            [ustadz.id_ustadz, ustadz.id_ustadz]
        );

        const [target] = await koneksi.query(
            `
            SELECT
                id_santri,
                DATE_FORMAT(bulan, '%Y-%m') AS bulan,
                target_halaman,
                halaman_tercapai,
                status_beasiswa
            FROM target_hafalan
            WHERE bulan >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
              AND bulan < DATE_ADD(
                  DATE_FORMAT(CURDATE(), '%Y-%m-01'),
                  INTERVAL 1 MONTH
              )
            `
        );

        return res.status(200).json({
            message: "Data santri bimbingan berhasil diambil.",
            ustadz: {
                id_ustadz: ustadz.id_ustadz,
                nama: ustadz.nama,
                status: ustadz.status,
            },
            kelompok: [
                ...new Set(
                    santri.map((s) => s.kelompok).filter(Boolean)
                ),
            ],
            santri,
            setoran: setoran.map((item) => ({
                ...item,
                jenis: ubahJenis(item.jenis),
                halaman: Number(item.halaman),
                nilai: ubahNilaiKeHuruf(item.nilai),
            })),
            target,
        });
    } catch (err) {
        console.error("Gagal mengambil santri bimbingan:", err.message);
        return res.status(500).json({
            message: "Gagal mengambil data santri bimbingan.",
        });
    }
};

// ==========================================
// USTADZ: Menyimpan setoran baru
// POST /api/hafalan/setoran
// ==========================================
const tambahSetoran = async (req, res) => {
    let transaksiDimulai = false;

    try {
        const {
            id_santri,
            jenis,
            tanggal,
            surat,
            halaman,
            nilai,
            catatan,
        } = req.body;

        const catatanBersih =
            typeof catatan === "string" ? catatan.trim() : "";

        if (
            !id_santri ||
            !jenis ||
            !tanggal ||
            !surat ||
            !String(surat).trim() ||
            !halaman ||
            !nilai ||
            !catatanBersih
        ) {
            return res.status(400).json({
                message: "Semua data wajib diisi, termasuk catatan.",
            });
        }

        const jenisDB = ubahJenis(jenis);
        const jumlahHalaman = Number(halaman);
        const nilaiAngka = NILAI_ANGKA[String(nilai).trim().toUpperCase()];

        if (!["Hafalan", "Murajaah"].includes(jenisDB)) {
            return res.status(400).json({
                message: "Jenis setoran tidak valid.",
            });
        }

        if (!Number.isInteger(jumlahHalaman) || jumlahHalaman <= 0) {
            return res.status(400).json({
                message: "Jumlah halaman harus berupa angka lebih dari 0.",
            });
        }

        if (!nilaiAngka) {
            return res.status(400).json({
                message: "Nilai setoran tidak valid. Pilih A, B+, B, C+, C, atau D.",
            });
        }

        const tanggalValid = /^\d{4}-\d{2}-\d{2}$/.test(tanggal);

        if (!tanggalValid || tanggal > new Date().toISOString().slice(0, 10)) {
            return res.status(400).json({
                message: "Tanggal setoran tidak valid atau melebihi hari ini.",
            });
        }

        const [dataUstadz] = await koneksi.query(
            `
            SELECT id_ustadz, status
            FROM ustadz
            WHERE id_pengguna = ?
            LIMIT 1
            `,
            [req.user.id_pengguna]
        );

        if (!dataUstadz.length) {
            return res.status(404).json({
                message: "Data Ustadz tidak ditemukan.",
            });
        }

        const ustadz = dataUstadz[0];

        if (ustadz.status !== "Aktif") {
            return res.status(403).json({
                message: "Ustadz berstatus Cuti dan tidak dapat mencatat setoran.",
            });
        }

        const [dataSantri] = await koneksi.query(
            `
            SELECT s.id_santri, s.status, s.nama
            FROM santri s
            INNER JOIN kelompok_tahfidz kt
                ON s.id_kelompok = kt.id_kelompok
            WHERE s.id_santri = ?
              AND kt.id_ustadz = ?
            LIMIT 1
            `,
            [id_santri, ustadz.id_ustadz]
        );

        if (!dataSantri.length) {
            return res.status(403).json({
                message: "Santri bukan bagian dari kelompok bimbingan Anda.",
            });
        }

        if (dataSantri[0].status !== "Aktif") {
            return res.status(403).json({
                message: "Santri tidak aktif tidak dapat menerima setoran baru.",
            });
        }

        await koneksi.beginTransaction();
        transaksiDimulai = true;

        await koneksi.query(
            `
            INSERT INTO setoran
                (id_santri, id_ustadz, jenis, nilai,
                 jumlah_halaman, surat_ayat, tanggal, catatan)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                id_santri,
                ustadz.id_ustadz,
                jenisDB,
                nilaiAngka,
                jumlahHalaman,
                surat.trim(),
                tanggal,
                catatanBersih,
            ]
        );

        // Murajaah tidak masuk perhitungan target hafalan.
        if (jenisDB === "Hafalan") {
            const bulan = `${tanggal.slice(0, 7)}-01`;

            const [targetAda] = await koneksi.query(
                `
                SELECT id_target, target_halaman, halaman_tercapai
                FROM target_hafalan
                WHERE id_santri = ?
                  AND bulan = ?
                ORDER BY id_target DESC
                LIMIT 1
                FOR UPDATE
                `,
                [id_santri, bulan]
            );

            if (targetAda.length) {
                const target = targetAda[0];
                const progresBaru =
                    Number(target.halaman_tercapai) + jumlahHalaman;

                const statusBeasiswa =
                    progresBaru >= Number(target.target_halaman)
                        ? "Tercapai"
                        : "Tertinggal";

                await koneksi.query(
                    `
                    UPDATE target_hafalan
                    SET halaman_tercapai = ?,
                        status_beasiswa = ?
                    WHERE id_target = ?
                    `,
                    [
                        progresBaru,
                        statusBeasiswa,
                        target.id_target,
                    ]
                );
            } else {
                const statusBeasiswa =
                    jumlahHalaman >= TARGET_BULANAN
                        ? "Tercapai"
                        : "Tertinggal";

                await koneksi.query(
                    `
                    INSERT INTO target_hafalan
                        (id_santri, bulan, target_halaman,
                         halaman_tercapai, status_beasiswa)
                    VALUES (?, ?, ?, ?, ?)
                    `,
                    [
                        id_santri,
                        bulan,
                        TARGET_BULANAN,
                        jumlahHalaman,
                        statusBeasiswa,
                    ]
                );
            }
        }

        await koneksi.commit();
        transaksiDimulai = false;

        return res.status(201).json({
            message:
                jenisDB === "Hafalan"
                    ? "Setoran hafalan berhasil disimpan."
                    : "Setoran Muraja'ah berhasil disimpan.",
            data: {
                id_santri,
                nama_santri: dataSantri[0].nama,
                jenis: ubahJenis(jenisDB),
                halaman: jumlahHalaman,
                nilai: ubahNilaiKeHuruf(nilaiAngka),
                catatan: catatanBersih,
                tanggal,
            },
        });
    } catch (err) {
        if (transaksiDimulai) {
            try {
                await koneksi.rollback();
            } catch (rollbackError) {
                console.error(
                    "Gagal membatalkan transaksi:",
                    rollbackError.message
                );
            }
        }

        console.error("Gagal menyimpan setoran:", err.message);

        return res.status(500).json({
            message: "Terjadi kesalahan saat menyimpan setoran.",
            error: err.message,
        });
    }
};

// ==========================================
// SANTRI: Profil, target, dan riwayat hafalan
// GET /api/hafalan/profil-saya
// ==========================================
const getProfilHafalanSantri = async (req, res) => {
    try {
        const [dataSantri] = await koneksi.query(
            `
            SELECT
                id_santri,
                id_pengguna,
                nis,
                nama,
                status
            FROM santri
            WHERE id_pengguna = ?
            LIMIT 1
            `,
            [req.user.id_pengguna]
        );

        if (!dataSantri.length) {
            return res.status(404).json({
                message: "Data Santri tidak ditemukan.",
            });
        }

        const santri = dataSantri[0];
        const idSantri = santri.id_santri;

        const [dataTarget] = await koneksi.query(
            `
            SELECT
                id_target,
                target_halaman,
                halaman_tercapai,
                status_beasiswa
            FROM target_hafalan
            WHERE id_santri = ?
              AND bulan >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
              AND bulan < DATE_ADD(
                  DATE_FORMAT(CURDATE(), '%Y-%m-01'),
                  INTERVAL 1 MONTH
              )
            ORDER BY id_target DESC
            LIMIT 1
            `,
            [idSantri]
        );

        const targetHalaman = dataTarget.length
            ? Number(dataTarget[0].target_halaman)
            : TARGET_BULANAN;

        const [dataCapaian] = await koneksi.query(
            `
            SELECT
                COALESCE(SUM(jumlah_halaman), 0) AS halaman_tercapai
            FROM setoran
            WHERE id_santri = ?
              AND jenis = 'Hafalan'
              AND tanggal >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
              AND tanggal < DATE_ADD(
                  DATE_FORMAT(CURDATE(), '%Y-%m-01'),
                  INTERVAL 1 MONTH
              )
            `,
            [idSantri]
        );

        const halamanTercapai = Number(
            dataCapaian[0].halaman_tercapai
        );

        const sisaTarget = Math.max(
            targetHalaman - halamanTercapai,
            0
        );

        const statusBeasiswa =
            halamanTercapai >= targetHalaman
                ? "Tercapai"
                : "Tertinggal";

        const [riwayat] = await koneksi.query(
            `
            SELECT
                st.id_setoran,
                DATE_FORMAT(st.tanggal, '%Y-%m-%d') AS tanggal,
                st.jenis,
                st.surat_ayat,
                COALESCE(st.jumlah_halaman, 0) AS jumlah_halaman,
                st.nilai,
                st.catatan,
                COALESCE(u.nama, '-') AS nama_ustadz
            FROM setoran st
            LEFT JOIN ustadz u
                ON st.id_ustadz = u.id_ustadz
            WHERE st.id_santri = ?
            ORDER BY st.tanggal DESC, st.id_setoran DESC
            `,
            [idSantri]
        );

        return res.status(200).json({
            message: "Profil hafalan Santri berhasil diambil.",
            data: {
                santri: {
                    id_santri: santri.id_santri,
                    nis: santri.nis,
                    nama: santri.nama,
                    status: santri.status,
                },
                target_halaman: targetHalaman,
                halaman_tercapai: halamanTercapai,
                sisa_target: sisaTarget,
                persentase: targetHalaman > 0
                    ? Math.min(
                        100,
                        Math.round(
                            (halamanTercapai / targetHalaman) * 100
                        )
                    )
                    : 0,
                status_beasiswa: statusBeasiswa,
                riwayat: riwayat.map((item) => ({
                    ...item,
                    jenis: ubahJenis(item.jenis),
                    jumlah_halaman: Number(item.jumlah_halaman),
                    nilai: ubahNilaiKeHuruf(item.nilai),
                })),
            },
        });
    } catch (err) {
        console.error(
            "Gagal mengambil profil hafalan Santri:",
            err.message
        );

        return res.status(500).json({
            message: "Terjadi kesalahan saat mengambil profil hafalan Santri.",
            error: err.message,
        });
    }
};

module.exports = {
    getAllHafalan,
    getUstadzDashboard,
    getSantriBimbingan,
    tambahSetoran,
    getProfilHafalanSantri,
};
