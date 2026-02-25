"use client";

import { Navbar } from "../../components/Navbar";
import { SongCard } from "../../components/SongCard";
import { useState } from "react";

const FILTERS = ["All", "Finalized", "Draft"] as const;
type Filter = (typeof FILTERS)[number];

// Mock data — replace with real API fetch
const SONGS = [
    { id: "s1", title: "Neon Pulse", ownerWallet: "3xMpQk9bZ1AA", ownerName: "Aria Nova", tapestryUsername: "arianLunar", contributorCount: 3, status: "FINALIZED" as const },
    { id: "s2", title: "Midnight Protocol", ownerWallet: "7zQpXKr2YBBC", ownerName: "Dex Harmon", tapestryUsername: "dexbeats", contributorCount: 2, status: "FINALIZATION_PENDING" as const },
    { id: "s3", title: "Solar Drift", ownerWallet: "9wLmRt4zNXXD", ownerName: "Vega", tapestryUsername: undefined, contributorCount: 4, status: "DRAFT" as const },
    { id: "s4", title: "Glass Echo", ownerWallet: "2kLpMn8vZCCE", ownerName: "Lyra", tapestryUsername: "lyraxyz", contributorCount: 1, status: "FINALIZED" as const },
    { id: "s5", title: "Obsidian Wave", ownerWallet: "5hQzXt3mYDDF", ownerName: "Phantom Keys", tapestryUsername: "phantomkeys", contributorCount: 5, status: "DRAFT" as const },
    { id: "s6", title: "Crimson Fade", ownerWallet: "8jNpRs9wZEEG", ownerName: "Coda", tapestryUsername: "codamusic", contributorCount: 2, status: "FINALIZED" as const },
];

export default function DiscoverPage() {
    const [activeFilter, setActiveFilter] = useState<Filter>("All");

    const filtered = SONGS.filter((s) => {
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
                                    color: "#fff",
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
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))",
                            gap: 22,
                            paddingBottom: 80,
                        }}
                    >
                        {filtered.map((s) => (
                            <SongCard key={s.id} {...s} />
                        ))}
                    </div>
                </div>
            </main>
        </>
    );
}
