
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent,
    DialogContentText, DialogTitle, InputAdornment, MenuItem, Pagination,
    Snackbar, Table, TableBody, TableCell, TableContainer, TableHead,
    TableRow, TextField, Typography, CircularProgress,
} from '@mui/material';
import { palette } from '../../theme/theme';

const API_URL = 'http://localhost:5000/api/spp';
const PER_PAGE = 10;

const NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const STATUS = [
    'Dibebaskan Beasiswa',
    'Belum bayar',
    'Menunggu verifikasi',
    'Sudah bayar',
    'Ditolak',
    'Terlambat',
];

const WARNA_STATUS = {
    'Dibebaskan Beasiswa': 'success',
    'Belum bayar': 'warning',
    'Menunggu verifikasi': 'info',
    'Sudah bayar': 'success',
    Ditolak: 'error',
    Terlambat: 'error',
};

const dua = (n) => String(n).padStart(2, '0');

const tanggalLokal = (d) =>
    `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;

const bulanDari = (d) =>
    `${d.getFullYear()}-${dua(d.getMonth() + 1)}`;

const tambahBulan = (ym, n) => {
    const [y, m] = ym.split('-').map(Number);
    return bulanDari(new Date(y, m - 1 + n, 1));
};

const labelBulan = (ym) => {
    if (!ym) return '-';
    const [y, m] = ym.split('-').map(Number);
    return `${NAMA_BULAN[m - 1]} ${y}`;
};

const formatTanggal = (iso) => {
    if (!iso) return '-';

    return new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', {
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

// Mengambil token login dan mengirim request ke backend.
const requestAPI = async (url, options = {}) => {
    const token = localStorage.getItem('token');

    if (!token) {
        throw new Error('Sesi login tidak ditemukan. Silakan login kembali.');
    }

    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...options.headers,
        },
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Terjadi kesalahan pada server.');
    }

    return result;
};

export default function DataSpp() {
    const navigate = useNavigate();

    const hariIni = tanggalLokal(new Date());
    const bulanSekarang = bulanDari(new Date());

    const [tagihan, setTagihan] = useState([]);
    const [pengaturan, setPengaturan] = useState([]);

    const [atur, setAtur] = useState(() => {
        const bulan = tambahBulan(bulanSekarang, 1);

        return {
            nominal: '300000',
            bulan,
            jatuhTempo: `${bulan}-20`,
        };
    });

    const [errors, setErrors] = useState({});
    const [rencana, setRencana] = useState(null);

    const [filterBulan, setFilterBulan] = useState('all');
    const [filterStatus, setFilterStatus] = useState('all');
    const [filterKelompok, setFilterKelompok] = useState('all');

    const [halaman, setHalaman] = useState(1);
    const [notif, setNotif] = useState(null);

    const [loading, setLoading] = useState(true);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [loadingBuat, setLoadingBuat] = useState(false);

    // =====================================
    // MEMUAT DATA DARI BACKEND
    // =====================================

    const muatDataSpp = async () => {
        try {
            setLoading(true);

            const result = await requestAPI(API_URL);

            const dataTagihan = (result.tagihan || []).map((item) => ({
                ...item,
                id: item.id_tagihan,
                nama: item.nama,
                nis: item.nis,
                kelompok: item.kelompok || '-',
                bulan: item.bulan,
                jumlah: Number(item.jumlah),
                jatuhTempo: item.jatuh_tempo,
                status: item.statusTampil,
                statusVerifikasi: item.status_verifikasi,
                buktiPembayaran: item.bukti_pembayaran,
            }));

            setTagihan(dataTagihan);
            setPengaturan(result.pengaturan || []);

            // Menggunakan pengaturan terbaru jika tersedia.
            if (result.pengaturan?.length > 0) {
                const terbaru = result.pengaturan[0];

                setAtur({
                    nominal: String(Number(terbaru.nominal)),
                    bulan: terbaru.bulan,
                    jatuhTempo: terbaru.jatuh_tempo,
                });
            }

            if (dataTagihan.length > 0) {
                const bulanTerbaru = [...dataTagihan]
                    .map((item) => item.bulan)
                    .sort()
                    .reverse()[0];

                setFilterBulan((prev) =>
                    prev === 'all' ? bulanTerbaru : prev
                );
            }
        } catch (error) {
            setNotif({
                text: error.message,
                severity: 'error',
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        muatDataSpp();
    }, []);

    // =====================================
    // PILIHAN FILTER
    // =====================================

    const opsiBulanBerlaku = useMemo(
    () =>
        Array.from(
            { length: 12 },
            (_, i) => tambahBulan(bulanSekarang, i)
        ),
    [bulanSekarang]
);

    const opsiBulanFilter = useMemo(
        () =>
            [...new Set(tagihan.map((t) => t.bulan))]
                .sort()
                .reverse(),
        [tagihan]
    );

    const opsiKelompok = useMemo(
        () =>
            [...new Set(tagihan.map((t) => t.kelompok))]
                .filter(Boolean)
                .sort(),
        [tagihan]
    );

    // =====================================
    // DAFTAR TAGIHAN
    // =====================================

    const baris = useMemo(
        () =>
            tagihan
                .map((t) => ({
                    ...t,
                    statusTampil:
                        t.status === 'Belum bayar' &&
                        t.jatuhTempo < hariIni
                            ? 'Terlambat'
                            : t.status,
                }))
                .filter(
                    (t) =>
                        (filterBulan === 'all' ||
                            t.bulan === filterBulan) &&
                        (filterStatus === 'all' ||
                            t.statusTampil === filterStatus) &&
                        (filterKelompok === 'all' ||
                            t.kelompok === filterKelompok)
                )
                .sort((a, b) => a.nama.localeCompare(b.nama)),
        [
            tagihan,
            hariIni,
            filterBulan,
            filterStatus,
            filterKelompok,
        ]
    );

    const totalHalaman = Math.max(
        1,
        Math.ceil(baris.length / PER_PAGE)
    );

    const halamanAman = Math.min(halaman, totalHalaman);
    const mulai = (halamanAman - 1) * PER_PAGE;
    const tampil = baris.slice(mulai, mulai + PER_PAGE);

    const ubahFilter = (setter) => (e) => {
        setter(e.target.value);
        setHalaman(1);
    };

    // =====================================
    // PENGATURAN SPP
    // =====================================

    const ubahNominal = (e) => {
        setAtur((prev) => ({
            ...prev,
            nominal: e.target.value.replace(/\D/g, ''),
        }));

        setErrors((prev) => ({
            ...prev,
            nominal: '',
        }));
    };

    const ubahBulan = (e) => {
        const bulan = e.target.value;
        const hari = Math.min(
            Number(atur.jatuhTempo.slice(8, 10)) || 20,
            28
        );

        setAtur((prev) => ({
            ...prev,
            bulan,
            jatuhTempo: `${bulan}-${dua(hari)}`,
        }));
    };

    const ubahJatuhTempo = (e) => {
        setAtur((prev) => ({
            ...prev,
            jatuhTempo: e.target.value,
        }));

        setErrors((prev) => ({
            ...prev,
            jatuhTempo: '',
        }));
    };

    // =====================================
    // LANGKAH 1: PREVIEW TAGIHAN
    // =====================================

    const siapkanTagihan = async () => {
        const baru = {};

        if (!atur.nominal || Number(atur.nominal) <= 0) {
            baru.nominal = 'Nominal Uang Fasilitas Asrama wajib diisi.';
        }

        if (!atur.jatuhTempo) {
            baru.jatuhTempo = 'Tanggal jatuh tempo wajib diisi.';
        } else if (!atur.jatuhTempo.startsWith(`${atur.bulan}-`)) {
            baru.jatuhTempo =
                'Tanggal jatuh tempo harus sesuai dengan bulan Uang Fasilitas Asrama.';
        }

        setErrors(baru);

        if (Object.keys(baru).length > 0) return;

        try {
            setLoadingPreview(true);

            const result = await requestAPI(
                `${API_URL}/preview?bulan=${atur.bulan}`
            );

            const daftar = result.data || [];

            if (daftar.length === 0) {
                setNotif({
                    text: `Tidak ada santri aktif yang perlu dibuatkan tagihan ${labelBulan(atur.bulan)}. Semua sudah memiliki tagihan atau belum ada santri aktif.`,
                    severity: 'info',
                });

                return;
            }

            setRencana({
                bulan: atur.bulan,
                nominal: Number(atur.nominal),
                jatuhTempo: atur.jatuhTempo,
                daftar,
                dilewati: 0,
            });
        } catch (error) {
            setNotif({
                text: error.message,
                severity: 'error',
            });
        } finally {
            setLoadingPreview(false);
        }
    };

    // =====================================
    // LANGKAH 2: BUAT TAGIHAN OTOMATIS
    // =====================================

    const buatTagihan = async () => {
        if (!rencana) return;

        try {
            setLoadingBuat(true);

            const result = await requestAPI(
                `${API_URL}/tagihan/otomatis`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        bulan: rencana.bulan,
                        nominal: rencana.nominal,
                        jatuhTempo: rencana.jatuhTempo,
                    }),
                }
            );

            setRencana(null);

            setFilterBulan(rencana.bulan);
            setFilterStatus('all');
            setFilterKelompok('all');
            setHalaman(1);

            await muatDataSpp();

            setNotif({
                text: `${result.message} ${result.jumlah_dibebaskan || 0} santri dibebaskan karena beasiswa.`,
                severity: 'success',
            });
        } catch (error) {
            setNotif({
                text: error.message,
                severity: 'error',
            });
        } finally {
            setLoadingBuat(false);
        }
    };

    // =====================================
    // AKSI PER BARIS
    // =====================================

    const kirimTagihan = (t) => {
        setNotif({
            text: `Fitur pengiriman tagihan untuk ${t.nama} belum terhubung ke layanan notifikasi.`,
            severity: 'info',
        });
    };

    const kirimPengingat = (t) => {
        setNotif({
            text: `Fitur pengiriman pengingat untuk ${t.nama} belum terhubung ke layanan notifikasi.`,
            severity: 'info',
        });
    };

    const lihatBukti = (t) => {
        navigate(`/admin/verifikasi?id=${t.id_tagihan || t.id}`);
    };

    const aksiBaris = (t) => {
        switch (t.statusTampil) {
            case 'Belum bayar':
                return (
                    <Button
                        size="small"
                        onClick={() => kirimTagihan(t)}
                    >
                        Kirim tagihan
                    </Button>
                );

            case 'Terlambat':
                return (
                    <Button
                        size="small"
                        color="error"
                        onClick={() => kirimPengingat(t)}
                    >
                        Kirim pengingat
                    </Button>
                );

            case 'Menunggu verifikasi':
            case 'Sudah bayar':
            case 'Ditolak':
                return (
                    <Button
                        size="small"
                        onClick={() => lihatBukti(t)}
                    >
                        Lihat pembayaran
                    </Button>
                );

            default:
                return (
                    <Typography color="text.secondary">
                        –
                    </Typography>
                );
        }
    };

    // =====================================
    // TAMPILAN
    // =====================================

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>
            <Typography color="text.secondary" sx={{ mt: -1 }}>
                Pengaturan tagihan bulanan dan status pembayaran seluruh santri
            </Typography>

            {/* PENGATURAN SPP */}
            <Card
                sx={{
                    p: 3,
                    borderRadius: 3,
                    bgcolor: palette.honeydew,
                    borderColor: palette.aquamarine,
                }}
            >
                <Typography
                    variant="h6"
                    sx={{
                        fontWeight: 700,
                        color: palette.pineTeal,
                        mb: 2,
                    }}
                >
                    Pengaturan Uang Fasilitas Asrama
                </Typography>

                <Box
                    sx={{
                        display: 'grid',
                        gap: 2,
                        alignItems: 'start',
                        gridTemplateColumns: {
                            xs: '1fr',
                            md: 'repeat(3, 1fr) auto',
                        },
                    }}
                >
                    <TextField
                        label="Nominal Uang Fasilitas Asrama"
                        size="small"
                        value={
                            atur.nominal
                                ? Number(atur.nominal).toLocaleString('id-ID')
                                : ''
                        }
                        onChange={ubahNominal}
                        error={Boolean(errors.nominal)}
                        helperText={errors.nominal}
                        sx={{ bgcolor: '#fff' }}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        Rp
                                    </InputAdornment>
                                ),
                            },
                            htmlInput: {
                                inputMode: 'numeric',
                            },
                        }}
                    />

                    <TextField
                        label="Tanggal jatuh tempo"
                        type="date"
                        size="small"
                        value={atur.jatuhTempo}
                        onChange={ubahJatuhTempo}
                        error={Boolean(errors.jatuhTempo)}
                        helperText={errors.jatuhTempo}
                        sx={{ bgcolor: '#fff' }}
                        slotProps={{
                            inputLabel: {
                                shrink: true,
                            },
                        }}
                    />

                    <TextField
                        select
                        label="Bulan berlaku"
                        size="small"
                        value={atur.bulan}
                        onChange={ubahBulan}
                        sx={{ bgcolor: '#fff' }}
                    >
                        {opsiBulanBerlaku.map((b) => (
                            <MenuItem key={b} value={b}>
                                {labelBulan(b)}
                            </MenuItem>
                        ))}
                    </TextField>

                    <Button
                        variant="contained"
                        onClick={siapkanTagihan}
                        disabled={loadingPreview || loading}
                        sx={{ height: 40 }}
                    >
                        {loadingPreview
                            ? <CircularProgress size={20} color="inherit" />
                            : 'Buat tagihan otomatis'}
                    </Button>
                </Box>

                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 2 }}
                >
                    Tagihan otomatis dibuat untuk semua santri aktif.
                    Santri yang mencapai target hafalan pada bulan tersebut
                    dibebaskan dari tagihan Uang Fasilitas Asrama.
                </Typography>
            </Card>

            {/* FILTER */}
            <Box>
                <Typography
                    variant="h6"
                    sx={{
                        fontWeight: 700,
                        color: palette.pineTeal,
                        mb: 1.5,
                    }}
                >
                    Tagihan Uang Fasilitas Asrama seluruh santri
                </Typography>

                <Box
                    sx={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 2,
                    }}
                >
                    <TextField
                        select
                        size="small"
                        value={filterBulan}
                        onChange={ubahFilter(setFilterBulan)}
                        sx={{ minWidth: 190, bgcolor: '#fff' }}
                    >
                        <MenuItem value="all">
                            Semua Bulan
                        </MenuItem>

                        {opsiBulanFilter.map((b) => (
                            <MenuItem key={b} value={b}>
                                {labelBulan(b)}
                            </MenuItem>
                        ))}
                    </TextField>

                    <TextField
                        select
                        size="small"
                        value={filterStatus}
                        onChange={ubahFilter(setFilterStatus)}
                        sx={{ minWidth: 210, bgcolor: '#fff' }}
                    >
                        <MenuItem value="all">
                            Semua Status
                        </MenuItem>

                        {STATUS.map((s) => (
                            <MenuItem key={s} value={s}>
                                {s}
                            </MenuItem>
                        ))}
                    </TextField>

                    <TextField
                        select
                        size="small"
                        value={filterKelompok}
                        onChange={ubahFilter(setFilterKelompok)}
                        sx={{ minWidth: 190, bgcolor: '#fff' }}
                    >
                        <MenuItem value="all">
                            Semua Kelompok
                        </MenuItem>

                        {opsiKelompok.map((k) => (
                            <MenuItem key={k} value={k}>
                                {k}
                            </MenuItem>
                        ))}
                    </TextField>
                </Box>
            </Box>

            {/* TABEL */}
            <Card
                sx={{
                    borderRadius: 3,
                    overflow: 'hidden',
                }}
            >
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Santri</TableCell>
                                <TableCell>Kelompok</TableCell>
                                <TableCell>Jumlah tagihan</TableCell>
                                <TableCell>Jatuh tempo</TableCell>
                                <TableCell align="center">
                                    Status
                                </TableCell>
                                <TableCell align="center">
                                    Aksi
                                </TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={6}
                                        align="center"
                                        sx={{ py: 5 }}
                                    >
                                        <CircularProgress size={28} />
                                        <Typography
                                            color="text.secondary"
                                            sx={{ mt: 1 }}
                                        >
                                            Memuat data Uang Fasilitas Asrama...
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                tampil.map((t) => {
                                    const bebas =
                                        t.statusTampil ===
                                        'Dibebaskan Beasiswa';

                                    return (
                                        <TableRow
                                            key={t.id}
                                            hover
                                        >
                                            <TableCell>
                                                <Typography
                                                    sx={{ fontWeight: 600 }}
                                                >
                                                    {t.nama}
                                                </Typography>

                                                {filterBulan === 'all' && (
                                                    <Typography
                                                        variant="caption"
                                                        color="text.secondary"
                                                    >
                                                        {labelBulan(t.bulan)}
                                                    </Typography>
                                                )}
                                            </TableCell>

                                            <TableCell>
                                                {t.kelompok}
                                            </TableCell>

                                            <TableCell>
                                                {rupiah(t.jumlah)}
                                            </TableCell>

                                            <TableCell
                                                sx={{
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {bebas
                                                    ? '–'
                                                    : formatTanggal(t.jatuhTempo)}
                                            </TableCell>

                                            <TableCell align="center">
                                                <Chip
                                                    label={t.statusTampil}
                                                    size="small"
                                                    color={
                                                        WARNA_STATUS[
                                                            t.statusTampil
                                                        ] || 'default'
                                                    }
                                                    variant={
                                                        bebas
                                                            ? 'outlined'
                                                            : 'filled'
                                                    }
                                                    sx={{
                                                        fontWeight: 600,
                                                        minWidth: 130,
                                                    }}
                                                />
                                            </TableCell>

                                            <TableCell
                                                align="center"
                                                sx={{
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {aksiBaris(t)}
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>

                {!loading && baris.length === 0 && (
                    <Typography
                        color="text.secondary"
                        sx={{
                            p: 4,
                            textAlign: 'center',
                        }}
                    >
                        {tagihan.length === 0
                            ? 'Belum ada tagihan. Atur nominal dan jatuh tempo, lalu klik "Buat tagihan otomatis".'
                            : 'Tidak ada tagihan yang cocok. Ubah bulan, status, atau kelompok.'}
                    </Typography>
                )}
            </Card>

            {/* KETERANGAN DAN PAGINATION */}
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1,
                }}
            >
                <Typography
                    variant="body2"
                    color="text.secondary"
                >
                    {baris.length === 0
                        ? 'Menampilkan 0 tagihan'
                        : `Menampilkan ${mulai + 1}-${mulai + tampil.length} dari ${baris.length} tagihan`}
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

            {/* DIALOG KONFIRMASI */}
            <Dialog
                open={Boolean(rencana)}
                onClose={() => !loadingBuat && setRencana(null)}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle sx={{ fontWeight: 700 }}>
                    Buat tagihan otomatis?
                </DialogTitle>

                <DialogContent>
                    {rencana && (
                        <DialogContentText component="div">
                            Akan dibuat{' '}
                            <strong>
                                {rencana.daftar.length} tagihan
                            </strong>{' '}
                            untuk{' '}
                            <strong>
                                {labelBulan(rencana.bulan)}
                            </strong>:

                            <Box
                                component="ul"
                                sx={{ pl: 3, my: 1 }}
                            >
                                <li>
                                    {rencana.daftar.filter(
                                        (s) => !s.beasiswa
                                    ).length}{' '}
                                    santri membayar{' '}
                                    {rupiah(rencana.nominal)}, jatuh tempo{' '}
                                    {formatTanggal(rencana.jatuhTempo)}
                                </li>

                                <li>
                                    {rencana.daftar.filter(
                                        (s) => s.beasiswa
                                    ).length}{' '}
                                    santri dibebaskan karena beasiswa
                                </li>
                            </Box>

                            Tagihan hanya dibuat untuk santri aktif yang
                            belum memiliki tagihan pada bulan tersebut.
                        </DialogContentText>
                    )}
                </DialogContent>

                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button
                        onClick={() => setRencana(null)}
                        disabled={loadingBuat}
                    >
                        Batal
                    </Button>

                    <Button
                        variant="contained"
                        onClick={buatTagihan}
                        disabled={loadingBuat}
                    >
                        {loadingBuat
                            ? <CircularProgress size={20} color="inherit" />
                            : 'Buat Tagihan'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* NOTIFIKASI */}
            <Snackbar
                open={Boolean(notif)}
                autoHideDuration={4000}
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
