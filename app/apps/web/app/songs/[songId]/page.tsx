"use client";

import { Navbar } from "../../../components/Navbar";
import { TapestryBadge } from "../../../components/TapestryBadge";
import { useParams } from "next/navigation";
import { useState } from "react";

// Mock data — replace with real API call
const MOCK_SONG = {
    id: "s1",
    title: "Neon Pulse",
    description: "A journey through synthwave and dreams. 3 contributors, locked forever on Solana.",
    status: "FINALIZED" as const,
    onChainTxId: "5xJ3mKLpZ9wQ2nBvR7xA8cDfGhT1yNpW4eLmQs6oVtUe3jKaP8bC2rSdFgHiXz",
    metadataHash: "a1b2c3d4e5f6...",
    contributors: [
        { wallet: "3xMpQk9bZ1AA", name: "Aria Nova", tapestryUsername: "arianLunar", shares: 6000, role: "VOCALIST" },
        { wallet: "7zQpXKr2YBBC", name: "Dex Harmon", tapestryUsername: "dexbeats", shares: 3000, role: "PRODUCER" },
        { wallet: "9wLmRt4zNXXD", name: "Coda", tapestryUsername: "codamusic", shares: 1000, role: "ENGINEER" },
    ],
};

const STATUS_COLORS = {
    DRAFT: { bg: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.45)" },
    FINALIZATION_PENDING: { bg: "rgba(250,204,21,0.15)", color: "#facc15" },
    FINALIZED: { bg: "rgba(34,197,94,0.15)", color: "#4ade80" },
};

function SharesBar({ contributors }: { contributors: typeof MOCK_SONG.contributors }) {
    const COLORS = ["#7c3aed", "#c026d3", "#facc15", "#ec4899", "#06b6d4"];
    return (
        <div>
            {/* Segmented bar */}
            <div
                style={{
                    height: 10,
                    borderRadius: 100,
                    overflow: "hidden",
                    display: "flex",
                    marginBottom: 20,
                }}
            >
                {contributors.map((c, i) => (
                    <div
                        key={c.wallet}
                        style={{
                            flex: c.shares,
                            background: COLORS[i % COLORS.length],
                            transition: "flex 0.4s",
                        }}
                    />
                ))}
            </div>
            {/* Legend */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {contributors.map((c, i) => (
                    <div
                        key={c.wallet}
                        style={{ display: "flex", alignItems: "center", gap: 10 }}
                    >
                        <div
                            style={{
                                width: 10,
                                height: 10,
                                borderRadius: 3,
                                background: COLORS[i % COLORS.length],
                                flexShrink: 0,
                            }}
                        />
                        <div style={{ flex: 1 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{c.name}</span>
                                <TapestryBadge username={c.tapestryUsername} size="sm" showLabel={false} />
                                <span
                                    className="badge badge-muted"
                                    style={{ fontSize: "0.65rem" }}
                                >
                                    {c.role}
                                </span>
                            </div>
                            <span style={{ fontSize: "0.75rem", color: "var(--muted)", fontFamily: "monospace" }}>
                                {c.wallet.slice(0, 6)}…{c.wallet.slice(-4)}
                            </span>
                        </div>
                        <span
                            style={{
                                fontFamily: "var(--font-display)",
                                fontWeight: 700,
                                color: COLORS[i % COLORS.length],
                                fontSize: "1rem",
                            }}
                        >
                            {(c.shares / 100).toFixed(0)}%
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function SongDashboard() {
    const params = useParams();
    const songId = params?.songId as string;
    const song = { ...MOCK_SONG, id: songId };

    const statusStyle = STATUS_COLORS[song.status];
    const [finalizing, setFinalizing] = useState(false);

    async function handleFinalize() {
        setFinalizing(true);
        // TODO: call POST /api/v1/songs/:id/finalize → get base64 TX → privy signs → confirm
        setTimeout(() => setFinalizing(false), 2000);
    }

    return (
        <>
            <Navbar />
            <main style={{ paddingTop: 100, minHeight: "100vh", paddingBottom: 80 }}>
                <div className="container" style={{ maxWidth: 860 }}>

                    {/* Header */}
                    <div style={{ marginBottom: 36 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
                            <h1
                                style={{
                                    fontFamily: "var(--font-display)",
                                    fontSize: "clamp(1.8rem, 4vw, 2.8rem)",
                                    fontWeight: 800,
                                }}
                            >
                                {song.title}
                            </h1>
                            <span
                                style={{
                                    ...statusStyle,
                                    padding: "4px 12px",
                                    borderRadius: 100,
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                    letterSpacing: "0.04em",
                                    textTransform: "uppercase",
                                }}
                            >
                                {song.status.replace("_", " ")}
                            </span>
                        </div>
                        <p style={{ color: "var(--muted)", lineHeight: 1.6 }}>{song.description}</p>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                        {/* Left: splits */}
                        <div className="glass" style={{ padding: 28 }}>
                            <h2
                                style={{
                                    fontFamily: "var(--font-display)",
                                    fontSize: "1.05rem",
                                    marginBottom: 24,
                                    color: "rgba(255,255,255,0.7)",
                                }}
                            >
                                Royalty Splits
                            </h2>
                            <SharesBar contributors={song.contributors} />
                        </div>

                        {/* Right: on-chain info + actions */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                            {/* On-chain status */}
                            <div className="glass" style={{ padding: 28 }}>
                                <h2
                                    style={{
                                        fontFamily: "var(--font-display)",
                                        fontSize: "1.05rem",
                                        marginBottom: 18,
                                        color: "rgba(255,255,255,0.7)",
                                    }}
                                >
                                    On-Chain Record
                                </h2>
                                {song.onChainTxId ? (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                        <div>
                                            <div style={{ fontSize: "0.72rem", color: "var(--muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                                TX Signature
                                            </div>
                                            <span
                                                style={{
                                                    fontFamily: "monospace",
                                                    fontSize: "0.72rem",
                                                    color: "#4ade80",
                                                    wordBreak: "break-all",
                                                }}
                                            >
                                                {song.onChainTxId.slice(0, 24)}…
                                            </span>
                                        </div>
                                        <div>
                                            <div style={{ fontSize: "0.72rem", color: "var(--muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                                Metadata Hash
                                            </div>
                                            <span
                                                style={{
                                                    fontFamily: "monospace",
                                                    fontSize: "0.72rem",
                                                    color: "rgba(255,255,255,0.45)",
                                                }}
                                            >
                                                {song.metadataHash}
                                            </span>
                                        </div>
                                        <a
                                            href={`https://solscan.io/tx/${song.onChainTxId}?cluster=devnet`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn btn-ghost"
                                            style={{ fontSize: "0.82rem", marginTop: 8, textAlign: "center" }}
                                        >
                                            View on Solscan ↗
                                        </a>
                                    </div>
                                ) : (
                                    <div>
                                        <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: 16 }}>
                                            Finalize this song on Solana to lock splits permanently.
                                        </p>
                                        <button
                                            className="btn btn-primary"
                                            onClick={handleFinalize}
                                            disabled={finalizing}
                                            style={{ width: "100%", justifyContent: "center" }}
                                        >
                                            {finalizing ? "Building TX…" : "⚡ Finalize On-Chain"}
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Quick stats */}
                            <div className="glass" style={{ padding: 24 }}>
                                <div
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "1fr 1fr",
                                        gap: 16,
                                    }}
                                >
                                    {[
                                        { label: "Contributors", value: song.contributors.length },
                                        { label: "Total Shares", value: "100%" },
                                    ].map((s) => (
                                        <div key={s.label}>
                                            <div style={{ fontSize: "0.72rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
                                                {s.label}
                                            </div>
                                            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "1.4rem" }}>
                                                {s.value}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </>
    );
}
