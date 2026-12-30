
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    Alert, Avatar, Box, Button, Card, Chip, CircularProgress,
    Dialog, DialogActions, DialogContent, DialogTitle, MenuItem,
    Pagination, Snackbar, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import { palette } from '../../theme/theme';

const API_URL = 'http://localhost:5000/api/spp';

const PER_PAGE = 5;

const NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const STATUS_TAB = ['Menunggu', 'Disetujui', 'Ditolak'];

const labelBulan = (ym = '') => {
    if (!ym || !ym.includes('-')) return '-';

    const [y, m] = ym.split('-').map(Number);
    return `${NAMA_BULAN[m - 1] || ''} ${y}`;
};

const dateOnly = (value) => {
    if (!value) return '';
    return String(value).slice(0, 10);
};

const formatTanggal = (value) => {
    const tanggal = dateOnly(value);

    if (!tanggal) return '-';

    const date = new Date(`${tanggal}T00:00:00`);

    if (Number.isNaN(date.getTime())) return '-';

    return date.toLocaleDateString('id-ID', {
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

const inisial = (nama = '') =>
    nama
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();

const terlambat = (b) => {
    const unggah = dateOnly(b.tanggalUnggah);
    const tempo = dateOnly(b.jatuhTempo);

    return Boolean(unggah && tempo && unggah > tempo);
};

const cocok = (b, id) =>
    id != null &&
    (String(b.id) === String(id) ||
        String(b.tagihanId) === String(id));

const ambilToken = () => localStorage.getItem('token');

async function bacaRespons(response) {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.message ||
            `Terjadi kesalahan pada server (${response.status}).`
        );
    }

    return data;
}

function ChipStatus({ b }) {
    if (b.status === 'Disetujui') {
        return (
            <Chip
                label="Disetujui"
                size="small"
                color="success"
                sx={{ fontWeight: 600, minWidth: 96 }}
            />
        );
    }

    if (b.status === 'Ditolak') {
        return (
            <Chip
                label="Ditolak"
                size="small"
                color="error"
                variant="outlined"
                sx={{ fontWeight: 600, minWidth: 96 }}
            />
        );
    }

    return terlambat(b) ? (
        <Chip
            label="Terlambat"
            size="small"
            color="error"
            sx={{ fontWeight: 600, minWidth: 96 }}
        />
    ) : (
        <Chip
            label="Menunggu"
            size="small"
            color="warning"
            sx={{ fontWeight: 600, minWidth: 96 }}
        />
    );
}

export default function Verifikasi() {
    const [searchParams] = useSearchParams();

    const [bukti, setBukti] = useState([]);
    const [loading, setLoading] = useState(true);
    const [memproses, setMemproses] = useState(false);

    const [idBuka, setIdBuka] = useState(
        () => searchParams.get('id')
    );

    const [tab, setTab] = useState('Menunggu');
    const [filterBulan, setFilterBulan] = useState('all');
    const [halaman, setHalaman] = useState(1);

    const [tolak, setTolak] = useState(false);
    const [alasan, setAlasan] = useState('');
    const [errorAlasan, setErrorAlasan] = useState('');

    const [notif, setNotif] = useState({
        text: '',
        severity: 'success',
    });

    const detail = bukti.find((b) => cocok(b, idBuka)) ?? null;

    // Mengambil daftar pembayaran dari backend.
    const muatData = async (tampilkanLoading = true) => {
        if (tampilkanLoading) setLoading(true);

        try {
            const token = ambilToken();

            if (!token) {
                throw new Error(
                    'Sesi login tidak ditemukan. Silakan login kembali.'
                );
            }

            const response = await fetch(`${API_URL}/verifikasi`, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const hasil = await bacaRespons(response);

            setBukti(Array.isArray(hasil.data) ? hasil.data : []);
        } catch (error) {
            setNotif({
                text: error.message,
                severity: 'error',
            });
        } finally {
            if (tampilkanLoading) setLoading(false);
        }
    };

    useEffect(() => {
        muatData();
    }, []);

    // Jika halaman dibuka melalui tautan ?id=..., pilih tab
    // sesuai status pembayaran yang ditemukan.
    useEffect(() => {
        if (!idBuka || !bukti.length) return;

        const item = bukti.find((b) => cocok(b, idBuka));

        if (item) {
            setTab(item.status);
        }
    }, [bukti, idBuka]);

    const menunggu = bukti.filter(
        (b) => b.status === 'Menunggu'
    ).length;

    const opsiBulan = useMemo(
        () =>
            [...new Set(bukti.map((b) => b.bulan))]
                .filter(Boolean)
                .sort()
                .reverse(),
        [bukti]
    );

    const dalamBulan = useMemo(
        () =>
            bukti.filter(
                (b) =>
                    filterBulan === 'all' ||
                    b.bulan === filterBulan
            ),
        [bukti, filterBulan]
    );

    const hitung = useMemo(
        () =>
            STATUS_TAB.reduce(
                (acc, status) => ({
                    ...acc,
                    [status]: dalamBulan.filter(
                        (b) => b.status === status
                    ).length,
                }),
                {}
            ),
        [dalamBulan]
    );

    const daftar = useMemo(
        () =>
            dalamBulan
                .filter((b) => b.status === tab)
                .sort((a, b) => {
                    const tanggalA = dateOnly(a.tanggalUnggah);
                    const tanggalB = dateOnly(b.tanggalUnggah);

                    return tab === 'Menunggu'
                        ? tanggalA.localeCompare(tanggalB)
                        : tanggalB.localeCompare(tanggalA);
                }),
        [dalamBulan, tab]
    );

    const totalHalaman = Math.max(
        1,
        Math.ceil(daftar.length / PER_PAGE)
    );

    const halamanAman = Math.min(halaman, totalHalaman);

    const tampil = daftar.slice(
        (halamanAman - 1) * PER_PAGE,
        halamanAman * PER_PAGE
    );

    const bukaDetail = (b) => {
        setTolak(false);
        setAlasan('');
        setErrorAlasan('');
        setIdBuka(String(b.id));
    };

    const tutupDetail = () => {
        if (memproses) return;

        setIdBuka(null);
        setTolak(false);
        setAlasan('');
        setErrorAlasan('');
    };

    // Memproses persetujuan atau penolakan melalui backend.
    const prosesPembayaran = async (status) => {
        if (!detail) return;

        const teksAlasan = alasan.trim();

        if (status === 'Ditolak' && teksAlasan.length < 5) {
            setErrorAlasan(
                'Tuliskan alasan penolakan minimal 5 karakter.'
            );
            return;
        }

        try {
            setMemproses(true);

            const token = ambilToken();

            if (!token) {
                throw new Error(
                    'Sesi login tidak ditemukan. Silakan login kembali.'
                );
            }

            const response = await fetch(
                `${API_URL}/pembayaran/${detail.id}/verifikasi`,
                {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        status,
                        alasan: status === 'Ditolak'
                            ? teksAlasan
                            : '',
                    }),
                }
            );

            const hasil = await bacaRespons(response);

            setIdBuka(null);
            setTolak(false);
            setAlasan('');
            setErrorAlasan('');

            setNotif({
                text: hasil.message ||
                    'Status pembayaran berhasil diperbarui.',
                severity: 'success',
            });

            await muatData(false);
        } catch (error) {
            setNotif({
                text: error.message,
                severity: 'error',
            });
        } finally {
            setMemproses(false);
        }
    };

    const kosong = {
        Menunggu:
            'Tidak ada bukti transfer yang menunggu verifikasi.',
        Disetujui:
            'Belum ada pembayaran yang disetujui.',
        Ditolak:
            'Belum ada bukti transfer yang ditolak.',
    };

    const fileGambar = /\.(jpg|jpeg|png|webp)$/i.test(
        detail?.namaFile || ''
    );

    const filePdf = /\.pdf$/i.test(detail?.namaFile || '');

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>
            {/* Ringkasan dan filter bulan */}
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
                    {menunggu} bukti transfer menunggu
                </Typography>

                <TextField
                    select
                    size="small"
                    value={filterBulan}
                    onChange={(e) => {
                        setFilterBulan(e.target.value);
                        setHalaman(1);
                    }}
                    sx={{ minWidth: 200, bgcolor: '#fff' }}
                    slotProps={{
                        htmlInput: {
                            'aria-label': 'Filter bulan tagihan',
                        },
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

            {/* Tab status */}
            <Tabs
                value={tab}
                onChange={(_, nilai) => {
                    setTab(nilai);
                    setHalaman(1);
                }}
                sx={{
                    borderBottom: 1,
                    borderColor: 'divider',
                }}
            >
                {STATUS_TAB.map((status) => (
                    <Tab
                        key={status}
                        value={status}
                        label={`${status} (${hitung[status]})`}
                        sx={{ fontWeight: 700 }}
                    />
                ))}
            </Tabs>

            {/* Daftar pembayaran */}
            <Box sx={{ display: 'grid', gap: 2 }}>
                {loading ? (
                    <Box
                        sx={{
                            display: 'grid',
                            placeItems: 'center',
                            py: 6,
                        }}
                    >
                        <CircularProgress
                            sx={{ color: palette.pineTeal }}
                        />
                        <Typography
                            color="text.secondary"
                            sx={{ mt: 2 }}
                        >
                            Memuat data pembayaran...
                        </Typography>
                    </Box>
                ) : (
                    <>
                        {tampil.map((b) => (
                            <Card
                                key={b.id}
                                sx={{
                                    p: 2.5,
                                    borderRadius: 3,
                                    borderColor: palette.aquamarine,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 2.5,
                                    flexWrap: 'wrap',
                                }}
                            >
                                <Avatar
                                    sx={{
                                        width: 56,
                                        height: 56,
                                        fontWeight: 700,
                                        bgcolor: palette.frostedMint,
                                        color: palette.pineTeal,
                                        border: `1px solid ${palette.aquamarine}`,
                                    }}
                                >
                                    {inisial(b.nama)}
                                </Avatar>

                                <Box
                                    sx={{
                                        flex: '1 1 200px',
                                        minWidth: 0,
                                    }}
                                >
                                    <Typography
                                        sx={{
                                            fontWeight: 700,
                                            fontSize: 18,
                                        }}
                                    >
                                        {b.nama}
                                    </Typography>

                                    <Typography
                                        variant="body2"
                                        color="text.secondary"
                                    >
                                        Uang Fasilitas Asrama {labelBulan(b.bulan)} ·{' '}
                                        {rupiah(b.jumlah)}
                                    </Typography>

                                    <Typography
                                        variant="caption"
                                        color="text.secondary"
                                    >
                                        Diunggah{' '}
                                        {formatTanggal(b.tanggalUnggah)}
                                    </Typography>
                                </Box>

                                <Box
                                    sx={{
                                        flex: '1 1 160px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1,
                                        color: 'text.secondary',
                                        minWidth: 0,
                                    }}
                                >
                                    <InsertDriveFileOutlined />
                                    <Typography
                                        variant="body2"
                                        noWrap
                                    >
                                        {b.namaFile}
                                    </Typography>
                                </Box>

                                <ChipStatus b={b} />

                                <Button
                                    variant="outlined"
                                    startIcon={<Visibility />}
                                    onClick={() => bukaDetail(b)}
                                    sx={{
                                        borderColor: palette.pineTeal,
                                        color: palette.pineTeal,
                                    }}
                                >
                                    Lihat bukti
                                </Button>
                            </Card>
                        ))}

                        {daftar.length === 0 && (
                            <Typography
                                color="text.secondary"
                                sx={{
                                    p: 4,
                                    textAlign: 'center',
                                }}
                            >
                                {filterBulan === 'all'
                                    ? kosong[tab]
                                    : `Tidak ada data ${tab.toLowerCase()} untuk ${labelBulan(filterBulan)}.`}
                            </Typography>
                        )}
                    </>
                )}
            </Box>

            {/* Pagination */}
            {!loading && daftar.length > 0 && (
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
                        Menampilkan{' '}
                        {(halamanAman - 1) * PER_PAGE + 1}-
                        {(halamanAman - 1) * PER_PAGE + tampil.length}{' '}
                        dari {daftar.length} bukti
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
            )}

            {/* Dialog detail bukti */}
            <Dialog
                open={Boolean(detail)}
                onClose={tutupDetail}
                fullWidth
                maxWidth="sm"
            >
                {detail && (
                    <>
                        <DialogTitle sx={{ fontWeight: 700 }}>
                            Bukti transfer {detail.nama}
                        </DialogTitle>

                        <DialogContent
                            dividers
                            sx={{ display: 'grid', gap: 2 }}
                        >
                            {/* Pratinjau berkas */}
                            <Box
                                sx={{
                                    minHeight: 200,
                                    borderRadius: 2,
                                    bgcolor: palette.honeydew,
                                    border: `1px dashed ${palette.aquamarine}`,
                                    display: 'grid',
                                    placeItems: 'center',
                                    p: 2,
                                    textAlign: 'center',
                                }}
                            >
                                {detail.urlBukti && fileGambar ? (
                                    <Box
                                        component="img"
                                        src={detail.urlBukti}
                                        alt={`Bukti transfer ${detail.nama}`}
                                        sx={{
                                            maxWidth: '100%',
                                            maxHeight: 360,
                                            display: 'block',
                                            borderRadius: 1,
                                        }}
                                    />
                                ) : detail.urlBukti && filePdf ? (
                                    <Box>
                                        <InsertDriveFileOutlined
                                            sx={{
                                                fontSize: 48,
                                                color: palette.turfGreen,
                                            }}
                                        />

                                        <Typography
                                            sx={{ fontWeight: 600 }}
                                        >
                                            {detail.namaFile}
                                        </Typography>

                                        <Button
                                            component="a"
                                            href={detail.urlBukti}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            sx={{
                                                mt: 1,
                                                color: palette.pineTeal,
                                            }}
                                        >
                                            Buka bukti PDF
                                        </Button>
                                    </Box>
                                ) : (
                                    <Box>
                                        <InsertDriveFileOutlined
                                            sx={{
                                                fontSize: 48,
                                                color: palette.turfGreen,
                                            }}
                                        />

                                        <Typography
                                            sx={{ fontWeight: 600 }}
                                        >
                                            {detail.namaFile}
                                        </Typography>

                                        <Typography
                                            variant="body2"
                                            color="text.secondary"
                                        >
                                            Berkas bukti pembayaran belum tersedia.
                                        </Typography>
                                    </Box>
                                )}
                            </Box>

                            {/* Rincian pembayaran */}
                            <Box
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: {
                                        xs: '110px 1fr',
                                        sm: '140px 1fr',
                                    },
                                    gap: 0.75,
                                    rowGap: 1,
                                }}
                            >
                                {[
                                    ['Santri', detail.nama],
                                    ['NIS', detail.nis || '-'],
                                    [
                                        'Tagihan',
                                        `Uang Fasilitas Asrama ${labelBulan(detail.bulan)}`,
                                    ],
                                    ['Jumlah', rupiah(detail.jumlah)],
                                    [
                                        'Jatuh tempo',
                                        formatTanggal(detail.jatuhTempo),
                                    ],
                                    [
                                        'Diunggah',
                                        `${formatTanggal(detail.tanggalUnggah)}${terlambat(detail) ? ' (melewati jatuh tempo)' : ''}`,
                                    ],
                                ].map(([label, nilai]) => (
                                    <Box
                                        key={label}
                                        sx={{ display: 'contents' }}
                                    >
                                        <Typography
                                            variant="body2"
                                            color="text.secondary"
                                        >
                                            {label}
                                        </Typography>

                                        <Typography
                                            variant="body2"
                                            sx={{ fontWeight: 600 }}
                                        >
                                            {nilai}
                                        </Typography>
                                    </Box>
                                ))}
                            </Box>

                            {/* Hasil verifikasi */}
                            {detail.status === 'Disetujui' && (
                                <Alert severity="success">
                                    Pembayaran telah disetujui dan tagihan
                                    sudah berstatus Lunas.
                                </Alert>
                            )}

                            {detail.status === 'Ditolak' && (
                                <Alert severity="error">
                                    Bukti pembayaran ditolak.
                                    <br />
                                    Alasan: {detail.alasanTolak || '-'}
                                </Alert>
                            )}

                            {/* Alasan penolakan */}
                            {tolak && (
                                <TextField
                                    label="Alasan penolakan"
                                    value={alasan}
                                    onChange={(e) => {
                                        setAlasan(e.target.value);
                                        setErrorAlasan('');
                                    }}
                                    error={Boolean(errorAlasan)}
                                    helperText={
                                        errorAlasan ||
                                        'Alasan ini akan dilihat santri. Contoh: nominal tidak sesuai atau foto buram.'
                                    }
                                    multiline
                                    minRows={2}
                                    autoFocus
                                    fullWidth
                                />
                            )}
                        </DialogContent>

                        <DialogActions
                            sx={{ px: 3, py: 2 }}
                        >
                            {detail.status !== 'Menunggu' && (
                                <Button onClick={tutupDetail}>
                                    Tutup
                                </Button>
                            )}

                            {detail.status === 'Menunggu' && !tolak && (
                                <>
                                    <Button
                                        onClick={tutupDetail}
                                        disabled={memproses}
                                    >
                                        Tutup
                                    </Button>

                                    <Button
                                        color="error"
                                        variant="outlined"
                                        onClick={() => setTolak(true)}
                                        disabled={memproses}
                                    >
                                        Tolak
                                    </Button>

                                    <Button
                                        variant="contained"
                                        onClick={() =>
                                            prosesPembayaran('Disetujui')
                                        }
                                        disabled={memproses}
                                    >
                                        {memproses
                                            ? 'Memproses...'
                                            : 'Setujui pembayaran'}
                                    </Button>
                                </>
                            )}

                            {detail.status === 'Menunggu' && tolak && (
                                <>
                                    <Button
                                        onClick={() => {
                                            setTolak(false);
                                            setErrorAlasan('');
                                        }}
                                        disabled={memproses}
                                    >
                                        Kembali
                                    </Button>

                                    <Button
                                        color="error"
                                        variant="contained"
                                        onClick={() =>
                                            prosesPembayaran('Ditolak')
                                        }
                                        disabled={memproses}
                                    >
                                        {memproses
                                            ? 'Memproses...'
                                            : 'Tolak bukti transfer'}
                                    </Button>
                                </>
                            )}
                        </DialogActions>
                    </>
                )}
            </Dialog>

            {/* Notifikasi */}
            <Snackbar
                open={Boolean(notif.text)}
                autoHideDuration={4000}
                onClose={() =>
                    setNotif({ text: '', severity: 'success' })
                }
                anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'center',
                }}
            >
                <Alert
                    severity={notif.severity}
                    onClose={() =>
                        setNotif({ text: '', severity: 'success' })
                    }
                    variant="filled"
                >
                    {notif.text}
                </Alert>
            </Snackbar>
        </Box>
    );
}
