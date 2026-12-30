
import { useEffect, useState } from "react";

import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Paper,
    Snackbar,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";

import PaymentsIcon from "@mui/icons-material/Payments";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

// Pastikan nomor rekening ini sudah sesuai rekening resmi Pondok RSQ.
const NOMOR_REKENING = "1234567890";
const NAMA_BANK = "Bank Syariah Indonesia";
const ATAS_NAMA = "PONDOK TAHFIDZ RSQ";

const formatRupiah = (angka) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
    }).format(Number(angka) || 0);

const formatBulan = (bulan) => {
    if (!bulan) return "-";

    const [tahun, bulanAngka] = String(bulan).split("-");

    const tanggal = new Date(
        Number(tahun),
        Number(bulanAngka) - 1,
        1
    );

    return tanggal.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
    });
};

const formatTanggal = (tanggal) => {
    if (!tanggal) return "-";

    const bagian = String(tanggal).split("T")[0];
    const [tahun, bulan, hari] = bagian.split("-");

    if (!tahun || !bulan || !hari) return tanggal;

    return new Date(
        Number(tahun),
        Number(bulan) - 1,
        Number(hari)
    ).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
};

const warnaStatus = (status) => {
    if (status === "Disetujui") return "success";
    if (status === "Ditolak") return "error";
    if (status === "Menunggu") return "warning";
    if (status === "Dibebaskan Beasiswa") return "success";

    return "default";
};

export default function AktivitasPembayaran() {
    const [openRekening, setOpenRekening] = useState(false);

    const [fileBukti, setFileBukti] = useState(null);

    const [tagihan, setTagihan] = useState(null);
    const [riwayatPembayaran, setRiwayatPembayaran] = useState([]);

    const [loading, setLoading] = useState(true);
    const [mengirim, setMengirim] = useState(false);

    const [pesan, setPesan] = useState("");
    const [jenisPesan, setJenisPesan] = useState("info");
    const [openPesan, setOpenPesan] = useState(false);

    const token = localStorage.getItem("token");

    const tampilkanPesan = (isi, jenis = "info") => {
        setPesan(isi);
        setJenisPesan(jenis);
        setOpenPesan(true);
    };

    // Mengambil tagihan dan riwayat pembayaran dari backend.
    const ambilDataPembayaran = async () => {
        try {
            setLoading(true);

            if (!token) {
                throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
            }

            const response = await fetch(
                `${API_URL}/api/spp/santri`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const hasil = await response.json();

            if (!response.ok) {
                throw new Error(
                    hasil.message || "Gagal mengambil data pembayaran."
                );
            }

            setTagihan(hasil.tagihan || null);
            setRiwayatPembayaran(
                Array.isArray(hasil.riwayat) ? hasil.riwayat : []
            );
        } catch (error) {
            tampilkanPesan(
                error.message || "Terjadi kesalahan saat mengambil data.",
                "error"
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        ambilDataPembayaran();
    }, []);

    // Menyalin nomor rekening.
    const salinRekening = async () => {
        try {
            await navigator.clipboard.writeText(NOMOR_REKENING);

            tampilkanPesan(
                "Nomor rekening berhasil disalin.",
                "success"
            );
        } catch {
            tampilkanPesan(
                "Nomor rekening tidak dapat disalin. Silakan salin secara manual.",
                "error"
            );
        }
    };

    // Validasi file bukti pembayaran.
    const pilihFile = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const formatDiizinkan = [
            "image/jpeg",
            "image/png",
            "application/pdf",
        ];

        if (!formatDiizinkan.includes(file.type)) {
            tampilkanPesan(
                "Format file harus JPG, PNG, atau PDF.",
                "error"
            );

            event.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            tampilkanPesan(
                "Ukuran file maksimal 5 MB.",
                "error"
            );

            event.target.value = "";
            return;
        }

        setFileBukti(file);
    };

    // Mengirim bukti pembayaran ke backend.
    const kirimBukti = async () => {
        if (!fileBukti) {
            tampilkanPesan(
                "Silakan pilih bukti pembayaran terlebih dahulu.",
                "warning"
            );
            return;
        }

        if (!tagihan?.id_tagihan) {
            tampilkanPesan(
                "Tagihan tidak ditemukan.",
                "error"
            );
            return;
        }

        try {
            setMengirim(true);

            const formData = new FormData();
            formData.append("bukti", fileBukti);

            const response = await fetch(
                `${API_URL}/api/spp/santri/${tagihan.id_tagihan}/bukti`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                }
            );

            const hasil = await response.json();

            if (!response.ok) {
                throw new Error(
                    hasil.message || "Gagal mengirim bukti pembayaran."
                );
            }

            setFileBukti(null);

            const inputFile = document.getElementById(
                "input-bukti-pembayaran"
            );

            if (inputFile) {
                inputFile.value = "";
            }

            tampilkanPesan(
                hasil.message || "Bukti pembayaran berhasil dikirim.",
                "success"
            );

            await ambilDataPembayaran();
        } catch (error) {
            tampilkanPesan(
                error.message || "Terjadi kesalahan saat mengirim bukti.",
                "error"
            );
        } finally {
            setMengirim(false);
        }
    };

    const status = tagihan?.status_tampil || "Belum Bayar";

    const pembayaranDisetujui = status === "Disetujui";
    const pembayaranDitolak = status === "Ditolak";
    const menungguVerifikasi = status === "Menunggu";
    const dibebaskanBeasiswa = status === "Dibebaskan Beasiswa";

    const santriTidakAktif = (() => {
        try {
            const user = JSON.parse(localStorage.getItem("user") || "{}");
            return user.status === "Tidak Aktif";
        } catch {
            return false;
        }
    })();

    if (loading) {
        return (
            <Box
                sx={{
                    minHeight: 300,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                }}
            >
                <CircularProgress sx={{ color: "#047857" }} />
            </Box>
        );
    }

    return (
        <Box sx={{ pb: 4 }}>
            {/* HEADER */}
            <Box sx={{ mb: 3 }}>
                <Typography
                    variant="h4"
                    fontWeight="bold"
                    color="#064E3B"
                >
                    Uang Fasilitas Asrama dan Pembayaran
                </Typography>

                <Typography color="text.secondary">
                    Informasi tagihan dan riwayat pembayaran Uang Fasilitas Asrama Santri.
                </Typography>
            </Box>

            {santriTidakAktif && (
                <Alert severity="info" sx={{ mb: 3 }}>
                    Akun Anda berstatus Tidak Aktif. Anda hanya dapat melihat
                    tagihan dan riwayat pembayaran.
                </Alert>
            )}

            {/* TAGIHAN SPP */}
            <Card sx={{ borderRadius: 3, mb: 3 }}>
                <CardContent sx={{ p: 3 }}>
                    {!tagihan ? (
                        <Alert severity="info">
                            Belum ada tagihan Uang Fasilitas Asrama yang tersedia untuk akun Anda.
                        </Alert>
                    ) : (
                        <>
                            <Stack
                                direction={{
                                    xs: "column",
                                    sm: "row",
                                }}
                                justifyContent="space-between"
                                alignItems={{
                                    xs: "flex-start",
                                    sm: "center",
                                }}
                                spacing={2}
                            >
                                <Box>
                                    <Typography
                                        color="text.secondary"
                                        variant="body2"
                                    >
                                        Tagihan Uang Fasilitas Asrama
                                    </Typography>

                                    <Typography
                                        variant="h6"
                                        fontWeight="bold"
                                    >
                                        {formatBulan(tagihan.bulan)}
                                    </Typography>

                                    <Typography
                                        variant="body2"
                                        color="text.secondary"
                                    >
                                        Jatuh tempo:{" "}
                                        {formatTanggal(tagihan.jatuh_tempo)}
                                    </Typography>
                                </Box>

                                <Chip
                                    label={status}
                                    color={warnaStatus(status)}
                                    sx={{ fontWeight: "bold" }}
                                />
                            </Stack>

                            <Divider sx={{ my: 2 }} />

                            <Stack
                                direction={{
                                    xs: "column",
                                    sm: "row",
                                }}
                                justifyContent="space-between"
                                alignItems={{
                                    xs: "flex-start",
                                    sm: "center",
                                }}
                                spacing={2}
                            >
                                <Box>
                                    <Typography
                                        variant="body2"
                                        color="text.secondary"
                                    >
                                        Total Tagihan
                                    </Typography>

                                    <Typography
                                        variant="h4"
                                        fontWeight="bold"
                                        color="#047857"
                                    >
                                        {formatRupiah(tagihan.jumlah)}
                                    </Typography>
                                </Box>

                                {!pembayaranDisetujui &&
                                    !dibebaskanBeasiswa &&
                                    !menungguVerifikasi &&
                                    !santriTidakAktif && (
                                        <Button
                                            variant="contained"
                                            startIcon={<PaymentsIcon />}
                                            onClick={() =>
                                                setOpenRekening(true)
                                            }
                                            sx={{
                                                bgcolor: "#047857",
                                                borderRadius: 2,
                                                px: 3,
                                                "&:hover": {
                                                    bgcolor: "#064E3B",
                                                },
                                            }}
                                        >
                                            Bayar Sekarang
                                        </Button>
                                    )}
                            </Stack>

                            <Divider sx={{ my: 2 }} />

                            {pembayaranDisetujui && (
                                <Alert severity="success">
                                    Pembayaran Uang Fasilitas Asrama bulan ini sudah disetujui
                                    oleh Admin.
                                </Alert>
                            )}

                            {dibebaskanBeasiswa && (
                                <Alert severity="success">
                                    Selamat! Tagihan Uang Fasilitas Asrama Anda dibebaskan karena
                                    target hafalan bulanan tercapai.
                                </Alert>
                            )}

                            {menungguVerifikasi && (
                                <Alert severity="warning">
                                    Bukti pembayaran sudah dikirim dan sedang
                                    menunggu verifikasi Admin. Anda tidak perlu
                                    mengirim bukti kembali.
                                </Alert>
                            )}

                            {pembayaranDitolak && (
                                <Alert severity="error" sx={{ mb: 2 }}>
                                    <Typography fontWeight="bold">
                                        Bukti pembayaran ditolak.
                                    </Typography>

                                    <Typography variant="body2">
                                        Alasan:{" "}
                                        {tagihan.alasan_penolakan ||
                                            "Tidak ada keterangan penolakan."}
                                    </Typography>
                                </Alert>
                            )}

                            {!pembayaranDisetujui &&
                                !dibebaskanBeasiswa &&
                                !menungguVerifikasi && (
                                    <Box>
                                        <Typography
                                            fontWeight="bold"
                                            sx={{ mb: 1 }}
                                        >
                                            {pembayaranDitolak
                                                ? "Kirim Ulang Bukti Pembayaran"
                                                : "Upload Bukti Pembayaran"}
                                        </Typography>

                                        <Typography
                                            variant="body2"
                                            color="text.secondary"
                                            sx={{ mb: 2 }}
                                        >
                                            Pilih bukti transfer dalam format
                                            JPG, PNG, atau PDF. Ukuran maksimal
                                            5 MB.
                                        </Typography>

                                        <Stack
                                            direction={{
                                                xs: "column",
                                                sm: "row",
                                            }}
                                            spacing={2}
                                            alignItems={{
                                                xs: "stretch",
                                                sm: "center",
                                            }}
                                        >
                                            <Button
                                                component="label"
                                                variant="outlined"
                                                startIcon={<CloudUploadIcon />}
                                                disabled={santriTidakAktif}
                                                sx={{
                                                    borderColor: "#047857",
                                                    color: "#047857",
                                                }}
                                            >
                                                Pilih Bukti Pembayaran

                                                <input
                                                    id="input-bukti-pembayaran"
                                                    hidden
                                                    type="file"
                                                    accept=".jpg,.jpeg,.png,.pdf"
                                                    onChange={pilihFile}
                                                />
                                            </Button>

                                            <Button
                                                variant="contained"
                                                disabled={
                                                    !fileBukti ||
                                                    mengirim ||
                                                    santriTidakAktif
                                                }
                                                onClick={kirimBukti}
                                                sx={{
                                                    bgcolor: "#047857",
                                                    "&:hover": {
                                                        bgcolor: "#064E3B",
                                                    },
                                                }}
                                            >
                                                {mengirim ? (
                                                    <CircularProgress
                                                        size={22}
                                                        color="inherit"
                                                    />
                                                ) : pembayaranDitolak ? (
                                                    "Kirim Ulang Bukti"
                                                ) : (
                                                    "Kirim Bukti"
                                                )}
                                            </Button>
                                        </Stack>

                                        {fileBukti && (
                                            <Alert
                                                severity="info"
                                                sx={{ mt: 2 }}
                                            >
                                                File dipilih: {fileBukti.name}
                                            </Alert>
                                        )}
                                    </Box>
                                )}
                        </>
                    )}
                </CardContent>
            </Card>

            {/* RIWAYAT PEMBAYARAN */}
            <Card sx={{ borderRadius: 3 }}>
                <CardContent sx={{ p: 3 }}>
                    <Typography
                        variant="h6"
                        fontWeight="bold"
                        sx={{ mb: 2 }}
                    >
                        Riwayat Pembayaran
                    </Typography>

                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead sx={{ bgcolor: "#ECFDF5" }}>
                                <TableRow>
                                    <TableCell>
                                        <b>Bulan</b>
                                    </TableCell>

                                    <TableCell>
                                        <b>Tanggal</b>
                                    </TableCell>

                                    <TableCell>
                                        <b>Nominal</b>
                                    </TableCell>

                                    <TableCell>
                                        <b>Status</b>
                                    </TableCell>

                                    <TableCell>
                                        <b>Bukti</b>
                                    </TableCell>
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {riwayatPembayaran.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={5}
                                            align="center"
                                        >
                                            Belum ada riwayat pembayaran.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    riwayatPembayaran.map((item, index) => (
                                        <TableRow
                                            key={
                                                item.id_pembayaran ||
                                                `tagihan-${item.id_tagihan}-${index}`
                                            }
                                        >
                                            <TableCell>
                                                {formatBulan(item.bulan)}
                                            </TableCell>

                                            <TableCell>
                                                {formatTanggal(item.tanggal)}
                                            </TableCell>

                                            <TableCell>
                                                {formatRupiah(item.nominal)}
                                            </TableCell>

                                            <TableCell>
                                                <Chip
                                                    label={item.status}
                                                    color={warnaStatus(
                                                        item.status
                                                    )}
                                                    size="small"
                                                />
                                            </TableCell>

                                            <TableCell>
                                                {item.url_bukti ? (
                                                    <Button
                                                        size="small"
                                                        component="a"
                                                        href={item.url_bukti}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        endIcon={
                                                            <OpenInNewIcon />
                                                        }
                                                    >
                                                        Lihat
                                                    </Button>
                                                ) : (
                                                    "-"
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </CardContent>
            </Card>

            {/* POPUP INFORMASI REKENING */}
            <Dialog
                open={openRekening}
                onClose={() => setOpenRekening(false)}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle fontWeight="bold">
                    Informasi Pembayaran Uang Fasilitas Asrama
                </DialogTitle>

                <DialogContent>
                    <Alert severity="info" sx={{ mb: 2 }}>
                        Silakan transfer sesuai nominal tagihan ke rekening
                        berikut.
                    </Alert>

                    <Paper
                        variant="outlined"
                        sx={{
                            p: 2,
                            borderRadius: 2,
                            bgcolor: "#F0FDF4",
                        }}
                    >
                        <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                        >
                            <AccountBalanceIcon color="success" />

                            <Typography fontWeight="bold">
                                {NAMA_BANK}
                            </Typography>
                        </Stack>

                        <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ mt: 2 }}
                        >
                            Nomor Rekening
                        </Typography>

                        <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                            spacing={1}
                        >
                            <Typography
                                variant="h6"
                                fontWeight="bold"
                            >
                                {NOMOR_REKENING}
                            </Typography>

                            <Button
                                size="small"
                                onClick={salinRekening}
                                startIcon={<ContentCopyIcon />}
                            >
                                Salin
                            </Button>
                        </Stack>

                        <Divider sx={{ my: 2 }} />

                        <Typography
                            variant="body2"
                            color="text.secondary"
                        >
                            Atas Nama
                        </Typography>

                        <Typography fontWeight="bold">
                            {ATAS_NAMA}
                        </Typography>

                        <Divider sx={{ my: 2 }} />

                        <Typography
                            variant="body2"
                            color="text.secondary"
                        >
                            Nominal Transfer
                        </Typography>

                        <Typography
                            variant="h6"
                            fontWeight="bold"
                            color="#047857"
                        >
                            {formatRupiah(tagihan?.jumlah)}
                        </Typography>
                    </Paper>

                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 2 }}
                    >
                        Setelah transfer, tutup popup ini lalu upload bukti
                        pembayaran pada halaman Uang Fasilitas Asrama dan Pembayaran.
                    </Typography>
                </DialogContent>

                <DialogActions sx={{ p: 2 }}>
                    <Button
                        onClick={() => setOpenRekening(false)}
                        variant="contained"
                        sx={{ bgcolor: "#047857" }}
                    >
                        Mengerti
                    </Button>
                </DialogActions>
            </Dialog>

            {/* NOTIFIKASI */}
            <Snackbar
                open={openPesan}
                autoHideDuration={4000}
                onClose={() => setOpenPesan(false)}
                anchorOrigin={{
                    vertical: "bottom",
                    horizontal: "center",
                }}
            >
                <Alert
                    onClose={() => setOpenPesan(false)}
                    severity={jenisPesan}
                    variant="filled"
                >
                    {pesan}
                </Alert>
            </Snackbar>
        </Box>
    );
}
