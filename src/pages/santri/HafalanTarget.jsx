
import { useEffect, useState } from "react";
import {
    Alert,
    Box,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Divider,
    Grid,
    LinearProgress,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";

import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import HistoryIcon from "@mui/icons-material/History";
import RefreshIcon from "@mui/icons-material/Refresh";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

const TARGET_DEFAULT = 20;

// Konversi nilai angka menjadi huruf
const NILAI_HURUF = {
    "4.00": "A",
    "3.50": "B+",
    "3.00": "B",
    "2.50": "C+",
    "2.00": "C",
    "1.00": "D",
};

const formatNilai = (nilai) => {
    if (nilai === null || nilai === undefined || nilai === "") {
        return "-";
    }

    const teks = String(nilai).trim().toUpperCase();

    // Jika API sudah mengirim nilai berupa huruf
    const daftarNilai = ["A", "B+", "B", "C+", "C", "D"];

    if (daftarNilai.includes(teks)) {
        return teks;
    }

    // Jika API masih mengirim angka dari database
    const angka = Number(teks);

    if (Number.isNaN(angka)) {
        return "-";
    }

    return NILAI_HURUF[angka.toFixed(2)] || "-";
};

export default function HafalanTarget() {
    const [dataProfil, setDataProfil] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const ambilDataHafalan = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error(
                    "Token login tidak ditemukan. Silakan login kembali."
                );
            }

            const response = await fetch(
                `${API_URL}/api/hafalan/profil-saya`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            const hasil = await response.json();

            if (!response.ok) {
                throw new Error(
                    hasil.message ||
                    hasil.pesan ||
                    "Gagal mengambil data hafalan."
                );
            }

            const hasilData = hasil.data || hasil;

            setDataProfil(hasilData);
        } catch (err) {
            console.error("Gagal mengambil data hafalan:", err);
            setError(err.message || "Terjadi kesalahan saat mengambil data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        ambilDataHafalan();
    }, []);

    const formatTanggal = (tanggal) => {
        if (!tanggal) return "-";

        const nilaiTanggal = new Date(tanggal);

        if (Number.isNaN(nilaiTanggal.getTime())) {
            return tanggal;
        }

        return nilaiTanggal.toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        });
    };

    if (loading) {
        return (
            <Box
                sx={{
                    minHeight: "50vh",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 2,
                }}
            >
                <CircularProgress color="success" />
                <Typography color="text.secondary">
                    Memuat data hafalan...
                </Typography>
            </Box>
        );
    }

    if (error) {
        return (
            <Box sx={{ pb: 4 }}>
                <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                </Alert>

                <button
                    onClick={ambilDataHafalan}
                    style={{
                        border: "none",
                        background: "#064E3B",
                        color: "white",
                        padding: "10px 18px",
                        borderRadius: "8px",
                        cursor: "pointer",
                    }}
                >
                    Coba Lagi
                </button>
            </Box>
        );
    }

    if (!dataProfil) {
        return (
            <Alert severity="info">
                Data hafalan belum tersedia.
            </Alert>
        );
    }

    // Mendukung beberapa kemungkinan nama properti dari respons API.
    const dataTarget =
        dataProfil.target ||
        dataProfil.target_hafalan ||
        dataProfil.data_target ||
        {};

    const daftarRiwayat =
        dataProfil.riwayat ||
        dataProfil.riwayat_hafalan ||
        dataProfil.setoran ||
        dataProfil.data_riwayat ||
        [];

    const TARGET_HAFALAN = Number(
        dataProfil.target_halaman ??
        dataProfil.target_bulanan ??
        dataTarget.target_halaman ??
        dataTarget.target ??
        TARGET_DEFAULT
    );

    const jumlahHafalan = Number(
        dataProfil.halaman_tercapai ??
        dataProfil.jumlah_hafalan ??
        dataProfil.total_halaman ??
        dataTarget.halaman_tercapai ??
        0
    );

    const sisaTarget = Math.max(
        Number(
            dataProfil.sisa_target ??
            dataTarget.sisa_target ??
            TARGET_HAFALAN - jumlahHafalan
        ),
        0
    );

    const progress = Math.min(
        Math.max((jumlahHafalan / TARGET_HAFALAN) * 100, 0),
        100
    );

    const targetTercapai =
        dataProfil.status_beasiswa === "Tercapai" ||
        dataTarget.status_beasiswa === "Tercapai" ||
        jumlahHafalan >= TARGET_HAFALAN;

    const riwayat = Array.isArray(daftarRiwayat)
        ? daftarRiwayat
        : [];

    return (
        <Box sx={{ pb: 4 }}>
            {/* HEADER */}
            <Box
                sx={{
                    mb: 3,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 2,
                }}
            >
                <Box>
                    <Typography
                        variant="h4"
                        fontWeight="bold"
                        color="#064E3B"
                    >
                        Hafalan dan Target
                    </Typography>

                    <Typography color="text.secondary">
                        Pantau riwayat setoran dan pencapaian target
                        hafalan bulananmu.
                    </Typography>
                </Box>

                <Chip
                    icon={<RefreshIcon />}
                    label="Muat Ulang"
                    clickable
                    onClick={ambilDataHafalan}
                    color="success"
                    variant="outlined"
                />
            </Box>

            {/* RINGKASAN TARGET */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={12} md={4}>
                    <Card sx={{ height: "100%", borderRadius: 3 }}>
                        <CardContent>
                            <MenuBookIcon color="success" />

                            <Typography
                                color="text.secondary"
                                sx={{ mt: 1 }}
                            >
                                Target Hafalan Bulanan
                            </Typography>

                            <Typography
                                variant="h4"
                                fontWeight="bold"
                            >
                                {TARGET_HAFALAN} Halaman
                            </Typography>

                            <Typography
                                variant="body2"
                                color="text.secondary"
                            >
                                Setara 1 juz per bulan
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>

                <Grid item xs={12} md={4}>
                    <Card sx={{ height: "100%", borderRadius: 3 }}>
                        <CardContent>
                            <HistoryIcon color="success" />

                            <Typography
                                color="text.secondary"
                                sx={{ mt: 1 }}
                            >
                                Hafalan Terkumpul
                            </Typography>

                            <Typography
                                variant="h4"
                                fontWeight="bold"
                            >
                                {jumlahHafalan} Halaman
                            </Typography>

                            <Typography
                                variant="body2"
                                color="text.secondary"
                            >
                                Hafalan baru bulan berjalan
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>

                <Grid item xs={12} md={4}>
                    <Card sx={{ height: "100%", borderRadius: 3 }}>
                        <CardContent>
                            <TrackChangesIcon color="success" />

                            <Typography
                                color="text.secondary"
                                sx={{ mt: 1 }}
                            >
                                Sisa Target
                            </Typography>

                            <Typography
                                variant="h4"
                                fontWeight="bold"
                            >
                                {sisaTarget} Halaman
                            </Typography>

                            <Typography
                                variant="body2"
                                color="text.secondary"
                            >
                                Halaman yang perlu disetorkan
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* PROGRESS */}
            <Card sx={{ borderRadius: 3, mb: 3 }}>
                <CardContent>
                    <Box
                        display="flex"
                        justifyContent="space-between"
                        alignItems="center"
                        mb={1}
                    >
                        <Typography fontWeight="bold">
                            Progress Pencapaian Target
                        </Typography>

                        <Typography
                            fontWeight="bold"
                            color="success.main"
                        >
                            {progress.toFixed(0)}%
                        </Typography>
                    </Box>

                    <LinearProgress
                        variant="determinate"
                        value={progress}
                        sx={{
                            height: 14,
                            borderRadius: 5,
                            bgcolor: "#D1FAE5",
                            "& .MuiLinearProgress-bar": {
                                bgcolor: "#047857",
                                borderRadius: 5,
                            },
                        }}
                    />

                    <Box
                        display="flex"
                        justifyContent="space-between"
                        mt={1}
                        flexWrap="wrap"
                    >
                        <Typography
                            variant="body2"
                            color="text.secondary"
                        >
                            {jumlahHafalan} dari {TARGET_HAFALAN} halaman
                        </Typography>

                        <Typography
                            variant="body2"
                            color="text.secondary"
                        >
                            Sisa {sisaTarget} halaman
                        </Typography>
                    </Box>
                </CardContent>
            </Card>

            {/* STATUS BEASISWA */}
            <Card sx={{ borderRadius: 3, mb: 4 }}>
                <CardContent>
                    <Box
                        display="flex"
                        alignItems="center"
                        gap={2}
                    >
                        <EmojiEventsIcon
                            sx={{
                                fontSize: 42,
                                color: "#047857",
                            }}
                        />

                        <Box>
                            <Typography fontWeight="bold">
                                Status Beasiswa
                            </Typography>

                            <Chip
                                label={
                                    targetTercapai
                                        ? "Target Tercapai"
                                        : "Belum Tercapai"
                                }
                                color={
                                    targetTercapai
                                        ? "success"
                                        : "warning"
                                }
                                sx={{ mt: 0.5 }}
                            />
                        </Box>
                    </Box>

                    <Alert
                        severity={
                            targetTercapai ? "success" : "info"
                        }
                        sx={{ mt: 2 }}
                    >
                        {targetTercapai
                            ? "Selamat! Target hafalan bulanan telah tercapai."
                            : `Kamu masih perlu menyetorkan ${sisaTarget} halaman hafalan baru untuk mencapai target bulanan.`}
                    </Alert>
                </CardContent>
            </Card>

            {/* RIWAYAT SETORAN */}
            <Typography
                variant="h6"
                fontWeight="bold"
                sx={{ mb: 2 }}
            >
                Riwayat Hafalan dan Muraja'ah
            </Typography>

            <TableContainer
                component={Paper}
                sx={{
                    borderRadius: 3,
                    overflowX: "auto",
                }}
            >
                <Table sx={{ minWidth: 850 }}>
                    <TableHead sx={{ bgcolor: "#ECFDF5" }}>
                        <TableRow>
                            <TableCell>
                                <b>Tanggal</b>
                            </TableCell>

                            <TableCell>
                                <b>Jenis Setoran</b>
                            </TableCell>

                            <TableCell>
                                <b>Surah dan Ayat</b>
                            </TableCell>

                            <TableCell>
                                <b>Halaman</b>
                            </TableCell>

                            <TableCell>
                                <b>Nilai</b>
                            </TableCell>

                            <TableCell>
                                <b>Ustadz</b>
                            </TableCell>

                            <TableCell>
                                <b>Catatan</b>
                            </TableCell>
                        </TableRow>
                    </TableHead>

                    <TableBody>
                        {riwayat.map((item, index) => {
                            const jenis =
                                item.jenis === "Murajaah"
                                    ? "Muraja'ah"
                                    : item.jenis || "-";

                            const suratAyat =
                                item.surat_ayat ||
                                item.surat ||
                                item.surah_ayat ||
                                "-";

                            const ustadz =
                                item.nama_ustadz ||
                                item.ustadz ||
                                "-";

                            return (
                                <TableRow
                                    key={
                                        item.id_setoran ||
                                        item.id ||
                                        index
                                    }
                                    hover
                                >
                                    <TableCell>
                                        {formatTanggal(item.tanggal)}
                                    </TableCell>

                                    <TableCell>
                                        <Chip
                                            label={jenis}
                                            size="small"
                                            color={
                                                jenis === "Hafalan"
                                                    ? "success"
                                                    : "info"
                                            }
                                        />
                                    </TableCell>

                                    <TableCell>
                                        {suratAyat}
                                    </TableCell>

                                    <TableCell>
                                        {Number(
                                            item.jumlah_halaman ??
                                            item.halaman ??
                                            0
                                        )}
                                    </TableCell>

                                    <TableCell>
                                        <Typography fontWeight="bold">
                                            {formatNilai(item.nilai)}
                                        </Typography>
                                    </TableCell>

                                    <TableCell>
                                        {ustadz}
                                    </TableCell>

                                    <TableCell>
                                        {item.catatan || "-"}
                                    </TableCell>
                                </TableRow>
                            );
                        })}

                        {riwayat.length === 0 && (
                            <TableRow>
                                <TableCell
                                    colSpan={7}
                                    align="center"
                                    sx={{ py: 4 }}
                                >
                                    <Typography color="text.secondary">
                                        Belum ada riwayat setoran hafalan.
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>

            <Divider sx={{ mt: 3 }} />

            <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 2 }}
            >
                Catatan: Muraja'ah ditampilkan dalam riwayat setoran,
                tetapi tidak dihitung sebagai pencapaian target
                hafalan baru.
            </Typography>
        </Box>
    );
}
