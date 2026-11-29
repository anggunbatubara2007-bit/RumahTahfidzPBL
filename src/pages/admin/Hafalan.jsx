
import { useEffect, useMemo, useState } from 'react';
import {
    Alert, Box, Button, Card, Chip, CircularProgress, LinearProgress,
    MenuItem, Pagination, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import Timer from '@mui/icons-material/Timer';
import { palette } from '../../theme/theme';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const TARGET = 20;
const PER_PAGE = 10;

const JENIS = ['Hafalan', "Muraja'ah"];

const WARNA_JENIS = {
    Hafalan: { bg: palette.frostedMint, text: palette.pineTeal },
    "Muraja'ah": { bg: '#DBEAFE', text: '#1E40AF' },
};

const WARNA_STATUS = {
    Tercapai: 'success',
    'Belum tercapai': 'warning',
    Tertinggal: 'error',
};

const formatTanggal = (iso) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

const getBulanIni = () => {
    const sekarang = new Date();

    return {
        tahun: sekarang.getFullYear(),
        bulan: sekarang.getMonth() + 1,
        nama: sekarang.toLocaleDateString('id-ID', {
            month: 'long',
            year: 'numeric',
        }),
    };
};

const statusBeasiswa = (progres, targetSampaiHariIni) => {
    if (progres >= TARGET) return 'Tercapai';
    return progres < targetSampaiHariIni
        ? 'Tertinggal'
        : 'Belum tercapai';
};

export default function Hafalan() {
    const [setoran, setSetoran] = useState([]);
    const [daftarKelompok, setDaftarKelompok] = useState([]);

    const [loading, setLoading] = useState(true);
    const [errorApi, setErrorApi] = useState('');

    const [tanggal, setTanggal] = useState('');
    const [jenis, setJenis] = useState('all');
    const [kelompok, setKelompok] = useState('all');
    const [halaman, setHalaman] = useState(1);

    const BULAN = useMemo(getBulanIni, []);

    const hariBulan = new Date(
        BULAN.tahun,
        BULAN.bulan,
        0
    ).getDate();

    const hariBerjalan = new Date().getDate();

    const targetSampaiHariIni =
        (TARGET * hariBerjalan) / hariBulan;

    const muatData = async () => {
        setLoading(true);
        setErrorApi('');

        try {
            const token = localStorage.getItem('token');

            if (!token) {
                throw new Error('Token login tidak ditemukan. Silakan login kembali.');
            }

            const response = await fetch(`${API_URL}/api/hafalan`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
            });

            const hasil = await response.json();

            if (!response.ok) {
                throw new Error(
                    hasil.message || 'Gagal mengambil data hafalan.'
                );
            }

            setSetoran(Array.isArray(hasil.data) ? hasil.data : []);
            setDaftarKelompok(
                Array.isArray(hasil.kelompok) ? hasil.kelompok : []
            );
        } catch (error) {
            console.error('Gagal memuat data hafalan:', error);
            setErrorApi(error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        muatData();
    }, []);

    // Menghitung progres hafalan bulan berjalan per ID santri
    const progresSantri = useMemo(() => {
        const hasil = {};

        setoran.forEach((s) => {
            const bulanSetoran = s.tanggal?.slice(0, 7);
            const bulanSekarang =
                `${BULAN.tahun}-${String(BULAN.bulan).padStart(2, '0')}`;

            if (
                s.jenis === 'Hafalan' &&
                bulanSetoran === bulanSekarang
            ) {
                hasil[s.id_santri] =
                    (hasil[s.id_santri] ?? 0) + Number(s.halaman || 0);
            }
        });

        return hasil;
    }, [setoran, BULAN]);

    const terfilter = useMemo(
        () =>
            setoran
                .filter(
                    (s) =>
                        (!tanggal || s.tanggal === tanggal) &&
                        (jenis === 'all' || s.jenis === jenis) &&
                        (kelompok === 'all' || s.kelompok === kelompok)
                )
                .sort(
                    (a, b) =>
                        b.tanggal.localeCompare(a.tanggal) ||
                        b.id - a.id
                ),
        [setoran, tanggal, jenis, kelompok]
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

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>
            <Typography color="text.secondary" sx={{ mt: -1 }}>
                Riwayat setoran, capaian target {TARGET} halaman/bulan,
                dan status beasiswa {BULAN.nama}
            </Typography>

            {errorApi && (
                <Alert
                    severity="error"
                    action={
                        <Button
                            color="inherit"
                            size="small"
                            onClick={muatData}
                        >
                            Coba Lagi
                        </Button>
                    }
                >
                    {errorApi}
                </Alert>
            )}

            {/* Filter */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                <TextField
                    type="date"
                    size="small"
                    value={tanggal}
                    onChange={ubahFilter(setTanggal)}
                    sx={{ minWidth: 170, bgcolor: '#fff' }}
                    slotProps={{
                        htmlInput: { 'aria-label': 'Filter tanggal' },
                    }}
                />

                <TextField
                    select
                    size="small"
                    value={jenis}
                    onChange={ubahFilter(setJenis)}
                    sx={{ minWidth: 170, bgcolor: '#fff' }}
                    slotProps={{
                        htmlInput: { 'aria-label': 'Filter jenis setoran' },
                    }}
                >
                    <MenuItem value="all">Semua jenis</MenuItem>
                    {JENIS.map((j) => (
                        <MenuItem key={j} value={j}>
                            {j}
                        </MenuItem>
                    ))}
                </TextField>

                <TextField
                    select
                    size="small"
                    value={kelompok}
                    onChange={ubahFilter(setKelompok)}
                    sx={{ minWidth: 190, bgcolor: '#fff' }}
                    slotProps={{
                        htmlInput: { 'aria-label': 'Filter kelompok' },
                    }}
                >
                    <MenuItem value="all">Semua Kelompok</MenuItem>
                    {daftarKelompok.map((k) => (
                        <MenuItem
                            key={k.id_kelompok}
                            value={k.nama_kelompok}
                        >
                            {k.nama_kelompok}
                        </MenuItem>
                    ))}
                </TextField>
            </Box>

            {/* Keterangan target */}
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 2,
                    borderRadius: 3,
                    bgcolor: palette.honeydew,
                    border: `1px solid ${palette.aquamarine}`,
                }}
            >
                <Timer sx={{ color: palette.turfGreen, fontSize: 32 }} />

                <Box>
                    <Typography sx={{ fontWeight: 600 }}>
                        Target: {TARGET} halaman (1 juz)/bulan.
                        Tercapai = beasiswa otomatis, bebas SPP bulan ini.
                    </Typography>

                    <Typography variant="body2" color="text.secondary">
                        Yang dihitung hanya setoran hafalan baru.
                        Muraja'ah tidak masuk target.
                    </Typography>
                </Box>
            </Box>

            {/* Tabel */}
            <Card sx={{ borderRadius: 3, overflow: 'hidden' }}>
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Tanggal</TableCell>
                                <TableCell>Santri</TableCell>
                                <TableCell>Jenis</TableCell>
                                <TableCell>Surat/ayat</TableCell>
                                <TableCell sx={{ minWidth: 190 }}>
                                    Progres bulan ini
                                </TableCell>
                                <TableCell align="center">
                                    Beasiswa
                                </TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {!loading && tampil.map((s) => {
                                const progres =
                                    progresSantri[s.id_santri] ?? 0;

                                const status = statusBeasiswa(
                                    progres,
                                    targetSampaiHariIni
                                );

                                return (
                                    <TableRow key={s.id} hover>
                                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                            {formatTanggal(s.tanggal)}
                                        </TableCell>

                                        <TableCell>
                                            <Typography sx={{ fontWeight: 600 }}>
                                                {s.santri}
                                            </Typography>

                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                            >
                                                {s.kelompok}
                                            </Typography>
                                        </TableCell>

                                        <TableCell>
                                            <Chip
                                                label={s.jenis}
                                                size="small"
                                                sx={{
                                                    bgcolor: WARNA_JENIS[s.jenis]?.bg || '#eee',
                                                    color: WARNA_JENIS[s.jenis]?.text || '#333',
                                                    fontWeight: 600,
                                                }}
                                            />
                                        </TableCell>

                                        <TableCell>{s.surat}</TableCell>

                                        <TableCell>
                                            <LinearProgress
                                                variant="determinate"
                                                value={Math.min(
                                                    100,
                                                    (progres / TARGET) * 100
                                                )}
                                                color={
                                                    status === 'Tertinggal'
                                                        ? 'error'
                                                        : 'primary'
                                                }
                                                sx={{
                                                    height: 8,
                                                    borderRadius: 4,
                                                    bgcolor: palette.frostedMint,
                                                }}
                                                aria-label={`Progres ${s.santri}`}
                                            />

                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                            >
                                                {progres}/{TARGET} halaman
                                            </Typography>
                                        </TableCell>

                                        <TableCell align="center">
                                            <Chip
                                                label={status}
                                                size="small"
                                                color={WARNA_STATUS[status]}
                                                sx={{
                                                    fontWeight: 600,
                                                    minWidth: 110,
                                                }}
                                            />
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>

                {loading && (
                    <Box
                        sx={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            gap: 2,
                            p: 4,
                        }}
                    >
                        <CircularProgress size={24} />
                        <Typography color="text.secondary">
                            Memuat data hafalan...
                        </Typography>
                    </Box>
                )}

                {!loading && !errorApi && terfilter.length === 0 && (
                    <Typography
                        color="text.secondary"
                        sx={{ p: 4, textAlign: 'center' }}
                    >
                        Belum ada setoran yang cocok. Ubah filter atau
                        periksa data setoran.
                    </Typography>
                )}
            </Card>

            {/* Keterangan & halaman */}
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
                        ? 'Menampilkan 0 setoran'
                        : `Menampilkan ${mulai + 1}-${mulai + tampil.length} dari ${terfilter.length} setoran`}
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
        </Box>
    );
}
