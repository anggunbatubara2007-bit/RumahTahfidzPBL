import { useEffect, useMemo, useState } from 'react';
import {
    Alert, Box, Button, Card, Checkbox, Chip, Dialog, DialogActions,
    DialogContent, DialogTitle, FormControlLabel, InputAdornment,
    LinearProgress, MenuItem, Pagination, Snackbar, Tab, Table, TableBody,
    TableCell, TableContainer, TableHead, TableRow, Tabs,
    TextField, Typography, CircularProgress,
} from '@mui/material';

import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { useAuth } from '../auth';
import { palette } from '../../theme/theme';

const API = 'http://localhost:5000/api/hafalan';
const TARGET = 20;
const PER_PAGE = 10;

const JENIS = ['Hafalan', "Muraja'ah"];
const NILAI = ['A', 'B+', 'B', 'C+', 'C', 'D'];

const DAFTAR_JUZ = Array.from({ length: 30 }, (_, i) => i + 1);

// Juz 1 = 21 halaman, juz 30 = 23 halaman, sisanya 20 halaman.
const halamanJuz = (juz) => {
    if (juz === 1) return 21;
    if (juz === 30) return 23;
    return 20;
};

// Contoh: [1, 2, 3, 5] menjadi "1-3, 5"
const ringkasHalaman = (daftar) => {
    const hasil = [];
    let awal = daftar[0];

    daftar.forEach((n, i) => {
        if (daftar[i + 1] !== n + 1) {
            hasil.push(awal === n ? `${n}` : `${awal}-${n}`);
            awal = daftar[i + 1];
        }
    });

    return hasil.join(', ');
};

// Kebalikan ringkasHalaman: "Juz 1, hal. 1-3, 5" menjadi juz 1, [1, 2, 3, 5]
const bacaSetoran = (surat = '') => {
    const cocok = /^Juz (\d+), hal\. ([\d\s,-]+)$/.exec(surat);

    if (!cocok) return null;

    const daftar = cocok[2].split(',').flatMap((bagian) => {
        const [awal, akhir = awal] = bagian.split('-').map(Number);
        return Array.from({ length: akhir - awal + 1 }, (_, i) => awal + i);
    });

    return { juz: Number(cocok[1]), daftar };
};

const NILAI_ANGKA = {
    A: 4,
    'B+': 3.5,
    B: 3,
    'C+': 2.5,
    C: 2,
    D: 1,
};

const angkaKeNilai = (nilai) => {
    if (nilai === null || nilai === undefined || nilai === '') return '-';

    const teks = String(nilai).trim().toUpperCase();

    // Jika API sudah mengirim nilai huruf, tampilkan langsung.
    if (NILAI.includes(teks)) return teks;

    // Konversi nilai angka lama menjadi huruf.
    const angka = Number(teks);

    return Object.keys(NILAI_ANGKA).find(
        (huruf) => NILAI_ANGKA[huruf] === angka
    ) || '-';
};

const dua = (n) => String(n).padStart(2, '0');

const sekarang = new Date();
const hariIni =
    `${sekarang.getFullYear()}-${dua(sekarang.getMonth() + 1)}-${dua(sekarang.getDate())}`;

const bulanIni = hariIni.slice(0, 7);

const NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const formatBulanLabel = (ym) => {
    if (!ym) return '';

    const [tahun, bulan] = ym.split('-').map(Number);

    if (!tahun || !bulan || bulan < 1 || bulan > 12) return ym;

    return `${NAMA_BULAN[bulan - 1]} ${tahun}`;
};

const formatTanggal = (iso) => {
    if (!iso) return '-';

    const [tahun, bulan, hari] = iso.slice(0, 10).split('-').map(Number);

    if (!tahun || !bulan || !hari) return iso;

    return new Date(tahun, bulan - 1, hari).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

const statusSantri = (progres) => {
    if (progres >= TARGET) return 'Tercapai';
    if (progres >= 10) return 'Proses';
    return 'Tertinggal';
};

const WARNA_STATUS = {
    Tercapai: 'success',
    Proses: 'warning',
    Tertinggal: 'error',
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

const warnaNilai = (nilai = '') => {
    if (nilai === 'A') return 'success';
    if (nilai.startsWith('B')) return 'primary';
    if (nilai.startsWith('C')) return 'warning';
    return 'error';
};

const FORM_KOSONG = {
    id_santri: '',
    jenis: 'Hafalan',
    tanggal: hariIni,
    juz: '',
    halaman: [],
    nilai: '',
    catatan: '',
};

export default function SantriBimbingan() {
    const { user } = useAuth();

    const [santriList, setSantriList] = useState([]);
    const [setoran, setSetoran] = useState([]);
    const [kelompok, setKelompok] = useState([]);
    const [statusUstadz, setStatusUstadz] = useState('Aktif');

    const [loading, setLoading] = useState(true);
    const [errorApi, setErrorApi] = useState('');

    const [cari, setCari] = useState('');
    const [filterTanggal, setFilterTanggal] = useState('');
    const [halaman, setHalaman] = useState(1);

    const [dialog, setDialog] = useState(false);
    const [tabDialog, setTabDialog] = useState(0);
    const [bulanRiwayat, setBulanRiwayat] = useState(bulanIni);

    const [form, setForm] = useState(FORM_KOSONG);
    const [errors, setErrors] = useState({});
    const [menyimpan, setMenyimpan] = useState(false);
    const [notif, setNotif] = useState(null);

    const token = localStorage.getItem('token');

    const request = async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
                ...options.headers,
            },
        });

        const hasil = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(hasil.message || 'Permintaan ke server gagal.');
        }

        return hasil;
    };

    const muatData = async () => {
        if (!token) {
            setErrorApi('Sesi login tidak ditemukan. Silakan login kembali.');
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setErrorApi('');

            const hasil = await request(`${API}/santri-bimbingan`);

            setSantriList(hasil.santri || []);
            setSetoran(hasil.setoran || []);
            setKelompok(hasil.kelompok || []);
            setStatusUstadz(hasil.ustadz?.status || 'Aktif');
        } catch (error) {
            setErrorApi(error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        muatData();
    }, []);

    const namaKelompok = kelompok.length
        ? kelompok.join(', ')
        : '-';

    const santriTerpilih = santriList.find(
        (s) => String(s.id_santri) === String(form.id_santri)
    );

    // Halaman yang sudah pernah disetor (Hafalan) oleh santri pada juz terpilih.
    // Muraja'ah tidak dikunci karena memang mengulang.
    const halamanTerkunci = useMemo(() => {
        const terkunci = new Set();

        if (form.jenis !== 'Hafalan') return terkunci;

        setoran.forEach((s) => {
            if (
                s.jenis !== 'Hafalan' ||
                String(s.id_santri) !== String(form.id_santri)
            ) return;

            const data = bacaSetoran(s.surat);

            if (data?.juz === form.juz) {
                data.daftar.forEach((n) => terkunci.add(n));
            }
        });

        return terkunci;
    }, [setoran, form.id_santri, form.juz, form.jenis]);

    const daftarBulan = useMemo(() => {
        const daftar = new Set([bulanIni]);

        setoran.forEach((s) => {
            if (s.tanggal) daftar.add(s.tanggal.slice(0, 7));
        });

        return Array.from(daftar).sort((a, b) => b.localeCompare(a));
    }, [setoran]);

    const progres = useMemo(() => {
        const hasil = {};

        setoran.forEach((s) => {
            if (
                s.jenis === 'Hafalan' &&
                s.tanggal?.startsWith(bulanIni)
            ) {
                hasil[s.id_santri] =
                    (hasil[s.id_santri] || 0) + Number(s.halaman || 0);
            }
        });

        return hasil;
    }, [setoran]);

    const riwayatSantriBulan = useMemo(() => {
        if (!form.id_santri) return [];

        return setoran
            .filter(
                (s) =>
                    String(s.id_santri) === String(form.id_santri) &&
                    s.tanggal?.startsWith(bulanRiwayat)
            )
            .sort(
                (a, b) =>
                    b.tanggal.localeCompare(a.tanggal) ||
                    Number(b.id) - Number(a.id)
            );
    }, [setoran, form.id_santri, bulanRiwayat]);

    const progresBulanDipilih = useMemo(
        () =>
            riwayatSantriBulan
                .filter((s) => s.jenis === 'Hafalan')
                .reduce(
                    (total, s) => total + Number(s.halaman || 0),
                    0
                ),
        [riwayatSantriBulan]
    );

    const statusBulanDipilih = statusSantri(progresBulanDipilih);

    const baris = useMemo(() => {
        const q = cari.trim().toLowerCase();

        return santriList
            .filter((s) => {
                const cocokNama =
                    !q || s.nama.toLowerCase().includes(q);

                if (!cocokNama) return false;

                if (filterTanggal) {
                    return setoran.some(
                        (st) =>
                            String(st.id_santri) === String(s.id_santri) &&
                            st.tanggal === filterTanggal
                    );
                }

                return true;
            })
            .map((s) => {
                const jumlah = progres[s.id_santri] || 0;

                const setoranPadaTanggal = filterTanggal
                    ? setoran.filter(
                        (st) =>
                            String(st.id_santri) === String(s.id_santri) &&
                            st.tanggal === filterTanggal
                    )
                    : [];

                return {
                    ...s,
                    progres: jumlah,
                    statusCapaian: statusSantri(jumlah),
                    setoranPadaTanggal,
                };
            })
            .sort((a, b) => a.nama.localeCompare(b.nama));
    }, [santriList, cari, filterTanggal, setoran, progres]);

    const totalHalaman = Math.max(
        1,
        Math.ceil(baris.length / PER_PAGE)
    );

    const halamanAman = Math.min(halaman, totalHalaman);
    const mulai = (halamanAman - 1) * PER_PAGE;
    const tampil = baris.slice(mulai, mulai + PER_PAGE);

    const bukaCatat = (idSantri = '', tab = 0) => {
        setForm({
            ...FORM_KOSONG,
            id_santri: idSantri,
        });
        setErrors({});
        setTabDialog(tab);
        setBulanRiwayat(bulanIni);
        setDialog(true);
    };

    const tutupDialog = () => {
        if (!menyimpan) setDialog(false);
    };

    const ubahForm = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: value,
            // Ganti santri atau jenis = ceklis dikosongkan.
            ...(name === 'id_santri' || name === 'jenis'
                ? { halaman: [] }
                : {}),
        }));

        setErrors((prev) => ({
            ...prev,
            [name]: '',
        }));
    };

    // Ganti juz = ceklis halaman dikosongkan.
    const ubahJuz = (e) => {
        setForm((prev) => ({
            ...prev,
            juz: e.target.value,
            halaman: [],
        }));

        setErrors((prev) => ({
            ...prev,
            juz: '',
            halaman: '',
        }));
    };

    const ceklisHalaman = (nomor) => {
        setForm((prev) => ({
            ...prev,
            halaman: prev.halaman.includes(nomor)
                ? prev.halaman.filter((n) => n !== nomor)
                : [...prev.halaman, nomor].sort((a, b) => a - b),
        }));

        setErrors((prev) => ({
            ...prev,
            halaman: '',
        }));
    };

    const simpan = async (e) => {
        e.preventDefault();

        if (tabDialog !== 0 || menyimpan) return;

        const jumlah = form.halaman.length;
        const catatan = form.catatan.trim();
        const baru = {};

        if (!form.id_santri) baru.id_santri = 'Pilih santri.';

        if (!form.tanggal) {
            baru.tanggal = 'Tanggal wajib diisi.';
        } else if (form.tanggal > hariIni) {
            baru.tanggal = 'Tanggal tidak boleh setelah hari ini.';
        }

        if (!form.juz) baru.juz = 'Juz wajib dipilih.';

        if (jumlah === 0) baru.halaman = 'Ceklis minimal 1 halaman.';

        if (!form.nilai) baru.nilai = 'Nilai wajib dipilih.';

        if (!catatan) {
            baru.catatan = 'Catatan wajib diisi.';
        }

        setErrors(baru);

        if (Object.keys(baru).length > 0) return;

        try {
            setMenyimpan(true);

            const hasil = await request(`${API}/setoran`, {
                method: 'POST',
                body: JSON.stringify({
                    id_santri: Number(form.id_santri),
                    jenis: form.jenis,
                    tanggal: form.tanggal,
                    surat: `Juz ${form.juz}, hal. ${ringkasHalaman(form.halaman)}`,
                    halaman: jumlah,
                    nilai: form.nilai,
                    catatan,
                }),
            });

            setDialog(false);
            setForm(FORM_KOSONG);

            await muatData();

            setNotif({
                text: hasil.message || 'Setoran berhasil disimpan.',
                severity: 'success',
            });
        } catch (error) {
            setNotif({
                text: error.message,
                severity: 'error',
            });
        } finally {
            setMenyimpan(false);
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>
            <Box>
                <Typography color="text.secondary" sx={{ mt: -1 }}>
                    Kelompok {namaKelompok} · {santriList.length} santri ·
                    Progres {formatBulanLabel(bulanIni)}
                </Typography>
            </Box>

            {errorApi && (
                <Alert
                    severity="error"
                    action={
                        <Button color="inherit" size="small" onClick={muatData}>
                            Coba Lagi
                        </Button>
                    }
                >
                    {errorApi}
                </Alert>
            )}

            {statusUstadz !== 'Aktif' && (
                <Alert severity="warning">
                    Akun Ustadz sedang Cuti. Kamu masih dapat melihat data,
                    tetapi tidak dapat mencatat setoran.
                </Alert>
            )}

            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 2,
                    alignItems: 'center',
                }}
            >
                <TextField
                    size="small"
                    placeholder="Cari nama santri..."
                    value={cari}
                    onChange={(e) => {
                        setCari(e.target.value);
                        setHalaman(1);
                    }}
                    sx={{
                        flex: '1 1 220px',
                        maxWidth: 360,
                        bgcolor: '#fff',
                        '& .MuiOutlinedInput-root': {
                            borderRadius: 3,
                        },
                    }}
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        },
                    }}
                />

                <TextField
                    type="date"
                    size="small"
                    label="Filter Tanggal"
                    value={filterTanggal}
                    onChange={(e) => {
                        setFilterTanggal(e.target.value);
                        setHalaman(1);
                    }}
                    sx={{ bgcolor: '#fff', minWidth: 190 }}
                    slotProps={{
                        inputLabel: { shrink: true },
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <CalendarMonthIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        },
                    }}
                />

                {filterTanggal && (
                    <Chip
                        label={`Tanggal: ${formatTanggal(filterTanggal)} ×`}
                        onDelete={() => {
                            setFilterTanggal('');
                            setHalaman(1);
                        }}
                        sx={{
                            bgcolor: palette.frostedMint,
                            color: palette.pineTeal,
                            fontWeight: 600,
                        }}
                    />
                )}

                <Box sx={{ flex: 1 }} />

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    disabled={statusUstadz !== 'Aktif' || santriList.length === 0}
                    onClick={() => bukaCatat('', 0)}
                >
                    Catat Setoran
                </Button>
            </Box>

            <Card sx={{ borderRadius: 3, overflow: 'hidden' }}>
                <TableContainer>
                    <Table size="small" sx={{ minWidth: 640 }}>
                        <TableHead>
                            <TableRow>
                                <TableCell>Santri</TableCell>
                                <TableCell sx={{ minWidth: 200 }}>
                                    Progres bulan ini
                                </TableCell>
                                <TableCell align="center">Capaian</TableCell>
                                <TableCell align="center">Status</TableCell>
                                <TableCell align="center">Aksi</TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {tampil.map((s) => (
                                <TableRow key={s.id_santri} hover>
                                    <TableCell sx={{ fontWeight: 600 }}>
                                        <Typography sx={{ fontWeight: 600, fontSize: 14 }}>
                                            {s.nama}
                                        </Typography>

                                        <Typography
                                            variant="caption"
                                            color="text.secondary"
                                        >
                                            NIS: {s.nis}
                                        </Typography>

                                        {filterTanggal &&
                                            s.setoranPadaTanggal.length > 0 && (
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: palette.turfGreen,
                                                        display: 'block',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {s.setoranPadaTanggal.map((st) =>
                                                        `${st.surat} (${st.halaman} hal)`
                                                    ).join('; ')}
                                                </Typography>
                                            )}
                                    </TableCell>

                                    <TableCell>
                                        <LinearProgress
                                            variant="determinate"
                                            value={Math.min(
                                                100,
                                                (s.progres / TARGET) * 100
                                            )}
                                            color={
                                                s.statusCapaian === 'Tertinggal'
                                                    ? 'error'
                                                    : 'primary'
                                            }
                                            sx={{
                                                height: 8,
                                                borderRadius: 4,
                                                bgcolor: palette.frostedMint,
                                            }}
                                        />
                                    </TableCell>

                                    <TableCell align="center" sx={{ fontWeight: 700 }}>
                                        {s.progres}/{TARGET}
                                    </TableCell>

                                    <TableCell align="center">
                                        <Chip
                                            label={s.statusCapaian}
                                            size="small"
                                            color={WARNA_STATUS[s.statusCapaian]}
                                            sx={{ fontWeight: 600, minWidth: 90 }}
                                        />
                                    </TableCell>

                                    <TableCell align="center">
                                        <Box
                                            sx={{
                                                display: 'inline-flex',
                                                gap: 1,
                                                flexWrap: 'wrap',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            <Button
                                                size="small"
                                                variant="contained"
                                                disabled={statusUstadz !== 'Aktif'}
                                                onClick={() => bukaCatat(s.id_santri, 0)}
                                            >
                                                Catat
                                            </Button>

                                            <Button
                                                size="small"
                                                variant="outlined"
                                                onClick={() => bukaCatat(s.id_santri, 1)}
                                            >
                                                Riwayat
                                            </Button>
                                        </Box>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>

                {baris.length === 0 && (
                    <Box sx={{ p: 4, textAlign: 'center' }}>
                        <Typography color="text.secondary">
                            {santriList.length === 0
                                ? 'Belum ada santri aktif pada kelompok bimbinganmu.'
                                : filterTanggal
                                    ? `Tidak ada setoran pada ${formatTanggal(filterTanggal)}.`
                                    : 'Tidak ada santri yang cocok dengan pencarian.'}
                        </Typography>
                    </Box>
                )}
            </Card>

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
                    {baris.length === 0
                        ? 'Menampilkan 0 santri'
                        : `Menampilkan ${mulai + 1}-${mulai + tampil.length} dari ${baris.length} santri`}
                </Typography>

                <Pagination
                    count={totalHalaman}
                    page={halamanAman}
                    onChange={(_, nomor) => setHalaman(nomor)}
                    variant="outlined"
                    shape="rounded"
                />
            </Box>

            <Dialog
                open={dialog}
                onClose={tutupDialog}
                fullWidth
                maxWidth={tabDialog === 1 ? 'md' : 'sm'}
                slotProps={{
                    paper: {
                        component: 'form',
                        onSubmit: simpan,
                        noValidate: true,
                        sx: { borderRadius: 3, overflow: 'hidden' },
                    },
                }}
            >
                <DialogTitle
                    sx={{
                        fontWeight: 700,
                        bgcolor: palette.emeraldDeep,
                        color: '#fff',
                        py: 2,
                    }}
                >
                    Catat & Riwayat Hafalan
                </DialogTitle>

                <Tabs
                    value={tabDialog}
                    onChange={(_, value) => setTabDialog(value)}
                    sx={{
                        px: 2,
                        flexShrink: 0,
                        bgcolor: palette.honeydew,
                        '& .MuiTab-root': {
                            fontWeight: 700,
                            textTransform: 'none',
                        },
                        '& .MuiTabs-indicator': {
                            bgcolor: palette.pineTeal,
                        },
                    }}
                >
                    <Tab label="Catat Setoran" />
                    <Tab label="Riwayat Hafalan" />
                </Tabs>

                <DialogContent
                    sx={{
                        p: 3,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                        '& > *': { flexShrink: 0 },
                    }}
                >
                    {tabDialog === 0 ? (
                        <>
                            <TextField
                                select
                                label="Santri"
                                name="id_santri"
                                value={form.id_santri}
                                onChange={ubahForm}
                                error={Boolean(errors.id_santri)}
                                helperText={errors.id_santri}
                                fullWidth
                            >
                                {santriList.map((s) => (
                                    <MenuItem
                                        key={s.id_santri}
                                        value={s.id_santri}
                                    >
                                        {s.nama} — {s.nis}
                                    </MenuItem>
                                ))}
                            </TextField>

                            {santriTerpilih && (
                                <Alert severity="info">
                                    Santri: <strong>{santriTerpilih.nama}</strong>
                                    {' · '}Kelompok: {santriTerpilih.kelompok}
                                </Alert>
                            )}

                            <Box
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: {
                                        xs: '1fr',
                                        sm: '1fr 1fr',
                                    },
                                    gap: 2,
                                }}
                            >
                                <TextField
                                    select
                                    label="Jenis"
                                    name="jenis"
                                    value={form.jenis}
                                    onChange={ubahForm}
                                    fullWidth
                                >
                                    {JENIS.map((j) => (
                                        <MenuItem key={j} value={j}>
                                            {j}
                                        </MenuItem>
                                    ))}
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
                            </Box>

                            <TextField
                                select
                                label="Juz"
                                value={form.juz}
                                onChange={ubahJuz}
                                error={Boolean(errors.juz)}
                                helperText={errors.juz}
                                fullWidth
                            >
                                {DAFTAR_JUZ.map((j) => (
                                    <MenuItem key={j} value={j}>
                                        Juz {j}
                                    </MenuItem>
                                ))}
                            </TextField>

                            <Box
                                sx={{
                                    border: 1,
                                    borderColor: errors.halaman ? 'error.main' : 'divider',
                                    borderRadius: 1,
                                    p: 1.5,
                                }}
                            >
                                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                                    Halaman disetorkan: {form.halaman.length}
                                    {form.juz ? ` dari ${halamanJuz(form.juz)}` : ''}
                                </Typography>

                                {form.juz ? (
                                    <Box
                                        sx={{
                                            display: 'grid',
                                            gridTemplateColumns:
                                                'repeat(auto-fill, minmax(64px, 1fr))',
                                        }}
                                    >
                                        {Array.from(
                                            { length: halamanJuz(form.juz) },
                                            (_, i) => i + 1
                                        ).map((n) => (
                                            <FormControlLabel
                                                key={n}
                                                label={n}
                                                disabled={
                                                    !form.id_santri ||
                                                    halamanTerkunci.has(n)
                                                }
                                                control={
                                                    <Checkbox
                                                        size="small"
                                                        checked={
                                                            halamanTerkunci.has(n) ||
                                                            form.halaman.includes(n)
                                                        }
                                                        onChange={() => ceklisHalaman(n)}
                                                    />
                                                }
                                            />
                                        ))}
                                    </Box>
                                ) : (
                                    <Typography variant="body2" color="text.secondary">
                                        Pilih juz dulu untuk menampilkan halaman.
                                    </Typography>
                                )}

                                {form.juz && !form.id_santri && (
                                    <Typography variant="caption" color="text.secondary">
                                        Pilih santri dulu untuk menceklis halaman.
                                    </Typography>
                                )}

                                {halamanTerkunci.size > 0 && (
                                    <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        sx={{ display: 'block' }}
                                    >
                                        {halamanTerkunci.size} halaman sudah pernah
                                        disetor dan terkunci.
                                    </Typography>
                                )}

                                {errors.halaman && (
                                    <Typography variant="caption" color="error">
                                        {errors.halaman}
                                    </Typography>
                                )}
                            </Box>

                            <TextField
                                select
                                label="Nilai"
                                name="nilai"
                                value={form.nilai}
                                onChange={ubahForm}
                                error={Boolean(errors.nilai)}
                                helperText={errors.nilai}
                                fullWidth
                            >
                                {NILAI.map((n) => (
                                    <MenuItem key={n} value={n}>
                                        {n}
                                    </MenuItem>
                                ))}
                            </TextField>

                            <TextField
                                label="Catatan (wajib diisi)"
                                name="catatan"
                                value={form.catatan}
                                onChange={ubahForm}
                                error={Boolean(errors.catatan)}
                                helperText={errors.catatan || 'Catatan wajib diisi.'}
                                multiline
                                minRows={2}
                                fullWidth
                                required
                            />

                            {form.jenis === "Muraja'ah" && (
                                <Alert severity="info">
                                    Muraja'ah dicatat terpisah dan tidak dihitung
                                    ke target {TARGET} halaman.
                                </Alert>
                            )}
                        </>
                    ) : (
                        <Box sx={{ display: 'grid', gap: 2 }}>
                            <Box
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: {
                                        xs: '1fr',
                                        sm: '1.4fr 1fr',
                                    },
                                    gap: 2,
                                }}
                            >
                                <TextField
                                    select
                                    size="small"
                                    label="Pilih Santri"
                                    name="id_santri"
                                    value={form.id_santri}
                                    onChange={ubahForm}
                                    fullWidth
                                >
                                    {santriList.map((s) => (
                                        <MenuItem
                                            key={s.id_santri}
                                            value={s.id_santri}
                                        >
                                            {s.nama}
                                        </MenuItem>
                                    ))}
                                </TextField>

                                <TextField
                                    select
                                    size="small"
                                    label="Pilih Bulan Riwayat"
                                    value={bulanRiwayat}
                                    onChange={(e) =>
                                        setBulanRiwayat(e.target.value)
                                    }
                                    fullWidth
                                >
                                    {daftarBulan.map((bln) => (
                                        <MenuItem key={bln} value={bln}>
                                            {formatBulanLabel(bln)}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            </Box>

                            {!form.id_santri ? (
                                <Alert severity="info">
                                    Pilih santri untuk melihat riwayat setoran.
                                </Alert>
                            ) : riwayatSantriBulan.length === 0 ? (
                                <Box
                                    sx={{
                                        textAlign: 'center',
                                        py: 4,
                                        bgcolor: '#fafafa',
                                        borderRadius: 2,
                                    }}
                                >
                                    <Typography color="text.secondary">
                                        Belum ada riwayat setoran untuk{' '}
                                        <strong>{santriTerpilih?.nama}</strong>{' '}
                                        pada {formatBulanLabel(bulanRiwayat)}.
                                    </Typography>
                                </Box>
                            ) : (
                                <>
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            flexWrap: 'wrap',
                                            gap: 1,
                                            p: 1.5,
                                            bgcolor: palette.honeydew,
                                            borderRadius: 2,
                                        }}
                                    >
                                        <Box>
                                            <Typography
                                                variant="subtitle2"
                                                sx={{
                                                    fontWeight: 700,
                                                    color: palette.pineTeal,
                                                }}
                                            >
                                                Riwayat {formatBulanLabel(bulanRiwayat)}
                                            </Typography>

                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                            >
                                                {riwayatSantriBulan.length} kali setoran
                                            </Typography>
                                        </Box>

                                        <Box sx={{ display: 'flex', gap: 1 }}>
                                            <Chip
                                                size="small"
                                                label={`Capaian: ${progresBulanDipilih}/${TARGET} halaman`}
                                                sx={{
                                                    bgcolor: palette.frostedMint,
                                                    color: palette.pineTeal,
                                                }}
                                            />

                                            <Chip
                                                size="small"
                                                label={statusBulanDipilih}
                                                color={WARNA_STATUS[statusBulanDipilih]}
                                            />
                                        </Box>
                                    </Box>

                                    <TableContainer
                                        sx={{
                                            maxHeight: 320,
                                            border: '1px solid',
                                            borderColor: 'divider',
                                            borderRadius: 2,
                                        }}
                                    >
                                        <Table size="small" stickyHeader>
                                            <TableHead>
                                                <TableRow>
                                                    {[
                                                        'Tanggal',
                                                        'Jenis',
                                                        'Juz / Halaman',
                                                        'Jumlah',
                                                        'Nilai',
                                                        'Catatan',
                                                    ].map((judul) => (
                                                        <TableCell
                                                            key={judul}
                                                            sx={{
                                                                bgcolor: palette.emeraldDeep,
                                                                color: '#fff',
                                                                fontWeight: 600,
                                                            }}
                                                            align={
                                                                ['Jumlah', 'Nilai'].includes(judul)
                                                                    ? 'center'
                                                                    : 'left'
                                                            }
                                                        >
                                                            {judul}
                                                        </TableCell>
                                                    ))}
                                                </TableRow>
                                            </TableHead>

                                            <TableBody>
                                                {riwayatSantriBulan.map((r) => {
                                                    const nilaiHuruf = angkaKeNilai(r.nilai);

                                                    return (
                                                        <TableRow key={r.id} hover>
                                                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                                                {formatTanggal(r.tanggal)}
                                                            </TableCell>

                                                            <TableCell>
                                                                <Chip
                                                                    label={r.jenis}
                                                                    size="small"
                                                                    sx={{
                                                                        bgcolor: WARNA_JENIS[r.jenis]?.bg,
                                                                        color: WARNA_JENIS[r.jenis]?.text,
                                                                    }}
                                                                />
                                                            </TableCell>

                                                            <TableCell>{r.surat}</TableCell>

                                                            <TableCell align="center">
                                                                {r.halaman}
                                                            </TableCell>

                                                            <TableCell align="center">
                                                                <Chip
                                                                    label={nilaiHuruf}
                                                                    size="small"
                                                                    color={warnaNilai(nilaiHuruf)}
                                                                />
                                                            </TableCell>

                                                            <TableCell>
                                                                {r.catatan || '-'}
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                </>
                            )}
                        </Box>
                    )}
                </DialogContent>

                <DialogActions
                    sx={{
                        px: 3,
                        pb: 2,
                        borderTop: 1,
                        borderColor: 'divider',
                    }}
                >
                    {tabDialog === 0 ? (
                        <>
                            <Button type="button" onClick={tutupDialog}>
                                Batal
                            </Button>

                            <Button
                                type="submit"
                                variant="contained"
                                disabled={menyimpan || statusUstadz !== 'Aktif'}
                            >
                                {menyimpan ? 'Menyimpan...' : 'Simpan Setoran'}
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button type="button" onClick={tutupDialog}>
                                Tutup
                            </Button>

                            <Button
                                type="button"
                                variant="contained"
                                disabled={statusUstadz !== 'Aktif'}
                                onClick={() => setTabDialog(0)}
                            >
                                + Catat Setoran Baru
                            </Button>
                        </>
                    )}
                </DialogActions>
            </Dialog>

            <Snackbar
                open={Boolean(notif)}
                autoHideDuration={4500}
                onClose={() => setNotif(null)}
                anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'center',
                }}
            >
                <Alert
                    severity={notif?.severity || 'success'}
                    onClose={() => setNotif(null)}
                    variant="filled"
                >
                    {notif?.text}
                </Alert>
            </Snackbar>
        </Box>
    );
}