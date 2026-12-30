
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent,
    DialogContentText, DialogTitle, FormHelperText, IconButton, InputAdornment,
    MenuItem, Pagination, Snackbar, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AttachFile from '@mui/icons-material/AttachFile';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import { palette } from '../../theme/theme';

const API_URL = 'http://localhost:5000/api/keuangan';
const API_FILE = 'http://localhost:5000';

const PER_PAGE = 10;
const MAKS_BERKAS = 1024 * 1024;
const BERKAS_BOLEH = ['image/jpeg', 'image/png', 'application/pdf'];

const NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const KATEGORI = {
    Masuk: ['Uang Fasilitas Asrama', 'Donasi', 'Lainnya'],
    Keluar: ['Operasional', 'Gaji/honor', 'Konsumsi', 'Perlengkapan', 'Lainnya'],
};

const SEMUA_KATEGORI = [
    ...new Set([...KATEGORI.Masuk, ...KATEGORI.Keluar]),
];

const FORM_KOSONG = {
    jenis: 'Keluar',
    tanggal: '',
    kategori: '',
    keterangan: '',
    jumlah: '',
    file: null,
    namaFile: '',
};

const dua = (n) => String(n).padStart(2, '0');

const hariIniIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
};

const tanggalSaja = (tanggal) => {
    if (!tanggal) return '';
    return String(tanggal).slice(0, 10);
};

const labelBulan = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    return `${NAMA_BULAN[m - 1]} ${y}`;
};

const formatTanggal = (iso) => {
    const tanggal = tanggalSaja(iso);
    if (!tanggal) return '-';

    const [tahun, bulan, hari] = tanggal.split('-').map(Number);

    return new Date(tahun, bulan - 1, hari).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
};

const rupiah = (n) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(n) || 0);

const ringkas = (n) => {
    const abs = Math.abs(n);
    const tanda = n < 0 ? '-' : '';
    const angka = (v) =>
        v.toLocaleString('id-ID', { maximumFractionDigits: 1 });

    if (abs >= 1e9) return `${tanda}Rp ${angka(abs / 1e9)} M`;
    if (abs >= 1e6) return `${tanda}Rp ${angka(abs / 1e6)} jt`;

    return `${tanda}${rupiah(abs)}`;
};

// Mengambil token dari penyimpanan login
const ambilToken = () => {
    const kemungkinanKunci = [
        'token',
        'authToken',
        'rsqToken',
        'accessToken',
    ];

    for (const kunci of kemungkinanKunci) {
        const nilai = localStorage.getItem(kunci);

        if (nilai) {
            try {
                const parsed = JSON.parse(nilai);
                if (typeof parsed === 'string') return parsed;
                if (parsed?.token) return parsed.token;
            } catch {
                return nilai;
            }
        }
    }

    // Jika token disimpan di dalam object user/auth
    for (let i = 0; i < localStorage.length; i++) {
        const kunci = localStorage.key(i);
        const nilai = localStorage.getItem(kunci);

        if (!nilai) continue;

        try {
            const parsed = JSON.parse(nilai);

            if (parsed?.token) return parsed.token;
            if (parsed?.accessToken) return parsed.accessToken;
        } catch {
            // Lewati item yang bukan JSON
        }
    }

    return null;
};

const buatHeaders = () => {
    const token = ambilToken();

    if (!token) {
        throw new Error('Token login tidak ditemukan. Silakan login ulang sebagai Admin.');
    }

    return {
        Authorization: `Bearer ${token}`,
    };
};

const bacaRespons = async (response) => {
    let hasil;

    try {
        hasil = await response.json();
    } catch {
        hasil = {};
    }

    if (!response.ok) {
        throw new Error(
            hasil.message || `Permintaan gagal (${response.status}).`
        );
    }

    return hasil;
};

export default function KelolaKeuangan() {
    const navigate = useNavigate();

    const hariIni = hariIniIso();
    const bulanSekarang = hariIni.slice(0, 7);

    const [transaksi, setTransaksi] = useState([]);
    const [loading, setLoading] = useState(true);
    const [menyimpan, setMenyimpan] = useState(false);

    const [filterBulan, setFilterBulan] = useState(bulanSekarang);
    const [filterKategori, setFilterKategori] = useState('all');
    const [filterJenis, setFilterJenis] = useState('all');
    const [halaman, setHalaman] = useState(1);

    const [dialog, setDialog] = useState(null);
    const [form, setForm] = useState(FORM_KOSONG);
    const [errors, setErrors] = useState({});
    const [hapus, setHapus] = useState(null);
    const [lihat, setLihat] = useState(null);
    const [notif, setNotif] = useState(null);

    // =========================================
    // MENGAMBIL DATA DARI BACKEND
    // =========================================

    const muatTransaksi = useCallback(async () => {
        try {
            setLoading(true);

            const response = await fetch(API_URL, {
                method: 'GET',
                headers: buatHeaders(),
            });

            const hasil = await bacaRespons(response);

            const daftar = Array.isArray(hasil.data)
                ? hasil.data.map((item) => ({
                    ...item,
                    tanggal: tanggalSaja(item.tanggal),
                    jumlah: Number(item.jumlah) || 0,
                    otomatis: Boolean(item.otomatis),
                }))
                : [];

            setTransaksi(daftar);
        } catch (error) {
            setNotif({
                text: error.message || 'Gagal mengambil data keuangan.',
                severity: 'error',
            });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        muatTransaksi();
    }, [muatTransaksi]);

    // =========================================
    // REKAP TRANSAKSI
    // =========================================

    const opsiBulan = useMemo(() => {
        const bulanData = transaksi
            .filter((t) => t.tanggal)
            .map((t) => t.tanggal.slice(0, 7));

        return [
            ...new Set([bulanSekarang, ...bulanData]),
        ].sort().reverse();
    }, [transaksi, bulanSekarang]);

    const rekap = useMemo(() => {
        const dalamBulan = transaksi.filter(
            (t) =>
                filterBulan === 'all' ||
                t.tanggal.startsWith(filterBulan)
        );

        const sampaiBulan = transaksi.filter(
            (t) =>
                filterBulan === 'all' ||
                t.tanggal.slice(0, 7) <= filterBulan
        );

        const jumlahJenis = (daftar, jenis) =>
            daftar
                .filter((t) => t.jenis === jenis)
                .reduce((total, t) => total + t.jumlah, 0);

        return {
            masuk: jumlahJenis(dalamBulan, 'Masuk'),
            keluar: jumlahJenis(dalamBulan, 'Keluar'),
            saldo:
                jumlahJenis(sampaiBulan, 'Masuk') -
                jumlahJenis(sampaiBulan, 'Keluar'),
        };
    }, [transaksi, filterBulan]);

    // =========================================
    // FILTER DAN PAGINATION
    // =========================================

    const terfilter = useMemo(
        () =>
            transaksi
                .filter(
                    (t) =>
                        (filterBulan === 'all' ||
                            t.tanggal.startsWith(filterBulan)) &&
                        (filterKategori === 'all' ||
                            t.kategori === filterKategori) &&
                        (filterJenis === 'all' ||
                            t.jenis === filterJenis)
                )
                .sort(
                    (a, b) =>
                        b.tanggal.localeCompare(a.tanggal) ||
                        String(b.id).localeCompare(String(a.id))
                ),
        [transaksi, filterBulan, filterKategori, filterJenis]
    );

    const totalHalaman = Math.max(
        1,
        Math.ceil(terfilter.length / PER_PAGE)
    );

    const halamanAman = Math.min(halaman, totalHalaman);
    const mulai = (halamanAman - 1) * PER_PAGE;
    const tampil = terfilter.slice(mulai, mulai + PER_PAGE);

    const ubahFilter = (setter) => (e) => {
        setter(e.target.value);
        setHalaman(1);
    };

    // =========================================
    // FORM TAMBAH DAN EDIT
    // =========================================

    const bukaTambah = () => {
        setForm({
            ...FORM_KOSONG,
            tanggal: hariIni,
        });

        setErrors({});
        setDialog({ mode: 'tambah' });
    };

    const bukaUbah = (t) => {
        setForm({
            jenis: t.jenis,
            tanggal: t.tanggal,
            kategori: t.kategori,
            keterangan: t.keterangan,
            jumlah: String(t.jumlah),
            file: null,
            namaFile: t.namaFile || '',
        });

        setErrors({});
        setDialog({
            mode: 'ubah',
            id: t.id,
        });
    };

    const tutupDialog = () => {
        if (!menyimpan) setDialog(null);
    };

    const ubahForm = (e) => {
        const { name, value } = e.target;

        setForm((prev) => {
            const baru = { ...prev, [name]: value };

            if (
                name === 'jenis' &&
                !KATEGORI[value].includes(prev.kategori)
            ) {
                baru.kategori = '';
            }

            return baru;
        });

        setErrors((prev) => ({
            ...prev,
            [name]: '',
        }));
    };

    const ubahJumlah = (e) => {
        setForm((prev) => ({
            ...prev,
            jumlah: e.target.value.replace(/\D/g, ''),
        }));

        setErrors((prev) => ({
            ...prev,
            jumlah: '',
        }));
    };

    // =========================================
    // UPLOAD BUKTI TRANSAKSI
    // =========================================

    const pilihBerkas = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';

        if (!file) return;

        if (!BERKAS_BOLEH.includes(file.type)) {
            setErrors((prev) => ({
                ...prev,
                berkas: 'Format berkas harus JPG, PNG, atau PDF.',
            }));
            return;
        }

        if (file.size > MAKS_BERKAS) {
            setErrors((prev) => ({
                ...prev,
                berkas: 'Ukuran berkas maksimal 1 MB.',
            }));
            return;
        }

        setForm((prev) => ({
            ...prev,
            file,
            namaFile: file.name,
        }));

        setErrors((prev) => ({
            ...prev,
            berkas: '',
        }));
    };

    const hapusBerkas = () => {
        setForm((prev) => ({
            ...prev,
            file: null,
            namaFile: '',
        }));
    };

    // =========================================
    // SIMPAN TRANSAKSI KE DATABASE
    // =========================================

    const simpan = async (e) => {
        e.preventDefault();

        const keterangan = form.keterangan.trim();
        const jumlah = Number(form.jumlah);
        const baru = {};

        if (!form.tanggal) {
            baru.tanggal = 'Tanggal wajib diisi.';
        } else if (form.tanggal > hariIni) {
            baru.tanggal = 'Tanggal tidak boleh setelah hari ini.';
        }

        if (!form.kategori) {
            baru.kategori = 'Pilih kategori.';
        }

        if (!keterangan) {
            baru.keterangan = 'Keterangan wajib diisi.';
        }

        if (!jumlah || jumlah <= 0) {
            baru.jumlah = 'Jumlah harus lebih dari 0.';
        }

        setErrors(baru);

        if (Object.keys(baru).length > 0) return;

        try {
            setMenyimpan(true);

            const dataForm = new FormData();

            dataForm.append('tanggal', form.tanggal);
            dataForm.append('keterangan', keterangan);
            dataForm.append('kategori', form.kategori);
            dataForm.append('jenis', form.jenis);
            dataForm.append('jumlah', String(jumlah));

            if (form.file) {
                dataForm.append('bukti', form.file);
            }

            const modeUbah = dialog.mode === 'ubah';

            const response = await fetch(
                modeUbah
                    ? `${API_URL}/${dialog.id}`
                    : API_URL,
                {
                    method: modeUbah ? 'PUT' : 'POST',
                    headers: buatHeaders(),
                    body: dataForm,
                }
            );

            const hasil = await bacaRespons(response);

            await muatTransaksi();

            if (filterBulan !== 'all') {
                setFilterBulan(form.tanggal.slice(0, 7));
            }

            setHalaman(1);

            setDialog(null);

            setNotif({
                text:
                    hasil.message ||
                    (modeUbah
                        ? 'Transaksi berhasil diubah.'
                        : 'Transaksi berhasil dicatat.'),
                severity: 'success',
            });
        } catch (error) {
            setNotif({
                text: error.message || 'Gagal menyimpan transaksi.',
                severity: 'error',
            });
        } finally {
            setMenyimpan(false);
        }
    };

    // =========================================
    // HAPUS TRANSAKSI DARI DATABASE
    // =========================================

    const konfirmasiHapus = async () => {
        if (!hapus) return;

        try {
            const response = await fetch(
                `${API_URL}/${hapus.id}`,
                {
                    method: 'DELETE',
                    headers: buatHeaders(),
                }
            );

            const hasil = await bacaRespons(response);

            setHapus(null);

            await muatTransaksi();

            setNotif({
                text: hasil.message || 'Transaksi berhasil dihapus.',
                severity: 'success',
            });
        } catch (error) {
            setNotif({
                text: error.message || 'Gagal menghapus transaksi.',
                severity: 'error',
            });
        }
    };

    // =========================================
    // KOLOM BUKTI
    // =========================================

    const kolomBukti = (t) => {
        if (t.otomatis) {
            return (
                <Button
                    size="small"
                    onClick={() =>
                        navigate(`/admin/verifikasi?id=${t.buktiId}`)
                    }
                >
                    Dari verifikasi
                </Button>
            );
        }

        if (t.urlBukti || t.namaFile) {
            return (
                <Button
                    size="small"
                    onClick={() => setLihat(t)}
                >
                    {t.jenis === 'Keluar'
                        ? 'Lihat nota'
                        : 'Lihat bukti'}
                </Button>
            );
        }

        return (
            <Typography color="text.secondary">–</Typography>
        );
    };

    const judulBulan =
        filterBulan === 'all'
            ? 'Semua bulan'
            : labelBulan(filterBulan);

    const keteranganBulan =
        filterBulan === 'all' ? 'total' : 'bulan ini';

    // =========================================
    // TAMPILAN
    // =========================================

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>

            {/* Judul dan tombol */}
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 2,
                }}
            >
                <Typography color="text.secondary">
                    Catat dan rekap pemasukan serta pengeluaran pondok. {judulBulan}
                </Typography>

                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={muatTransaksi}
                        disabled={loading}
                    >
                        Muat ulang
                    </Button>

                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={bukaTambah}
                    >
                        Catat transaksi
                    </Button>
                </Box>
            </Box>

            {/* Ringkasan */}
            <Box
                sx={{
                    display: 'grid',
                    gap: 2,
                    gridTemplateColumns: {
                        xs: '1fr',
                        sm: 'repeat(3, 1fr)',
                    },
                }}
            >
                {[
                    [`Pemasukan ${keteranganBulan}`, rekap.masuk, palette.pineTeal],
                    [`Pengeluaran ${keteranganBulan}`, rekap.keluar, palette.pineTeal],
                    [
                        'Saldo kas',
                        rekap.saldo,
                        rekap.saldo < 0 ? '#D32F2F' : palette.pineTeal,
                    ],
                ].map(([label, nilai, warna]) => (
                    <Card
                        key={label}
                        variant="outlined"
                        sx={{
                            p: 2,
                            borderRadius: 3,
                            borderColor: palette.aquamarine,
                        }}
                    >
                        <Typography
                            variant="body2"
                            sx={{
                                fontWeight: 700,
                                color: palette.pineTeal,
                            }}
                        >
                            {label}
                        </Typography>

                        <Typography
                            variant="h4"
                            sx={{
                                fontWeight: 700,
                                color: warna,
                                mt: 0.5,
                            }}
                        >
                            {ringkas(nilai)}
                        </Typography>

                        <Typography variant="caption" color="text.secondary">
                            {rupiah(nilai)}
                        </Typography>
                    </Card>
                ))}
            </Box>

            {/* Filter */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                <TextField
                    select
                    size="small"
                    value={filterKategori}
                    onChange={ubahFilter(setFilterKategori)}
                    sx={{ minWidth: 200, bgcolor: '#fff' }}
                    slotProps={{
                        htmlInput: { 'aria-label': 'Filter kategori' },
                    }}
                >
                    <MenuItem value="all">Semua Kategori</MenuItem>
                    {SEMUA_KATEGORI.map((k) => (
                        <MenuItem key={k} value={k}>{k}</MenuItem>
                    ))}
                </TextField>

                <TextField
                    select
                    size="small"
                    value={filterJenis}
                    onChange={ubahFilter(setFilterJenis)}
                    sx={{ minWidth: 170, bgcolor: '#fff' }}
                    slotProps={{
                        htmlInput: { 'aria-label': 'Filter jenis' },
                    }}
                >
                    <MenuItem value="all">Semua jenis</MenuItem>
                    <MenuItem value="Masuk">Masuk</MenuItem>
                    <MenuItem value="Keluar">Keluar</MenuItem>
                </TextField>

                <TextField
                    select
                    size="small"
                    value={filterBulan}
                    onChange={ubahFilter(setFilterBulan)}
                    sx={{ minWidth: 190, bgcolor: '#fff' }}
                    slotProps={{
                        htmlInput: { 'aria-label': 'Filter bulan' },
                    }}
                >
                    <MenuItem value="all">Semua Bulan</MenuItem>
                    {opsiBulan.map((b) => (
                        <MenuItem key={b} value={b}>
                            {labelBulan(b)}
                        </MenuItem>
                    ))}
                </TextField>
            </Box>

            {/* Tabel */}
            <Card sx={{ borderRadius: 3, overflow: 'hidden' }}>
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Tanggal</TableCell>
                                <TableCell>Keterangan</TableCell>
                                <TableCell>Kategori</TableCell>
                                <TableCell align="center">Jenis</TableCell>
                                <TableCell align="right">Jumlah</TableCell>
                                <TableCell align="center">Bukti</TableCell>
                                <TableCell align="center">Aksi</TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {tampil.map((t) => (
                                <TableRow key={`${t.otomatis ? 'spp' : 'manual'}-${t.id}`} hover>
                                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                        {formatTanggal(t.tanggal)}
                                    </TableCell>

                                    <TableCell sx={{ fontWeight: 600 }}>
                                        {t.keterangan}
                                    </TableCell>

                                    <TableCell>{t.kategori}</TableCell>

                                    <TableCell align="center">
                                        <Chip
                                            label={t.jenis}
                                            size="small"
                                            color={t.jenis === 'Masuk' ? 'success' : 'error'}
                                            variant={t.jenis === 'Masuk' ? 'filled' : 'outlined'}
                                            sx={{ fontWeight: 600, minWidth: 64 }}
                                        />
                                    </TableCell>

                                    <TableCell
                                        align="right"
                                        sx={{
                                            whiteSpace: 'nowrap',
                                            fontWeight: 600,
                                            color:
                                                t.jenis === 'Keluar'
                                                    ? 'error.main'
                                                    : 'text.primary',
                                        }}
                                    >
                                        {t.jenis === 'Keluar' ? '-' : ''}
                                        {rupiah(t.jumlah)}
                                    </TableCell>

                                    <TableCell align="center">
                                        {kolomBukti(t)}
                                    </TableCell>

                                    <TableCell
                                        align="center"
                                        sx={{ whiteSpace: 'nowrap' }}
                                    >
                                        {t.otomatis ? (
                                            <Tooltip title="Dicatat otomatis dari verifikasi pembayaran. Ubah lewat halaman Verifikasi.">
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        disabled
                                                        aria-label="Transaksi otomatis, tidak bisa diubah"
                                                    >
                                                        <LockOutlined fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>
                                        ) : (
                                            <>
                                                <Tooltip title="Ubah">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => bukaUbah(t)}
                                                        aria-label={`Ubah ${t.keterangan}`}
                                                    >
                                                        <EditIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>

                                                <Tooltip title="Hapus">
                                                    <IconButton
                                                        size="small"
                                                        color="error"
                                                        onClick={() => setHapus(t)}
                                                        aria-label={`Hapus ${t.keterangan}`}
                                                    >
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>

                {loading && (
                    <Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                        Memuat data keuangan...
                    </Typography>
                )}

                {!loading && terfilter.length === 0 && (
                    <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>
                        {transaksi.length === 0
                            ? 'Belum ada transaksi di database. Klik "Catat transaksi" untuk mencatat yang pertama.'
                            : 'Tidak ada transaksi yang cocok. Ubah kategori, jenis, atau bulan.'}
                    </Typography>
                )}
            </Card>

            {/* Pagination */}
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1,
                }}
            >
                <Typography variant="body2" color="text.secondary">
                    {terfilter.length === 0
                        ? 'Menampilkan 0 transaksi'
                        : `Menampilkan ${mulai + 1}-${mulai + tampil.length} dari ${terfilter.length} transaksi`}
                </Typography>

                <Pagination
                    count={totalHalaman}
                    page={halamanAman}
                    onChange={(_, nomor) => setHalaman(nomor)}
                    variant="outlined"
                    shape="rounded"
                    sx={{
                        '& .MuiPaginationItem-root': {
                            borderColor: palette.pineTeal,
                            color: palette.pineTeal,
                            fontWeight: 600,
                            borderRadius: 2,
                        },
                        '& .MuiPaginationItem-root.Mui-selected': {
                            bgcolor: palette.frostedMint,
                            borderColor: palette.pineTeal,
                        },
                    }}
                />
            </Box>

            {/* Dialog tambah / ubah */}
            <Dialog
                open={Boolean(dialog)}
                onClose={tutupDialog}
                fullWidth
                maxWidth="xs"
                slotProps={{
                    paper: {
                        component: 'form',
                        onSubmit: simpan,
                        noValidate: true,
                    },
                }}
            >
                <DialogTitle sx={{ fontWeight: 700 }}>
                    {dialog?.mode === 'ubah' ? 'Ubah Transaksi' : 'Catat Transaksi'}
                </DialogTitle>

                <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
                    <TextField
                        select
                        label="Jenis"
                        name="jenis"
                        value={form.jenis}
                        onChange={ubahForm}
                        fullWidth
                    >
                        <MenuItem value="Masuk">Masuk (pemasukan)</MenuItem>
                        <MenuItem value="Keluar">Keluar (pengeluaran)</MenuItem>
                    </TextField>

                    <TextField
                        label="Tanggal"
                        name="tanggal"
                        type="date"
                        value={form.tanggal}
                        onChange={ubahForm}
                        error={Boolean(errors.tanggal)}
                        helperText={errors.tanggal}
                        slotProps={{
                            inputLabel: { shrink: true },
                            htmlInput: { max: hariIni },
                        }}
                        fullWidth
                    />

                    <TextField
                        select
                        label="Kategori"
                        name="kategori"
                        value={form.kategori}
                        onChange={ubahForm}
                        error={Boolean(errors.kategori)}
                        helperText={errors.kategori}
                        fullWidth
                    >
                        {KATEGORI[form.jenis].map((k) => (
                            <MenuItem key={k} value={k}>{k}</MenuItem>
                        ))}
                    </TextField>

                    <TextField
                        label="Keterangan"
                        name="keterangan"
                        value={form.keterangan}
                        onChange={ubahForm}
                        error={Boolean(errors.keterangan)}
                        helperText={errors.keterangan || 'Contoh: Konsumsi santri, Honor ustadz'}
                        autoFocus
                        fullWidth
                    />

                    <TextField
                        label="Jumlah"
                        name="jumlah"
                        value={
                            form.jumlah
                                ? Number(form.jumlah).toLocaleString('id-ID')
                                : ''
                        }
                        onChange={ubahJumlah}
                        error={Boolean(errors.jumlah)}
                        helperText={errors.jumlah}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">Rp</InputAdornment>
                                ),
                            },
                            htmlInput: { inputMode: 'numeric' },
                        }}
                        fullWidth
                    />

                    {/* Bukti transaksi */}
                    <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.75 }}>
                            {form.jenis === 'Keluar' ? 'Nota' : 'Bukti'} (tidak wajib)
                        </Typography>

                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                flexWrap: 'wrap',
                            }}
                        >
                            <Button
                                component="label"
                                variant="outlined"
                                startIcon={<AttachFile />}
                            >
                                {form.namaFile ? 'Ganti berkas' : 'Pilih berkas'}

                                <input
                                    type="file"
                                    hidden
                                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                                    onChange={pilihBerkas}
                                />
                            </Button>

                            {form.namaFile && (
                                <>
                                    <Typography variant="body2" noWrap sx={{ maxWidth: 160 }}>
                                        {form.namaFile}
                                    </Typography>

                                    <Button
                                        size="small"
                                        color="error"
                                        onClick={hapusBerkas}
                                    >
                                        {form.file ? 'Batalkan berkas baru' : 'Lepas pilihan'}
                                    </Button>
                                </>
                            )}
                        </Box>

                        <FormHelperText error={Boolean(errors.berkas)}>
                            {errors.berkas || 'Format JPG, PNG, atau PDF. Maksimal 1 MB.'}
                        </FormHelperText>

                        {dialog?.mode === 'ubah' && !form.file && form.namaFile && (
                            <FormHelperText>
                                Bukti lama tetap tersimpan jika tidak memilih berkas pengganti.
                            </FormHelperText>
                        )}
                    </Box>
                </DialogContent>

                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={tutupDialog} disabled={menyimpan}>
                        Batal
                    </Button>

                    <Button
                        type="submit"
                        variant="contained"
                        disabled={menyimpan}
                    >
                        {menyimpan
                            ? 'Menyimpan...'
                            : dialog?.mode === 'ubah'
                                ? 'Simpan'
                                : 'Catat'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Dialog lihat bukti */}
            <Dialog
                open={Boolean(lihat)}
                onClose={() => setLihat(null)}
                fullWidth
                maxWidth="sm"
            >
                {lihat && (
                    <>
                        <DialogTitle sx={{ fontWeight: 700 }}>
                            {lihat.jenis === 'Keluar' ? 'Nota' : 'Bukti'}: {lihat.keterangan}
                        </DialogTitle>

                        <DialogContent dividers>
                            <Box
                                sx={{
                                    minHeight: 160,
                                    borderRadius: 2,
                                    bgcolor: palette.honeydew,
                                    border: `1px dashed ${palette.aquamarine}`,
                                    display: 'grid',
                                    placeItems: 'center',
                                    p: 2,
                                    textAlign: 'center',
                                }}
                            >
                                {lihat.urlBukti && /\.(jpg|jpeg|png)$/i.test(lihat.urlBukti) ? (
                                    <Box
                                        component="img"
                                        src={lihat.urlBukti}
                                        alt={`Bukti ${lihat.keterangan}`}
                                        sx={{
                                            maxWidth: '100%',
                                            maxHeight: 360,
                                            display: 'block',
                                        }}
                                    />
                                ) : (
                                    <Box>
                                        <InsertDriveFileOutlined
                                            sx={{
                                                fontSize: 48,
                                                color: palette.turfGreen,
                                            }}
                                        />

                                        <Typography sx={{ fontWeight: 600 }}>
                                            {lihat.namaFile || 'Berkas bukti'}
                                        </Typography>

                                        {lihat.urlBukti && (
                                            <Button
                                                component="a"
                                                href={lihat.urlBukti}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                sx={{ mt: 1 }}
                                            >
                                                Buka / Unduh berkas
                                            </Button>
                                        )}
                                    </Box>
                                )}
                            </Box>

                            <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{ mt: 1.5 }}
                            >
                                {formatTanggal(lihat.tanggal)} · {lihat.kategori} · {rupiah(lihat.jumlah)}
                            </Typography>
                        </DialogContent>

                        <DialogActions sx={{ px: 3, py: 2 }}>
                            <Button
                                variant="contained"
                                onClick={() => setLihat(null)}
                            >
                                Tutup
                            </Button>
                        </DialogActions>
                    </>
                )}
            </Dialog>

            {/* Dialog konfirmasi hapus */}
            <Dialog
                open={Boolean(hapus)}
                onClose={() => setHapus(null)}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle sx={{ fontWeight: 700 }}>
                    Hapus transaksi?
                </DialogTitle>

                <DialogContent>
                    <DialogContentText>
                        <strong>{hapus?.keterangan}</strong>
                        {' '}({hapus && rupiah(hapus.jumlah)}, {hapus?.jenis})
                        {' '}akan dihapus dan saldo kas dihitung ulang.
                        Tindakan ini tidak bisa dikembalikan.
                    </DialogContentText>
                </DialogContent>

                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setHapus(null)}>
                        Batal
                    </Button>

                    <Button
                        color="error"
                        variant="contained"
                        onClick={konfirmasiHapus}
                    >
                        Hapus
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Notifikasi */}
            <Snackbar
                open={Boolean(notif)}
                autoHideDuration={5000}
                onClose={() => setNotif(null)}
                anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'center',
                }}
            >
                <Alert
                    severity={notif?.severity ?? 'success'}
                    onClose={() => setNotif(null)}
                    variant="filled"
                >
                    {notif?.text}
                </Alert>
            </Snackbar>
        </Box>
    );
}
