
const db = require("../config/db");
const fs = require("fs");
const path = require("path");

const koneksi = db.promise();

const buatUrlBukti = (namaFile) => {
    if (!namaFile) return null;

    const nama = String(namaFile).replace(/\\/g, "/").replace(/^\/+/, "");

    return `http://localhost:${process.env.PORT || 5000}/uploads/${nama}`;
};

const ambilSantri = async (idPengguna) => {
    const [rows] = await koneksi.query(
        `SELECT id_santri, id_pengguna, nis, nama, status
         FROM santri
         WHERE id_pengguna = ?
         LIMIT 1`,
        [idPengguna]
    );

    return rows[0] || null;
};

const formatStatus = (item) => {
    if (
        item.status_beasiswa === "Tercapai" &&
        Number(item.jumlah) === 0
    ) {
        return "Dibebaskan Beasiswa";
    }

    if (item.status_verifikasi === "Menunggu") {
        return "Menunggu";
    }

    if (item.status_verifikasi === "Disetujui") {
        return "Disetujui";
    }

    if (item.status_verifikasi === "Ditolak") {
        return "Ditolak";
    }

    if (item.status === "Lunas") {
        return "Disetujui";
    }

    return "Belum Bayar";
};

// GET /api/spp/santri
// Mengambil tagihan terbaru dan riwayat pembayaran Santri login.
exports.getPembayaranSantri = async (req, res) => {
    try {
        const santri = await ambilSantri(req.user.id_pengguna);

        if (!santri) {
            return res.status(404).json({
                message: "Data Santri tidak ditemukan.",
            });
        }

        const [tagihanRows] = await koneksi.query(
            `SELECT
                t.id_tagihan,
                DATE_FORMAT(t.bulan, '%Y-%m') AS bulan,
                t.jumlah,
                DATE_FORMAT(t.jatuh_tempo, '%Y-%m-%d') AS jatuh_tempo,
                t.status,
                COALESCE(th.status_beasiswa, 'Tertinggal') AS status_beasiswa,
                p.id_pembayaran,
                DATE_FORMAT(p.tgl_bayar, '%Y-%m-%d') AS tgl_bayar,
                p.bukti_pembayaran,
                p.status_verifikasi,
                p.alasan_penolakan
             FROM tagihan_spp t
             LEFT JOIN target_hafalan th
                ON th.id_target = (
                    SELECT MAX(th2.id_target)
                    FROM target_hafalan th2
                    WHERE th2.id_santri = t.id_santri
                      AND th2.bulan = t.bulan
                )
             LEFT JOIN pembayaran p
                ON p.id_pembayaran = (
                    SELECT MAX(p2.id_pembayaran)
                    FROM pembayaran p2
                    WHERE p2.id_tagihan = t.id_tagihan
                )
             WHERE t.id_santri = ?
             ORDER BY t.bulan DESC, t.id_tagihan DESC
             LIMIT 1`,
            [santri.id_santri]
        );

        let tagihan = null;

        if (tagihanRows.length) {
            const item = tagihanRows[0];

            tagihan = {
                id_tagihan: item.id_tagihan,
                bulan: item.bulan,
                jumlah: Number(item.jumlah),
                jatuh_tempo: item.jatuh_tempo,
                status: item.status,
                status_beasiswa: item.status_beasiswa,
                id_pembayaran: item.id_pembayaran,
                tgl_bayar: item.tgl_bayar,
                bukti_pembayaran: item.bukti_pembayaran,
                url_bukti: buatUrlBukti(item.bukti_pembayaran),
                status_verifikasi: item.status_verifikasi,
                alasan_penolakan: item.alasan_penolakan || "",
                status_tampil: formatStatus(item),
            };
        }

        // Mengambil seluruh percobaan pembayaran agar pengiriman ulang
        // tidak menghapus riwayat bukti pembayaran sebelumnya.
        const [riwayatRows] = await koneksi.query(
            `SELECT
                t.id_tagihan,
                DATE_FORMAT(t.bulan, '%Y-%m') AS bulan,
                t.jumlah,
                DATE_FORMAT(t.jatuh_tempo, '%Y-%m-%d') AS jatuh_tempo,
                t.status,
                COALESCE(th.status_beasiswa, 'Tertinggal') AS status_beasiswa,
                p.id_pembayaran,
                DATE_FORMAT(p.tgl_bayar, '%Y-%m-%d') AS tgl_bayar,
                p.bukti_pembayaran,
                p.status_verifikasi,
                p.alasan_penolakan
             FROM tagihan_spp t
             LEFT JOIN target_hafalan th
                ON th.id_target = (
                    SELECT MAX(th2.id_target)
                    FROM target_hafalan th2
                    WHERE th2.id_santri = t.id_santri
                      AND th2.bulan = t.bulan
                )
             LEFT JOIN pembayaran p
                ON p.id_tagihan = t.id_tagihan
             WHERE t.id_santri = ?
             ORDER BY t.bulan DESC, p.id_pembayaran DESC`,
            [santri.id_santri]
        );

        const riwayat = riwayatRows.map((item) => ({
            id_tagihan: item.id_tagihan,
            id_pembayaran: item.id_pembayaran,
            bulan: item.bulan,
            tanggal: item.tgl_bayar,
            nominal: Number(item.jumlah),
            jatuh_tempo: item.jatuh_tempo,
            status: formatStatus(item),
            status_verifikasi: item.status_verifikasi,
            alasan_penolakan: item.alasan_penolakan || "",
            nama_file: item.bukti_pembayaran
                ? String(item.bukti_pembayaran).split(/[\\/]/).pop()
                : null,
            url_bukti: buatUrlBukti(item.bukti_pembayaran),
        }));

        res.json({
            message: "Data pembayaran Santri berhasil diambil.",
            santri: {
                id_santri: santri.id_santri,
                nis: santri.nis,
                nama: santri.nama,
                status: santri.status,
            },
            tagihan,
            riwayat,
        });
    } catch (error) {
        console.error("Gagal mengambil pembayaran Santri:", error);

        res.status(500).json({
            message: "Gagal mengambil data pembayaran.",
        });
    }
};

// POST /api/spp/santri/:idTagihan/bukti
// Mengunggah bukti pembayaran milik Santri yang sedang login.
exports.uploadBuktiSantri = async (req, res) => {
    let fileTersimpan = null;

    try {
        const idTagihan = Number(req.params.idTagihan);

        if (!Number.isInteger(idTagihan) || idTagihan <= 0) {
            return res.status(400).json({
                message: "ID tagihan tidak valid.",
            });
        }

        if (!req.file) {
            return res.status(400).json({
                message: "Silakan pilih file bukti pembayaran.",
            });
        }

        fileTersimpan = req.file.path;

        const santri = await ambilSantri(req.user.id_pengguna);

        if (!santri) {
            return res.status(404).json({
                message: "Data Santri tidak ditemukan.",
            });
        }

        await koneksi.beginTransaction();

        const [tagihanRows] = await koneksi.query(
            `SELECT id_tagihan, id_santri, jumlah, status
             FROM tagihan_spp
             WHERE id_tagihan = ? AND id_santri = ?
             FOR UPDATE`,
            [idTagihan, santri.id_santri]
        );

        if (!tagihanRows.length) {
            await koneksi.rollback();

            return res.status(404).json({
                message: "Tagihan tidak ditemukan atau bukan milik Anda.",
            });
        }

        const tagihan = tagihanRows[0];

        if (Number(tagihan.jumlah) <= 0) {
            await koneksi.rollback();

            return res.status(400).json({
                message: "Tagihan ini dibebaskan melalui beasiswa. Tidak perlu melakukan pembayaran.",
            });
        }

        if (tagihan.status === "Lunas") {
            await koneksi.rollback();

            return res.status(400).json({
                message: "Tagihan ini sudah lunas.",
            });
        }

        const [pembayaranLama] = await koneksi.query(
            `SELECT id_pembayaran, status_verifikasi
             FROM pembayaran
             WHERE id_tagihan = ?
             ORDER BY id_pembayaran DESC
             LIMIT 1
             FOR UPDATE`,
            [idTagihan]
        );

        if (
            pembayaranLama.length &&
            pembayaranLama[0].status_verifikasi === "Menunggu"
        ) {
            await koneksi.rollback();

            return res.status(400).json({
                message: "Bukti pembayaran masih menunggu verifikasi. Silakan tunggu keputusan Admin.",
            });
        }

        const namaFile = `spp/${path.basename(req.file.filename)}`;

        await koneksi.query(
            `INSERT INTO pembayaran
                (id_tagihan, tgl_bayar, bukti_pembayaran, status_verifikasi, alasan_penolakan)
             VALUES (?, CURDATE(), ?, 'Menunggu', NULL)`,
            [idTagihan, namaFile]
        );

        await koneksi.query(
            `UPDATE tagihan_spp
             SET status = 'Menunggu'
             WHERE id_tagihan = ?`,
            [idTagihan]
        );

        await koneksi.commit();

        res.status(201).json({
            message: "Bukti pembayaran berhasil dikirim dan menunggu verifikasi Admin.",
        });
    } catch (error) {
        try {
            await koneksi.rollback();
        } catch (rollbackError) {
            console.error("Rollback pembayaran gagal:", rollbackError);
        }

        if (fileTersimpan && fs.existsSync(fileTersimpan)) {
            fs.unlink(fileTersimpan, (err) => {
                if (err) {
                    console.error("Gagal menghapus file upload:", err);
                }
            });
        }

        console.error("Gagal mengunggah bukti pembayaran:", error);

        res.status(500).json({
            message: "Gagal mengunggah bukti pembayaran.",
        });
    }
};
