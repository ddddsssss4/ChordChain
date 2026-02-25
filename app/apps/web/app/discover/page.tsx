"use client";

import { Navbar } from "../../components/Navbar";
import { SongCard } from "../../components/SongCard";
import { Songs, TapestryProfiles } from "../../lib/api";
import { useEffect, useState, useCallback } from "react";
import { Music } from "lucide-react";

const FILTERS = ["All", "Finalized", "Draft"] as const;
type Filter = (typeof FILTERS)[number];

interface Song {
    id: string;
    title: string;
    description?: string;
    status: "DRAFT" | "FINALIZATION_PENDING" | "FINALIZED";
    ownerId: string;
    owner?: { walletAddress: string; username?: string };
    splits: { shares: number }[];
}

interface OwnerInfo {
    username?: string;
    tapestryUsername?: string;
}

export default function DiscoverPage() {
    const [activeFilter, setActiveFilter] = useState<Filter>("All");
    const [songs, setSongs] = useState<Song[]>([]);
    const [loading, setLoading] = useState(true);
    const [ownerMap, setOwnerMap] = useState<Record<string, OwnerInfo>>({});

    const loadSongs = useCallback(async () => {
        setLoading(true);
        try {
            const res = await Songs.list();
            setSongs(res.data ?? []);

            // Fetch Tapestry profiles for all unique owners
            const ownerIds = [...new Set((res.data ?? []).map((s: Song) => s.owner?.walletAddress || s.ownerId))];
            const profiles: Record<string, OwnerInfo> = {};

            await Promise.allSettled(
                ownerIds.map(async (wallet) => {
                    try {
                        const pRes = await TapestryProfiles.getByWallet(wallet);
                        const p = pRes.data?.profile;
                        if (p) {
                            profiles[wallet] = {
                                username: p.username,
                                tapestryUsername: p.username,
                            };
                        }
                    } catch {
                        // No Tapestry profile — fine
                    }
                })
            );

            setOwnerMap(profiles);
        } catch {
            setSongs([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadSongs();
    }, [loadSongs]);

    const filtered = songs.filter((s) => {
        if (activeFilter === "All") return true;
        if (activeFilter === "Finalized") return s.status === "FINALIZED";
        if (activeFilter === "Draft") return s.status === "DRAFT" || s.status === "FINALIZATION_PENDING";
        return true;
    });

    return (
        <>
            <Navbar />
            <main style={{ paddingTop: 100, minHeight: "100vh" }}>
                <div className="container">
                    {/* Page header */}
                    <div style={{ marginBottom: 48 }}>
                        <h1
                            style={{
                                fontFamily: "var(--font-display)",
                                fontSize: "clamp(2rem, 5vw, 3.2rem)",
                                fontWeight: 800,
                                marginBottom: 12,
                            }}
                        >
                            Discover <span className="gradient-text">Songs</span>
                        </h1>
                        <p style={{ color: "var(--muted)", fontSize: "1rem", maxWidth: 480 }}>
                            Explore collaborations from artists around the world. Verified
                            identities powered by Tapestry.
                        </p>
                    </div>

                    {/* Filters */}
                    <div style={{ display: "flex", gap: 8, marginBottom: 36, flexWrap: "wrap" }}>
                        {FILTERS.map((f) => (
                            <button
                                key={f}
                                onClick={() => setActiveFilter(f)}
                                style={{
                                    padding: "8px 20px",
                                    borderRadius: 100,
                                    border: "1px solid",
                                    fontSize: "0.85rem",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    transition: "all 0.2s",
                                    background:
                                        activeFilter === f
                                            ? "linear-gradient(135deg, #7c3aed, #c026d3)"
                                            : "var(--surface)",
                                    borderColor:
                                        activeFilter === f ? "transparent" : "var(--border)",
                                    color: activeFilter === f ? "#fff" : "var(--text)",
                                }}
                            >
                                {f}
                            </button>
                        ))}
                        <span style={{ marginLeft: "auto", color: "var(--muted)", fontSize: "0.85rem", alignSelf: "center" }}>
                            {filtered.length} song{filtered.length !== 1 ? "s" : ""}
                        </span>
                    </div>

                    {/* Song grid */}
                    {loading ? (
                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))",
                                gap: 22,
                                paddingBottom: 80,
                            }}
                        >
                            {[1, 2, 3, 4, 5, 6].map((i) => (
                                <div key={i} className="skeleton" style={{ height: 280, borderRadius: 20 }} />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div
                            className="glass"
                            style={{ padding: "56px 40px", textAlign: "center" }}
                        >
                            <div style={{ marginBottom: 16 }}><Music size={40} color="var(--muted)" strokeWidth={1.5} /></div>
                            <h3 style={{ fontFamily: "var(--font-display)", marginBottom: 8 }}>No songs found</h3>
                            <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                                {activeFilter !== "All"
                                    ? `No ${activeFilter.toLowerCase()} songs yet. Try a different filter.`
                                    : "Be the first to create a song!"}
                            </p>
                        </div>
                    ) : (
                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))",
                                gap: 22,
                                paddingBottom: 80,
                            }}
                        >
                            {filtered.map((s) => {
                                const walletAddr = s.owner?.walletAddress || s.ownerId;
                                const info = ownerMap[walletAddr];
                                return (
                                    <SongCard
                                        key={s.id}
                                        id={s.id}
                                        title={s.title}
                                        ownerWallet={walletAddr}
                                        ownerName={info?.username}
                                        tapestryUsername={info?.tapestryUsername}
                                        contributorCount={s.splits?.length ?? 0}
                                        status={s.status}
                                    />
                                );
                            })}
                        </div>
                    )}
                </div>
            </main>
        </>
    );
}
