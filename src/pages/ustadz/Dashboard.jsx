
import { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Box,
    Card,
    Chip,
    InputAdornment,
    MenuItem,
    Pagination,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
    CircularProgress,
} from '@mui/material';

import Search from '@mui/icons-material/Search';
import MenuBook from '@mui/icons-material/MenuBook';
import Groups from '@mui/icons-material/Groups';
import TrendingUp from '@mui/icons-material/TrendingUp';
import WarningAmber from '@mui/icons-material/WarningAmber';
import CalendarMonth from '@mui/icons-material/CalendarMonth';

import { palette } from '../../theme/theme';

const API_URL = 'http://localhost:5000/api/hafalan/dashboard';

const PER_PAGE = 10;

const JENIS = ['Hafalan', "Muraja'ah"];

const DAFTAR_NILAI = ['A', 'B+', 'B', 'C+', 'C', 'D'];

const NILAI_HURUF = {
    '4.00': 'A',
    '3.50': 'B+',
    '3.00': 'B',
    '2.50': 'C+',
    '2.00': 'C',
    '1.00': 'D',
};

// Menerima nilai huruf maupun angka dari backend.
const formatNilai = (nilai) => {
    if (nilai === null || nilai === undefined || nilai === '') {
        return '-';
    }

    const teks = String(nilai).trim().toUpperCase();

    if (DAFTAR_NILAI.includes(teks)) {
        return teks;
    }

    const angka = Number(teks);

    if (Number.isNaN(angka)) {
        return '-';
    }

    return NILAI_HURUF[angka.toFixed(2)] || '-';
};

const WARNA_JENIS = {
    Hafalan: {
        bg: palette.frostedMint,
        text: palette.pineTeal,
    },
    "Muraja'ah": {
        bg: '#DBEAFE',
        text: '#1E40AF',
    },
};

const WARNA_NILAI = (nilai) => {
    const nilaiText = String(nilai || '').toUpperCase();

    if (nilaiText.startsWith('A')) return palette.turfGreen;
    if (nilaiText.startsWith('B')) return palette.shamrock;

    return '#B45309';
};

const pilSx = {
    bgcolor: '#fff',
    '& .MuiOutlinedInput-root': {
        borderRadius: 6,
        '& fieldset': {
            borderColor: palette.shamrock,
        },
        '&:hover fieldset': {
            borderColor: palette.turfGreen,
        },
    },
};

const formatTanggal = (iso) => {
    if (!iso) return '-';

    const date = new Date(`${iso}T00:00:00`);

    if (Number.isNaN(date.getTime())) return '-';

    return date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

const normalisasiJenis = (jenis) => {
    if (
        jenis === 'Murajaah' ||
        jenis === "Muraja'ah"
    ) {
        return "Muraja'ah";
    }

    return jenis || '-';
};

// Kartu statistik tetap menggunakan desain lama.
function KartuStatistik({
    title,
    value,
    satuan,
    icon: Icon,
    peringatan,
}) {
    return (
        <Card
            variant="outlined"
            sx={{
                p: 2,
                borderRadius: 3,
                borderColor: palette.aquamarine,
                height: '100%',
            }}
        >
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 1,
                }}
            >
                <Typography
                    variant="body2"
                    sx={{
                        fontWeight: 700,
                        color: palette.pineTeal,
                        lineHeight: 1.4,
                    }}
                >
                    {title}
                </Typography>

                <Icon
                    sx={{
                        color: peringatan
                            ? '#B45309'
                            : palette.shamrock,
                        flexShrink: 0,
                    }}
                />
            </Box>

            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 0.75,
                    mt: 1,
                }}
            >
                <Typography
                    sx={{
                        fontSize: 30,
                        fontWeight: 700,
                        lineHeight: 1.2,
                        color: peringatan
                            ? '#B45309'
                            : palette.pineTeal,
                    }}
                >
                    {value}
                </Typography>

                <Typography variant="body2" color="text.secondary">
                    {satuan}
                </Typography>
            </Box>
        </Card>
    );
}

export default function UstadzDashboard() {
    const [cari, setCari] = useState('');
    const [jenis, setJenis] = useState('all');
    const [tanggal, setTanggal] = useState('');
    const [halaman, setHalaman] = useState(1);

    // State untuk data backend.
    const [dataDashboard, setDataDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Mengambil data dashboard dari backend.
    useEffect(() => {
        const ambilDashboard = async () => {
            try {
                const token = localStorage.getItem('token');

                if (!token) {
                    throw new Error(
                        'Sesi login tidak ditemukan. Silakan login kembali.'
                    );
                }

                const response = await fetch(API_URL, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                });

                const hasil = await response.json();

                if (!response.ok) {
                    throw new Error(
                        hasil.message ||
                        'Gagal mengambil data Dashboard Ustadz.'
                    );
                }

                setDataDashboard(hasil);
                setError('');
            } catch (err) {
                console.error('Dashboard Ustadz:', err);
                setError(
                    err.message ||
                    'Tidak dapat terhubung ke server.'
                );
            } finally {
                setLoading(false);
            }
        };

        ambilDashboard();
    }, []);

    const statistik = dataDashboard?.statistik || {};
    const ustadz = dataDashboard?.ustadz || {};

    // Mengubah format data backend agar sesuai dengan tabel lama.
    const SETORAN = (dataDashboard?.setoranTerbaru || []).map((item) => ({
        id: item.id_setoran,
        tanggal: item.tanggal,
        santri: item.nama_santri,
        jenis: normalisasiJenis(item.jenis),
        surat: item.surat_ayat || '-',
        halaman: Number(item.jumlah_halaman || 0),
        nilai: formatNilai(item.nilai),
        catatan: item.catatan || '-',
    }));

    // Statistik dari database.
    const STATISTIK = [
        {
            title: 'Santri bimbingan',
            value: statistik.jumlah_santri ?? 0,
            satuan: 'santri',
            icon: Groups,
        },
        {
            title: 'Setoran hari ini',
            value: statistik.setoran_hari_ini ?? 0,
            satuan: 'setoran',
            icon: MenuBook,
        },
        {
            title: 'Capaian target bulan ini',
            value: `${statistik.persentase_capaian ?? 0}%`,
            satuan: 'dari target',
            icon: TrendingUp,
        },
        {
            title: 'Tertinggal',
            value: statistik.santri_tertinggal ?? 0,
            satuan: 'santri',
            icon: WarningAmber,
            peringatan: true,
        },
    ];

    // Pencarian dan filter tetap seperti desain lama.
    const terfilter = useMemo(() => {
        const q = cari.trim().toLowerCase();

        return SETORAN.filter(
            (s) =>
                (!q || s.santri.toLowerCase().includes(q)) &&
                (jenis === 'all' || s.jenis === jenis) &&
                (!tanggal || s.tanggal === tanggal)
        ).sort(
            (a, b) =>
                (b.tanggal || '').localeCompare(a.tanggal || '') ||
                b.id - a.id
        );
    }, [SETORAN, cari, jenis, tanggal]);

    const totalHalaman = Math.max(
        1,
        Math.ceil(terfilter.length / PER_PAGE)
    );

    const halamanAman = Math.min(halaman, totalHalaman);
    const mulai = (halamanAman - 1) * PER_PAGE;

    const tampil = terfilter.slice(
        mulai,
        mulai + PER_PAGE
    );

    const ubahFilter = (setter) => (e) => {
        setter(e.target.value);
        setHalaman(1);
    };

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>

            {/* Informasi akun Ustadz */}
            {error && (
                <Alert severity="error">
                    {error}
                </Alert>
            )}

            {ustadz.status === 'Cuti' && (
                <Alert severity="warning">
                    Akun Anda berstatus Cuti. Anda hanya dapat
                    melihat data dan riwayat.
                </Alert>
            )}

            {loading && (
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                    }}
                >
                    <CircularProgress
                        size={18}
                        sx={{ color: palette.shamrock }}
                    />
                    <Typography
                        variant="body2"
                        color="text.secondary"
                    >
                        Memuat data dashboard...
                    </Typography>
                </Box>
            )}

            {/* Ringkasan */}
            <Box
                sx={{
                    display: 'grid',
                    gap: 2,
                    gridTemplateColumns: {
                        xs: 'repeat(2, 1fr)',
                        md: 'repeat(4, 1fr)',
                    },
                }}
            >
                {STATISTIK.map((item) => (
                    <KartuStatistik
                        key={item.title}
                        {...item}
                    />
                ))}
            </Box>

            {/* Pencarian dan filter */}
            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 2,
                }}
            >
                <TextField
                    size="small"
                    placeholder="Cari nama santri ....."
                    value={cari}
                    onChange={ubahFilter(setCari)}
                    sx={{
                        ...pilSx,
                        flex: '1 1 240px',
                        maxWidth: 340,
                    }}
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <Search
                                        fontSize="small"
                                        sx={{
                                            color: palette.shamrock,
                                        }}
                                    />
                                </InputAdornment>
                            ),
                        },
                        htmlInput: {
                            'aria-label': 'Cari nama santri',
                        },
                    }}
                />

                <TextField
                    select
                    size="small"
                    value={jenis}
                    onChange={ubahFilter(setJenis)}
                    sx={{
                        ...pilSx,
                        minWidth: 170,
                    }}
                    slotProps={{
                        htmlInput: {
                            'aria-label': 'Filter jenis setoran',
                        },
                    }}
                >
                    <MenuItem value="all">
                        Semua jenis
                    </MenuItem>

                    {JENIS.map((j) => (
                        <MenuItem key={j} value={j}>
                            {j}
                        </MenuItem>
                    ))}
                </TextField>

                <TextField
                    type="date"
                    size="small"
                    value={tanggal}
                    onChange={ubahFilter(setTanggal)}
                    sx={{
                        ...pilSx,
                        minWidth: 190,
                    }}
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <CalendarMonth
                                        fontSize="small"
                                        sx={{
                                            color: palette.shamrock,
                                        }}
                                    />
                                </InputAdornment>
                            ),
                        },
                        htmlInput: {
                            'aria-label': 'Filter tanggal setoran',
                        },
                    }}
                />
            </Box>

            {/* Setoran terbaru */}
            <Box>
                <Typography
                    variant="h6"
                    sx={{
                        fontWeight: 700,
                        color: palette.pineTeal,
                    }}
                >
                    Setoran Terbaru
                </Typography>

                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 1.5 }}
                >
                    Riwayat setoran santri bimbingan
                    {ustadz.nama ? ` - ${ustadz.nama}` : ''}
                </Typography>

                <Card
                    variant="outlined"
                    sx={{
                        borderRadius: 3,
                        borderColor: palette.aquamarine,
                        overflow: 'hidden',
                    }}
                >
                    <TableContainer>
                        <Table
                            size="small"
                            sx={{ minWidth: 760 }}
                        >
                            <TableHead>
                                <TableRow>
                                    <TableCell>Tanggal</TableCell>
                                    <TableCell>Santri</TableCell>
                                    <TableCell>Jenis</TableCell>
                                    <TableCell>Surah/Ayat</TableCell>
                                    <TableCell align="center">
                                        Halaman
                                    </TableCell>
                                    <TableCell align="center">
                                        Nilai
                                    </TableCell>
                                    <TableCell>Catatan</TableCell>
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {tampil.map((s) => (
                                    <TableRow
                                        key={s.id}
                                        hover
                                    >
                                        <TableCell
                                            sx={{
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {formatTanggal(s.tanggal)}
                                        </TableCell>

                                        <TableCell
                                            sx={{
                                                fontWeight: 600,
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {s.santri}
                                        </TableCell>

                                        <TableCell>
                                            <Chip
                                                label={s.jenis}
                                                size="small"
                                                sx={{
                                                    fontWeight: 600,
                                                    color:
                                                        WARNA_JENIS[s.jenis]?.text ||
                                                        palette.pineTeal,
                                                    bgcolor:
                                                        WARNA_JENIS[s.jenis]?.bg ||
                                                        palette.frostedMint,
                                                }}
                                            />
                                        </TableCell>

                                        <TableCell>
                                            {s.surat}
                                        </TableCell>

                                        <TableCell align="center">
                                            {s.halaman}
                                        </TableCell>

                                        <TableCell
                                            align="center"
                                            sx={{
                                                fontWeight: 700,
                                                color:
                                                    s.nilai === '-'
                                                        ? 'text.secondary'
                                                        : WARNA_NILAI(s.nilai),
                                            }}
                                        >
                                            {s.nilai}
                                        </TableCell>

                                        <TableCell>
                                            {s.catatan}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    {!loading && terfilter.length === 0 && (
                        <Typography
                            color="text.secondary"
                            sx={{
                                p: 4,
                                textAlign: 'center',
                            }}
                        >
                            {error
                                ? 'Data belum dapat dimuat.'
                                : 'Tidak ada setoran yang cocok. Ubah kata kunci, jenis, atau tanggal.'}
                        </Typography>
                    )}
                </Card>
            </Box>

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
                <Typography
                    variant="body2"
                    color="text.secondary"
                >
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
