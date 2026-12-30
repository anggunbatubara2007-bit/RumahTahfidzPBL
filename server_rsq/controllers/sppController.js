
const db = require("../config/db");

const query = async (sql, params = []) => {
    const [rows] = await db.promise().query(sql, params);
    return rows;
};

const validasiInput = (bulan, nominal, jatuhTempo) => {
    if (!/^\d{4}-\d{2}$/.test(bulan || "")) {
        return "Bulan Uang Fasilitas Asrama tidak valid.";
    }

    if (!Number.isFinite(Number(nominal)) || Number(nominal) <= 0) {
        return "Nominal Uang Fasilitas Asrama harus lebih dari 0.";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(jatuhTempo || "")) {
        return "Tanggal jatuh tempo tidak valid.";
    }

    if (!jatuhTempo.startsWith(`${bulan}-`)) {
        return "Tanggal jatuh tempo harus sesuai dengan bulan Uang Fasilitas Asrama.";
    }

    return null;
};

const ambilIdAdmin = async (idPengguna, koneksi = db.promise()) => {
    const [rows] = await koneksi.query(
        "SELECT id_admin FROM admin WHERE id_pengguna = ? LIMIT 1",
        [idPengguna]
    );

    if (!rows.length) {
        throw new Error("Data Admin tidak ditemukan.");
    }

    return rows[0].id_admin;
};

// Mengubah path bukti menjadi URL yang dapat dibuka frontend.
const buatUrlBukti = (namaFile) => {
    if (!namaFile) return null;

    const pathBukti = String(namaFile)
        .replace(/\\/g, "/")
        .replace(/^\/+/, "");

    const pathAkhir = pathBukti.startsWith("uploads/")
        ? pathBukti
        : `uploads/${pathBukti}`;

    return `http://localhost:${process.env.PORT || 5000}/${pathAkhir}`;
};

// GET /api/spp
// Mengambil pengaturan dan daftar tagihan SPP.
exports.getDataSpp = async (req, res) => {
    try {
        const bulan = req.query.bulan;

        let sqlPengaturan = `
            SELECT
                id_pengaturan,
                DATE_FORMAT(bulan, '%Y-%m') AS bulan,
                nominal,
                DATE_FORMAT(tgl_jatuh_tempo, '%Y-%m-%d') AS jatuh_tempo
            FROM pengaturan_spp
        `;

        let sqlTagihan = `
            SELECT
                t.id_tagihan,
                s.id_santri,
                s.nis,
                s.nama,
                k.nama_kelompok AS kelompok,
                DATE_FORMAT(t.bulan, '%Y-%m') AS bulan,
                t.jumlah,
                DATE_FORMAT(t.jatuh_tempo, '%Y-%m-%d') AS jatuh_tempo,
                t.status,
                target.status_beasiswa,
                p.id_pembayaran,
                DATE_FORMAT(p.tgl_bayar, '%Y-%m-%d') AS tgl_bayar,
                p.bukti_pembayaran,
                p.status_verifikasi,
                p.alasan_penolakan
            FROM tagihan_spp t
            INNER JOIN santri s
                ON s.id_santri = t.id_santri
            LEFT JOIN kelompok_tahfidz k
                ON k.id_kelompok = s.id_kelompok
            LEFT JOIN target_hafalan target
                ON target.id_target = (
                    SELECT MAX(th.id_target)
                    FROM target_hafalan th
                    WHERE th.id_santri = s.id_santri
                      AND th.bulan = t.bulan
                )
            LEFT JOIN pembayaran p
                ON p.id_pembayaran = (
                    SELECT MAX(p2.id_pembayaran)
                    FROM pembayaran p2
                    WHERE p2.id_tagihan = t.id_tagihan
                )
        `;

        const parameterPengaturan = [];
        const parameterTagihan = [];

        if (bulan) {
            sqlPengaturan += " WHERE DATE_FORMAT(bulan, '%Y-%m') = ?";
            sqlTagihan += " WHERE DATE_FORMAT(t.bulan, '%Y-%m') = ?";

            parameterPengaturan.push(bulan);
            parameterTagihan.push(bulan);
        }

        sqlPengaturan += " ORDER BY bulan DESC, id_pengaturan DESC";
        sqlTagihan += " ORDER BY t.bulan DESC, s.nama ASC";

        const pengaturan = await query(
            sqlPengaturan,
            parameterPengaturan
        );

        const tagihan = await query(
            sqlTagihan,
            parameterTagihan
        );

        const dataTagihan = tagihan.map((item) => {
            let statusTampil = "Belum bayar";

            if (
                item.status_beasiswa === "Tercapai" &&
                Number(item.jumlah) === 0
            ) {
                statusTampil = "Dibebaskan Beasiswa";
            } else if (item.status_verifikasi === "Menunggu") {
                statusTampil = "Menunggu verifikasi";
            } else if (item.status_verifikasi === "Disetujui") {
                statusTampil = "Sudah bayar";
            } else if (item.status_verifikasi === "Ditolak") {
                statusTampil = "Ditolak";
            } else if (item.status === "Lunas") {
                statusTampil = "Sudah bayar";
            }

            return {
                ...item,
                jumlah: Number(item.jumlah),
                statusTampil,
            };
        });

        res.json({
            message: "Data Uang Fasilitas Asrama berhasil diambil.",
            pengaturan,
            tagihan: dataTagihan,
        });
    } catch (error) {
        console.error("Gagal mengambil data Uang Fasilitas Asrama:", error);

        res.status(500).json({
            message: "Gagal mengambil data Uang Fasilitas Asrama.",
        });
    }
};

// GET /api/spp/verifikasi
// Mengambil pembayaran terbaru dari setiap tagihan.
exports.getVerifikasi = async (req, res) => {
    try {
        const [rows] = await db.promise().query(`
            SELECT
                p.id_pembayaran,
                p.id_tagihan,
                p.tgl_bayar,
                p.bukti_pembayaran,
                p.status_verifikasi,
                p.alasan_penolakan,
                s.id_santri,
                s.nis,
                s.nama,
                DATE_FORMAT(t.bulan, '%Y-%m') AS bulan,
                t.jumlah,
                DATE_FORMAT(t.jatuh_tempo, '%Y-%m-%d') AS jatuh_tempo,
                t.status AS status_tagihan,
                DATE_FORMAT(p.tgl_bayar, '%Y-%m-%d') AS tanggal_unggah
            FROM pembayaran p
            INNER JOIN tagihan_spp t
                ON t.id_tagihan = p.id_tagihan
            INNER JOIN santri s
                ON s.id_santri = t.id_santri
            WHERE p.id_pembayaran = (
                SELECT MAX(p2.id_pembayaran)
                FROM pembayaran p2
                WHERE p2.id_tagihan = p.id_tagihan
            )
            ORDER BY
                CASE
                    WHEN p.status_verifikasi = 'Menunggu' THEN 0
                    ELSE 1
                END,
                p.tgl_bayar ASC,
                p.id_pembayaran DESC
        `);

        const data = rows.map((item) => ({
            id: item.id_pembayaran,
            id_pembayaran: item.id_pembayaran,
            tagihanId: item.id_tagihan,
            id_santri: item.id_santri,
            nis: item.nis,
            nama: item.nama,
            bulan: item.bulan,
            jumlah: Number(item.jumlah),
            jatuhTempo: item.jatuh_tempo,
            tanggalUnggah: item.tanggal_unggah,
            namaFile: item.bukti_pembayaran
                ? String(item.bukti_pembayaran).split(/[\\/]/).pop()
                : "Bukti belum tersedia",
            urlBukti: buatUrlBukti(item.bukti_pembayaran),
            status: item.status_verifikasi || "Menunggu",
            statusTagihan: item.status_tagihan,
            alasanTolak: item.alasan_penolakan || "",
        }));

        res.json({
            message: "Data verifikasi berhasil diambil.",
            data,
        });
    } catch (error) {
        console.error("Gagal mengambil data verifikasi:", error);

        res.status(500).json({
            message: "Gagal mengambil data verifikasi.",
        });
    }
};

// PUT /api/spp/pembayaran/:id/verifikasi
// Menyetujui atau menolak pembayaran.
exports.prosesVerifikasi = async (req, res) => {
    const koneksi = db.promise();

    try {
        const { id } = req.params;
        const { status, alasan } = req.body;

        if (!["Disetujui", "Ditolak"].includes(status)) {
            return res.status(400).json({
                message: "Status verifikasi tidak valid.",
            });
        }

        if (status === "Ditolak" && String(alasan || "").trim().length < 5) {
            return res.status(400).json({
                message: "Alasan penolakan minimal 5 karakter.",
            });
        }

        await koneksi.beginTransaction();

        const [pembayaran] = await koneksi.query(
            `SELECT
                id_pembayaran,
                id_tagihan,
                status_verifikasi
             FROM pembayaran
             WHERE id_pembayaran = ?
             FOR UPDATE`,
            [id]
        );

        if (!pembayaran.length) {
            await koneksi.rollback();

            return res.status(404).json({
                message: "Data pembayaran tidak ditemukan.",
            });
        }

        if (pembayaran[0].status_verifikasi !== "Menunggu") {
            await koneksi.rollback();

            return res.status(400).json({
                message: "Pembayaran ini sudah pernah diproses.",
            });
        }

        const idTagihan = pembayaran[0].id_tagihan;
        const alasanPenolakan = status === "Ditolak"
            ? String(alasan).trim()
            : null;

        await koneksi.query(
            `UPDATE pembayaran
             SET status_verifikasi = ?,
                 alasan_penolakan = ?
             WHERE id_pembayaran = ?`,
            [status, alasanPenolakan, id]
        );

        const statusTagihan = status === "Disetujui"
            ? "Lunas"
            : "Ditolak";

        await koneksi.query(
            `UPDATE tagihan_spp
             SET status = ?
             WHERE id_tagihan = ?`,
            [statusTagihan, idTagihan]
        );

        await koneksi.commit();

        res.json({
            message: status === "Disetujui"
                ? "Pembayaran berhasil disetujui. Tagihan telah menjadi Lunas."
                : "Pembayaran berhasil ditolak.",
            status,
            id_pembayaran: Number(id),
            id_tagihan: idTagihan,
        });
    } catch (error) {
        await koneksi.rollback();

        console.error("Gagal memproses verifikasi:", error);

        res.status(500).json({
            message: "Gagal memproses verifikasi pembayaran.",
        });
    }
};

// GET /api/spp/preview?bulan=YYYY-MM
exports.previewTagihan = async (req, res) => {
    try {
        const { bulan } = req.query;

        if (!/^\d{4}-\d{2}$/.test(bulan || "")) {
            return res.status(400).json({
                message: "Bulan Uang Fasilitas Asrama tidak valid.",
            });
        }

        const santri = await query(
            `
            SELECT
                s.id_santri,
                s.nis,
                s.nama,
                k.nama_kelompok AS kelompok,
                COALESCE(target.status_beasiswa, 'Tertinggal') AS status_beasiswa
            FROM santri s
            LEFT JOIN kelompok_tahfidz k
                ON k.id_kelompok = s.id_kelompok
            LEFT JOIN target_hafalan target
                ON target.id_target = (
                    SELECT MAX(th.id_target)
                    FROM target_hafalan th
                    WHERE th.id_santri = s.id_santri
                      AND DATE_FORMAT(th.bulan, '%Y-%m') = ?
                )
            WHERE s.status = 'Aktif'
              AND NOT EXISTS (
                  SELECT 1
                  FROM tagihan_spp t
                  WHERE t.id_santri = s.id_santri
                    AND DATE_FORMAT(t.bulan, '%Y-%m') = ?
              )
            ORDER BY s.nama ASC
            `,
            [bulan, bulan]
        );

        res.json({
            message: "Data pratinjau tagihan berhasil diambil.",
            data: santri.map((item) => ({
                ...item,
                beasiswa: item.status_beasiswa === "Tercapai",
            })),
        });
    } catch (error) {
        console.error("Gagal menyiapkan tagihan:", error);

        res.status(500).json({
            message: "Gagal menyiapkan tagihan.",
        });
    }
};

// POST /api/spp/pengaturan
exports.simpanPengaturan = async (req, res) => {
    try {
        const { bulan, nominal, jatuhTempo } = req.body;
        const kesalahan = validasiInput(bulan, nominal, jatuhTempo);

        if (kesalahan) {
            return res.status(400).json({
                message: kesalahan,
            });
        }

        const idAdmin = await ambilIdAdmin(req.user.id_pengguna);
        const tanggalBulan = `${bulan}-01`;

        const pengaturanLama = await query(
            `SELECT id_pengaturan
             FROM pengaturan_spp
             WHERE DATE_FORMAT(bulan, '%Y-%m') = ?
             ORDER BY id_pengaturan DESC
             LIMIT 1`,
            [bulan]
        );

        if (pengaturanLama.length) {
            await query(
                `UPDATE pengaturan_spp
                 SET id_admin = ?, nominal = ?, tgl_jatuh_tempo = ?
                 WHERE id_pengaturan = ?`,
                [
                    idAdmin,
                    Number(nominal),
                    jatuhTempo,
                    pengaturanLama[0].id_pengaturan,
                ]
            );
        } else {
            await query(
                `INSERT INTO pengaturan_spp
                    (id_admin, bulan, nominal, tgl_jatuh_tempo)
                 VALUES (?, ?, ?, ?)`,
                [idAdmin, tanggalBulan, Number(nominal), jatuhTempo]
            );
        }

        res.json({
            message: "Pengaturan Uang Fasilitas Asrama berhasil disimpan.",
        });
    } catch (error) {
        console.error("Gagal menyimpan pengaturan Uang Fasilitas Asrama:", error);

        res.status(500).json({
            message: "Gagal menyimpan pengaturan Uang Fasilitas Asrama.",
        });
    }
};

// POST /api/spp/tagihan/otomatis
exports.buatTagihanOtomatis = async (req, res) => {
    const koneksi = db.promise();

    try {
        const { bulan, nominal, jatuhTempo } = req.body;
        const kesalahan = validasiInput(bulan, nominal, jatuhTempo);

        if (kesalahan) {
            return res.status(400).json({
                message: kesalahan,
            });
        }

        const idAdmin = await ambilIdAdmin(req.user.id_pengguna, koneksi);
        const tanggalBulan = `${bulan}-01`;

        await koneksi.beginTransaction();

        const [pengaturanLama] = await koneksi.query(
            `SELECT id_pengaturan
             FROM pengaturan_spp
             WHERE DATE_FORMAT(bulan, '%Y-%m') = ?
             ORDER BY id_pengaturan DESC
             LIMIT 1`,
            [bulan]
        );

        if (pengaturanLama.length) {
            await koneksi.query(
                `UPDATE pengaturan_spp
                 SET id_admin = ?, nominal = ?, tgl_jatuh_tempo = ?
                 WHERE id_pengaturan = ?`,
                [
                    idAdmin,
                    Number(nominal),
                    jatuhTempo,
                    pengaturanLama[0].id_pengaturan,
                ]
            );
        } else {
            await koneksi.query(
                `INSERT INTO pengaturan_spp
                    (id_admin, bulan, nominal, tgl_jatuh_tempo)
                 VALUES (?, ?, ?, ?)`,
                [idAdmin, tanggalBulan, Number(nominal), jatuhTempo]
            );
        }

        const [pengaturan] = await koneksi.query(
            `SELECT id_pengaturan
             FROM pengaturan_spp
             WHERE DATE_FORMAT(bulan, '%Y-%m') = ?
             ORDER BY id_pengaturan DESC
             LIMIT 1`,
            [bulan]
        );

        const [santri] = await koneksi.query(
            `
            SELECT
                s.id_santri,
                COALESCE(target.status_beasiswa, 'Tertinggal') AS status_beasiswa
            FROM santri s
            LEFT JOIN target_hafalan target
                ON target.id_target = (
                    SELECT MAX(th.id_target)
                    FROM target_hafalan th
                    WHERE th.id_santri = s.id_santri
                      AND DATE_FORMAT(th.bulan, '%Y-%m') = ?
                )
            WHERE s.status = 'Aktif'
              AND NOT EXISTS (
                  SELECT 1
                  FROM tagihan_spp t
                  WHERE t.id_santri = s.id_santri
                    AND DATE_FORMAT(t.bulan, '%Y-%m') = ?
              )
            `,
            [bulan, bulan]
        );

        let dibuat = 0;
        let dibebaskan = 0;

        for (const item of santri) {
            const penerimaBeasiswa =
                item.status_beasiswa === "Tercapai";

            const jumlah = penerimaBeasiswa
                ? 0
                : Number(nominal);

            await koneksi.query(
                `INSERT INTO tagihan_spp
                    (id_santri, id_pengaturan, bulan, jumlah, jatuh_tempo, status)
                 VALUES (?, ?, ?, ?, ?, 'Belum Bayar')`,
                [
                    item.id_santri,
                    pengaturan[0].id_pengaturan,
                    tanggalBulan,
                    jumlah,
                    jatuhTempo,
                ]
            );

            dibuat++;

            if (penerimaBeasiswa) {
                dibebaskan++;
            }
        }

        await koneksi.commit();

        res.json({
            message: `${dibuat} tagihan berhasil dibuat.`,
            jumlah_dibuat: dibuat,
            jumlah_dibebaskan: dibebaskan,
            jumlah_dilewati: 0,
        });
    } catch (error) {
        await koneksi.rollback();

        console.error("Gagal membuat tagihan otomatis:", error);

        res.status(500).json({
            message: "Gagal membuat tagihan otomatis.",
        });
    }
};
