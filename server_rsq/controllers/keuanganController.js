
const db = require("../config/db");
const fs = require("fs");
const path = require("path");

const koneksi = db.promise();

// Menghapus file bukti dari folder uploads
const hapusFile = (namaFile) => {
    if (!namaFile) return;

    const lokasi = path.join(__dirname, "..", namaFile);

    if (fs.existsSync(lokasi)) {
        fs.unlink(lokasi, (error) => {
            if (error) {
                console.error("Gagal menghapus file:", error);
            }
        });
    }
};

// Menghapus file yang baru diunggah jika proses gagal
const hapusUploadBaru = (req) => {
    if (req.file) {
        const lokasi = req.file.path;

        if (fs.existsSync(lokasi)) {
            fs.unlink(lokasi, () => {});
        }
    }
};

// Mengambil transaksi manual dan pemasukan SPP otomatis
const getTransaksi = async (req, res) => {
    try {
        const [manual] = await koneksi.query(`
            SELECT
                id_transaksi AS id,
                tanggal,
                keterangan,
                kategori,
                jenis,
                jumlah,
                atribut
            FROM transaksi_keuangan
            ORDER BY tanggal DESC, id_transaksi DESC
        `);

        const [spp] = await koneksi.query(`
            SELECT
                p.id_pembayaran AS id,
                COALESCE(p.tgl_bayar, t.bulan) AS tanggal,
                CONCAT(
                    'Uang Fasilitas Asrama ',
                    s.nama,
                    ' (',
                    DATE_FORMAT(t.bulan, '%M %Y'),
                    ')'
                ) AS keterangan,
                'Uang Fasilitas Asrama' AS kategori,
                'Pemasukan' AS jenis,
                t.jumlah,
                p.bukti_pembayaran AS atribut,
                p.id_pembayaran AS buktiId,
                1 AS otomatis
            FROM pembayaran p
            JOIN tagihan_spp t
                ON p.id_tagihan = t.id_tagihan
            JOIN santri s
                ON t.id_santri = s.id_santri
            WHERE p.status_verifikasi = 'Disetujui'
        `);

        const formatUrlBukti = (atribut) => {
            if (!atribut) return null;

            return `http://localhost:${process.env.PORT || 5000}/${atribut.replace(/\\/g, "/")}`;
        };

        const dataManual = manual.map((item) => ({
            ...item,
            jenis: item.jenis === "Pemasukan" ? "Masuk" : "Keluar",
            jumlah: Number(item.jumlah),
            otomatis: false,
            namaFile: item.atribut || null,
            urlBukti: formatUrlBukti(item.atribut),
        }));

        const dataSpp = spp.map((item) => ({
            ...item,
            jenis: "Masuk",
            jumlah: Number(item.jumlah),
            otomatis: true,
            namaFile: item.atribut || null,
            urlBukti: formatUrlBukti(item.atribut),
        }));

        const semuaTransaksi = [...dataManual, ...dataSpp].sort(
            (a, b) =>
                new Date(b.tanggal).getTime() -
                new Date(a.tanggal).getTime()
        );

        res.json({
            message: "Data keuangan berhasil diambil.",
            data: semuaTransaksi,
        });
    } catch (error) {
        console.error("Get transaksi:", error);

        res.status(500).json({
            message: "Gagal mengambil data keuangan.",
        });
    }
};

// Menambah transaksi manual
const tambahTransaksi = async (req, res) => {
    try {
        const { tanggal, keterangan, kategori, jenis, jumlah } = req.body;

        if (
            !tanggal ||
            !keterangan?.trim() ||
            !kategori ||
            !jenis ||
            jumlah === undefined ||
            jumlah === ""
        ) {
            hapusUploadBaru(req);

            return res.status(400).json({
                message: "Semua data transaksi wajib diisi.",
            });
        }

        if (!["Masuk", "Keluar"].includes(jenis)) {
            hapusUploadBaru(req);

            return res.status(400).json({
                message: "Jenis transaksi tidak valid.",
            });
        }

        const nilai = Number(jumlah);

        if (!Number.isFinite(nilai) || nilai <= 0) {
            hapusUploadBaru(req);

            return res.status(400).json({
                message: "Jumlah transaksi harus lebih dari 0.",
            });
        }

        const [admin] = await koneksi.query(
            `SELECT id_admin
             FROM admin
             WHERE id_pengguna = ?
             LIMIT 1`,
            [req.user.id_pengguna]
        );

        if (!admin.length) {
            hapusUploadBaru(req);

            return res.status(403).json({
                message: "Data Admin tidak ditemukan.",
            });
        }

        const jenisDatabase =
            jenis === "Masuk" ? "Pemasukan" : "Pengeluaran";

        const namaFile = req.file
            ? `uploads/keuangan/${req.file.filename}`
            : null;

        const [hasil] = await koneksi.query(
            `INSERT INTO transaksi_keuangan
            (
                id_admin,
                tanggal,
                jenis,
                kategori,
                jumlah,
                keterangan,
                atribut
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                admin[0].id_admin,
                tanggal,
                jenisDatabase,
                kategori,
                nilai,
                keterangan.trim(),
                namaFile,
            ]
        );

        res.status(201).json({
            message: "Transaksi berhasil dicatat.",
            id: hasil.insertId,
        });
    } catch (error) {
        hapusUploadBaru(req);

        console.error("Tambah transaksi:", error);

        res.status(500).json({
            message: "Gagal menyimpan transaksi.",
        });
    }
};

// Mengubah transaksi manual
const ubahTransaksi = async (req, res) => {
    try {
        const { id } = req.params;
        const { tanggal, keterangan, kategori, jenis, jumlah } = req.body;

        if (
            !tanggal ||
            !keterangan?.trim() ||
            !kategori ||
            !jenis ||
            jumlah === undefined ||
            jumlah === ""
        ) {
            hapusUploadBaru(req);

            return res.status(400).json({
                message: "Semua data transaksi wajib diisi.",
            });
        }

        if (!["Masuk", "Keluar"].includes(jenis)) {
            hapusUploadBaru(req);

            return res.status(400).json({
                message: "Jenis transaksi tidak valid.",
            });
        }

        const nilai = Number(jumlah);

        if (!Number.isFinite(nilai) || nilai <= 0) {
            hapusUploadBaru(req);

            return res.status(400).json({
                message: "Jumlah transaksi harus lebih dari 0.",
            });
        }

        const [lama] = await koneksi.query(
            `SELECT atribut
             FROM transaksi_keuangan
             WHERE id_transaksi = ?`,
            [id]
        );

        if (!lama.length) {
            hapusUploadBaru(req);

            return res.status(404).json({
                message: "Transaksi tidak ditemukan.",
            });
        }

        const jenisDatabase =
            jenis === "Masuk" ? "Pemasukan" : "Pengeluaran";

        const namaFile = req.file
            ? `uploads/keuangan/${req.file.filename}`
            : lama[0].atribut;

        await koneksi.query(
            `UPDATE transaksi_keuangan
             SET tanggal = ?,
                 jenis = ?,
                 kategori = ?,
                 jumlah = ?,
                 keterangan = ?,
                 atribut = ?
             WHERE id_transaksi = ?`,
            [
                tanggal,
                jenisDatabase,
                kategori,
                nilai,
                keterangan.trim(),
                namaFile,
                id,
            ]
        );

        if (req.file && lama[0].atribut) {
            hapusFile(lama[0].atribut);
        }

        res.json({
            message: "Transaksi berhasil diubah.",
        });
    } catch (error) {
        hapusUploadBaru(req);

        console.error("Ubah transaksi:", error);

        res.status(500).json({
            message: "Gagal mengubah transaksi.",
        });
    }
};

// Menghapus transaksi manual
const hapusTransaksi = async (req, res) => {
    try {
        const { id } = req.params;

        const [hasil] = await koneksi.query(
            `SELECT atribut
             FROM transaksi_keuangan
             WHERE id_transaksi = ?`,
            [id]
        );

        if (!hasil.length) {
            return res.status(404).json({
                message: "Transaksi tidak ditemukan.",
            });
        }

        await koneksi.query(
            `DELETE FROM transaksi_keuangan
             WHERE id_transaksi = ?`,
            [id]
        );

        if (hasil[0].atribut) {
            hapusFile(hasil[0].atribut);
        }

        res.json({
            message: "Transaksi berhasil dihapus.",
        });
    } catch (error) {
        console.error("Hapus transaksi:", error);

        res.status(500).json({
            message: "Gagal menghapus transaksi.",
        });
    }
};

module.exports = {
    getTransaksi,
    tambahTransaksi,
    ubahTransaksi,
    hapusTransaksi,
};
