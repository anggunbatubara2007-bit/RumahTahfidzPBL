
import { useEffect, useState } from "react";

import {
    Avatar,
    Box,
    Card,
    CardContent,
    Chip,
    Divider,
    Grid,
    Typography,
    CircularProgress,
} from "@mui/material";

import PersonIcon from "@mui/icons-material/Person";
import BadgeIcon from "@mui/icons-material/Badge";
import GroupsIcon from "@mui/icons-material/Groups";
import SchoolIcon from "@mui/icons-material/School";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";

const API_URL = "http://localhost:5000";

export default function DashboardSantri() {
    const [profil, setProfil] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const ambilProfil = async () => {
            try {
                const token = localStorage.getItem("token");

                if (!token) {
                    throw new Error("Token login tidak ditemukan. Silakan login kembali.");
                }

                const response = await fetch(`${API_URL}/api/santri/profil`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });

                const hasil = await response.json();

                if (!response.ok) {
                    throw new Error(
                        hasil.message || "Gagal mengambil profil Santri."
                    );
                }

                setProfil(hasil.santri);
            } catch (err) {
                console.error("Gagal mengambil profil:", err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        ambilProfil();
    }, []);

    if (loading) {
        return (
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "center",
                    py: 8,
                }}
            >
                <CircularProgress color="success" />
            </Box>
        );
    }

    if (error || !profil) {
        return (
            <Box sx={{ p: 3 }}>
                <Typography color="error" fontWeight="bold">
                    {error || "Data profil Santri tidak tersedia."}
                </Typography>
            </Box>
        );
    }

    const nama = profil.nama || "-";
    const nis = profil.nis || "-";
    const kelompok = profil.kelompok || "-";
    const ustadz = profil.ustadz || "-";
    const status = profil.status || "-";

    const informasiProfil = [
        {
            label: "Nama Lengkap",
            value: nama,
            icon: PersonIcon,
        },
        {
            label: "Nomor Induk Santri",
            value: nis,
            icon: BadgeIcon,
        },
        {
            label: "Kelompok Tahfidz",
            value: kelompok,
            icon: GroupsIcon,
        },
        {
            label: "Ustadz Pembimbing",
            value: ustadz,
            icon: SchoolIcon,
        },
    ];

    return (
        <Box sx={{ pb: 4 }}>
            {/* HEADER */}
            <Box sx={{ mb: 3 }}>
                <Typography
                    variant="h4"
                    fontWeight="bold"
                    color="#064E3B"
                >
                    Dashboard Santri
                </Typography>

                <Typography color="text.secondary">
                    Selamat datang di Aplikasi Pengelolaan Pondok Tahfidz RSQ.
                </Typography>
            </Box>

            {/* KARTU SELAMAT DATANG */}
            <Card
                sx={{
                    mb: 3,
                    borderRadius: 3,
                    background: "linear-gradient(120deg, #064E3B, #047857)",
                    color: "white",
                }}
            >
                <CardContent sx={{ p: 3 }}>
                    <Box display="flex" alignItems="center" gap={2}>
                        <Avatar
                            sx={{
                                width: 75,
                                height: 75,
                                bgcolor: "white",
                                color: "#047857",
                            }}
                        >
                            <AccountCircleIcon sx={{ fontSize: 55 }} />
                        </Avatar>

                        <Box>
                            <Typography variant="body1">
                                Selamat datang,
                            </Typography>

                            <Typography variant="h5" fontWeight="bold">
                                {nama}
                            </Typography>

                            <Chip
                                label={`Santri ${status}`}
                                size="small"
                                sx={{
                                    mt: 1,
                                    bgcolor:
                                        status === "Aktif"
                                            ? "#D1FAE5"
                                            : "#FEE2E2",
                                    color:
                                        status === "Aktif"
                                            ? "#065F46"
                                            : "#991B1B",
                                    fontWeight: "bold",
                                }}
                            />
                        </Box>
                    </Box>
                </CardContent>
            </Card>

            {/* INFORMASI PROFIL */}
            <Typography
                variant="h6"
                fontWeight="bold"
                sx={{ mb: 2 }}
            >
                Informasi Profil Santri
            </Typography>

            <Card sx={{ borderRadius: 3 }}>
                <CardContent sx={{ p: 3 }}>
                    <Box
                        display="flex"
                        alignItems="center"
                        gap={1}
                        sx={{ mb: 2 }}
                    >
                        <PersonIcon color="success" />
                        <Typography fontWeight="bold">
                            Data Pribadi
                        </Typography>
                    </Box>

                    <Divider sx={{ mb: 3 }} />

                    <Grid container spacing={3}>
                        {informasiProfil.map((item, index) => {
                            const Icon = item.icon;

                            return (
                                <Grid
                                    item
                                    xs={12}
                                    sm={6}
                                    key={index}
                                >
                                    <Box
                                        display="flex"
                                        alignItems="center"
                                        gap={2}
                                        sx={{
                                            p: 2,
                                            border: "1px solid #E5E7EB",
                                            borderRadius: 2,
                                            height: "100%",
                                        }}
                                    >
                                        <Avatar
                                            sx={{
                                                bgcolor: "#D1FAE5",
                                                color: "#047857",
                                            }}
                                        >
                                            <Icon />
                                        </Avatar>

                                        <Box>
                                            <Typography
                                                variant="body2"
                                                color="text.secondary"
                                            >
                                                {item.label}
                                            </Typography>

                                            <Typography
                                                fontWeight="bold"
                                                sx={{ mt: 0.5 }}
                                            >
                                                {item.value}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Grid>
                            );
                        })}
                    </Grid>
                </CardContent>
            </Card>

            {/* INFORMASI TAMBAHAN */}
            <AlertBox />
        </Box>
    );
}

function AlertBox() {
    return (
        <Card
            sx={{
                mt: 3,
                borderRadius: 3,
                bgcolor: "#ECFDF5",
                border: "1px solid #A7F3D0",
            }}
        >
            <CardContent>
                <Typography fontWeight="bold" color="#065F46">
                    Informasi
                </Typography>

                <Typography
                    variant="body2"
                    color="#065F46"
                    sx={{ mt: 1 }}
                >
                    Gunakan menu Hafalan dan Target untuk melihat
                    perkembangan hafalan serta menu Uang Fasilitas Asrama dan Pembayaran
                    untuk melihat tagihan dan mengirim bukti pembayaran.
                </Typography>
            </CardContent>
        </Card>
    );
}
