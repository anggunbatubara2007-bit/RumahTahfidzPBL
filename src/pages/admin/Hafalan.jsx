
import { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Card,
    Chip,
    CircularProgress,
    LinearProgress,
    Pagination,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';

import Timer from '@mui/icons-material/Timer';
import { palette } from '../../theme/theme';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const TARGET = 20;
const PER_PAGE = 10;

const WARNA_STATUS = {
    Tercapai: 'success',
    'Belum tercapai': 'warning',
    Tertinggal: 'error',
};

const getBulanIni = () => {
    const sekarang = new Date();

    return `${sekarang.getFullYear()}-${String(
        sekarang.getMonth() + 1
    ).padStart(2, '0')}`;
};

const formatBulan = (bulan) => {
    if (!bulan) return '-';

    const [tahun, nomorBulan] = bulan.split('-').map(Number);

    return new Date(tahun, nomorBulan - 1, 1).toLocaleDateString(
        'id-ID',
        {
            month: 'long',
            year: 'numeric',
        }
    );
};

const statusBeasiswa = (progres, targetSampaiHariIni) => {
    if (progres >= TARGET) return 'Tercapai';

    return progres < targetSampaiHariIni
        ? 'Tertinggal'
        : 'Belum tercapai';
};

export default function Hafalan() {
    const [setoran, setSetoran] = useState([]);
    const [loading, setLoading] = useState(true);
    const [errorApi, setErrorApi] = useState('');

    const [bulan, setBulan] = useState(getBulanIni());
    const [halaman, setHalaman] = useState(1);

    // =====================================
    // INFORMASI BULAN YANG DIPILIH
    // =====================================
    const informasiBulan = useMemo(() => {
        if (!bulan) return null;

        const [tahun, nomorBulan] = bulan.split('-').map(Number);

        const sekarang = new Date();
        const tahunSekarang = sekarang.getFullYear();
        const bulanSekarang = sekarang.getMonth() + 1;

        const bulanIni =
            tahun === tahunSekarang &&
            nomorBulan === bulanSekarang;

        const bulanMendatang =
            tahun > tahunSekarang ||
            (tahun === tahunSekarang && nomorBulan > bulanSekarang);

        const jumlahHari = new Date(
            tahun,
            nomorBulan,
            0
        ).getDate();

        const hariBerjalan = bulanIni
            ? sekarang.getDate()
            : bulanMendatang
                ? 0
                : jumlahHari;

        const targetSampaiHariIni =
            (TARGET * hariBerjalan) / jumlahHari;

        return {
            nama: formatBulan(bulan),
            targetSampaiHariIni,
        };
    }, [bulan]);

    // =====================================
    // MEMUAT DATA HAFALAN
    // =====================================
    const muatData = async () => {
        setLoading(true);
        setErrorApi('');

        try {
            const token = localStorage.getItem('token');

            if (!token) {
                throw new Error(
                    'Token login tidak ditemukan. Silakan login kembali.'
                );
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

            setSetoran(
                Array.isArray(hasil.data) ? hasil.data : []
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

    // =====================================
    // KELOMPOKKAN DATA BERDASARKAN SANTRI
    // DAN BULAN YANG DIPILIH
    // =====================================
    const dataBulanan = useMemo(() => {
        const kelompokSantri = {};

        setoran.forEach((s) => {
            const bulanSetoran = s.tanggal?.slice(0, 7);

            if (bulanSetoran !== bulan) return;

            const idSantri = s.id_santri;

            if (idSantri === null || idSantri === undefined) return;

            if (!kelompokSantri[idSantri]) {
                kelompokSantri[idSantri] = {
                    id_santri: idSantri,
                    santri: s.santri || '-',
                    kelompok: s.kelompok || '-',
                    bulan: bulanSetoran,
                    jenisSetoran: [],
                    totalHalaman: 0,
                    jumlahSetoran: 0,
                };
            }

            const data = kelompokSantri[idSantri];

            if (s.jenis && !data.jenisSetoran.includes(s.jenis)) {
                data.jenisSetoran.push(s.jenis);
            }

            // Hanya Hafalan yang dihitung untuk target beasiswa.
            if (s.jenis === 'Hafalan') {
                data.totalHalaman += Number(s.halaman || 0);
            }

            data.jumlahSetoran += 1;
        });

        return Object.values(kelompokSantri).sort(
            (a, b) => a.santri.localeCompare(b.santri, 'id')
        );
    }, [setoran, bulan]);

    // =====================================
    // PAGINATION
    // =====================================
    const totalHalaman = Math.max(
        1,
        Math.ceil(dataBulanan.length / PER_PAGE)
    );

    const halamanAman = Math.min(halaman, totalHalaman);
    const mulai = (halamanAman - 1) * PER_PAGE;

    const tampil = dataBulanan.slice(
        mulai,
        mulai + PER_PAGE
    );

    // =====================================
    // GANTI FILTER BULAN
    // =====================================
    const ubahBulan = (e) => {
        setBulan(e.target.value);
        setHalaman(1);
    };

    // =====================================
    // TAMPILAN
    // =====================================
    return (
        <Box sx={{ display: 'grid', gap: 3 }}>
            <Typography color="text.secondary" sx={{ mt: -1 }}>
                Rekap setoran hafalan, capaian target {TARGET} halaman/bulan,
                dan status beasiswa berdasarkan bulan yang dipilih.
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

            {/* FILTER BULAN */}
            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 2,
                    alignItems: 'center',
                }}
            >
                <TextField
                    type="month"
                    label="Pilih Bulan"
                    size="small"
                    value={bulan}
                    onChange={ubahBulan}
                    sx={{
                        minWidth: 220,
                        bgcolor: '#fff',
                    }}
                    slotProps={{
                        inputLabel: {
                            shrink: true,
                        },
                        htmlInput: {
                            'aria-label': 'Filter bulan',
                        },
                    }}
                />

                <Typography
                    variant="body2"
                    color="text.secondary"
                >
                    Menampilkan rekap {formatBulan(bulan)}
                </Typography>
            </Box>

            {/* KETERANGAN TARGET */}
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
                <Timer
                    sx={{
                        color: palette.turfGreen,
                        fontSize: 32,
                    }}
                />

                <Box>
                    <Typography sx={{ fontWeight: 600 }}>
                        Target: {TARGET} halaman (1 juz)/bulan.
                        Tercapai = beasiswa otomatis, bebas Uang Fasilitas Asrama bulan ini.
                    </Typography>

                    <Typography
                        variant="body2"
                        color="text.secondary"
                    >
                        Rekap menampilkan satu baris untuk setiap santri
                        dalam satu bulan. Yang dihitung hanya setoran
                        hafalan baru. Muraja'ah tidak masuk target.
                    </Typography>
                </Box>
            </Box>

            {/* TABEL REKAP BULANAN */}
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
                                <TableCell>Bulan</TableCell>
                                <TableCell>Santri</TableCell>
                                <TableCell>Jenis Setoran</TableCell>
                                <TableCell sx={{ minWidth: 190 }}>
                                    Progres Hafalan
                                </TableCell>
                                <TableCell align="center">
                                    Beasiswa
                                </TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {!loading && tampil.map((s) => {
                                const progres = s.totalHalaman;

                                const status = statusBeasiswa(
                                    progres,
                                    informasiBulan?.targetSampaiHariIni ?? 0
                                );

                                return (
                                    <TableRow
                                        key={`${s.id_santri}-${s.bulan}`}
                                        hover
                                    >
                                        <TableCell
                                            sx={{
                                                whiteSpace: 'nowrap',
                                                textTransform: 'capitalize',
                                            }}
                                        >
                                            {formatBulan(s.bulan)}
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
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    flexWrap: 'wrap',
                                                    gap: 0.5,
                                                }}
                                            >
                                                {s.jenisSetoran.map((jenis) => (
                                                    <Chip
                                                        key={jenis}
                                                        label={jenis}
                                                        size="small"
                                                        color={
                                                            jenis === 'Hafalan'
                                                                ? 'success'
                                                                : 'info'
                                                        }
                                                        variant="outlined"
                                                    />
                                                ))}
                                            </Box>
                                        </TableCell>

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

                {!loading && !errorApi && dataBulanan.length === 0 && (
                    <Typography
                        color="text.secondary"
                        sx={{
                            p: 4,
                            textAlign: 'center',
                        }}
                    >
                        Belum ada data setoran pada bulan{' '}
                        {formatBulan(bulan)}.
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
                    {dataBulanan.length === 0
                        ? 'Menampilkan 0 santri'
                        : `Menampilkan ${mulai + 1}-${mulai + tampil.length} dari ${dataBulanan.length} santri`}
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
