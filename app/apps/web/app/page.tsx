"use client";

import { Navbar } from "../components/Navbar";
import { SongCard } from "../components/SongCard";
import Link from "next/link";
import { Sparkles, Check, ShieldCheck, Users, Globe, Fingerprint } from "lucide-react";

// Mock songs for the landing discover preview
const FEATURED_SONGS = [
    {
        id: "song-alpha",
        title: "Neon Pulse",
        ownerWallet: "3xMpQk9bZ",
        ownerName: "Aria Nova",
        tapestryUsername: "arianLunar",
        contributorCount: 3,
        status: "FINALIZED" as const,
    },
    {
        id: "song-beta",
        title: "Midnight Protocol",
        ownerWallet: "7zQpXKr2Y",
        ownerName: "Dex Harmon",
        tapestryUsername: "dexbeats",
        contributorCount: 2,
        status: "FINALIZATION_PENDING" as const,
    },
    {
        id: "song-gamma",
        title: "Solar Drift",
        ownerWallet: "9wLmRt4zN",
        ownerName: "Vega",
        tapestryUsername: undefined,
        contributorCount: 4,
        status: "DRAFT" as const,
    },
];

const FEATURES = [
    {
        title: "Collaborate",
        desc: "Invite co-writers and producers. Track every revision, every contribution — all attributed on-chain.",
        accent: "#a855f7",
        bgImg: "/feature_collaborate.png",
    },
    {
        title: "Finalize On-Chain",
        desc: "Lock immutable royalty splits to Solana. Your Privy wallet signs — no server holds your keys.",
        accent: "#f472b6",
        bgImg: "/feature_finalize.png",
    },
    {
        title: "Earn Forever",
        desc: "Fans pay directly to the song. Revenue flows automatically to every contributor's wallet.",
        accent: "#facc15",
        bgImg: "/feature_earn.png",
    },
];

export default function LandingPage() {
    return (
        <div className="dark-context">
            <div className="web3-gradient-bg" />
            <Navbar />

            {/* ── Hero ─────────────────────────────────────────── */}
            <section
                style={{
                    minHeight: "100vh",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    padding: "120px 24px 80px",
                    position: "relative",
                }}
            >
                {/* Radial glow behind hero text */}
                <div
                    style={{
                        position: "absolute",
                        top: "30%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        width: 600,
                        height: 400,
                        background:
                            "radial-gradient(ellipse, rgba(124,58,237,0.25) 0%, transparent 70%)",
                        pointerEvents: "none",
                    }}
                />

                <div style={{ position: "relative", maxWidth: 760 }}>
                    <span
                        className="badge badge-violet"
                        style={{ marginBottom: 24, display: "inline-flex", alignItems: "center", gap: 6 }}
                    >
                        <Sparkles size={14} /> Solana · Powered by Tapestry
                    </span>

                    <h1
                        style={{
                            fontSize: "clamp(2.8rem, 7vw, 5.5rem)",
                            fontFamily: "var(--font-display)",
                            fontWeight: 800,
                            lineHeight: 1.05,
                            letterSpacing: "-0.04em",
                            marginBottom: 28,
                        }}
                    >
                        Your Music.
                        <br />
                        <span className="gradient-text">Your Royalties.</span>
                        <br />
                        On-Chain.
                    </h1>

                    <p
                        style={{
                            fontSize: "1.15rem",
                            color: "rgba(255,255,255,0.55)",
                            lineHeight: 1.65,
                            maxWidth: 560,
                            margin: "0 auto 42px",
                        }}
                    >
                        Collaborate with artists worldwide. Finalize immutable revenue
                        splits on Solana. Earn royalties the moment fans pay — no
                        middlemen, no guessing.
                    </p>

                    <div
                        style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}
                    >
                        <Link href="/discover" className="btn btn-yellow" style={{ fontSize: "1rem", padding: "13px 30px" }}>
                            Explore Songs
                        </Link>
                        <Link href="/dashboard" className="btn btn-ghost" style={{ fontSize: "1rem", padding: "13px 30px" }}>
                            Start Collaborating
                        </Link>
                    </div>
                </div>

                {/* Scroll hint */}
                <div
                    style={{
                        position: "absolute",
                        bottom: 36,
                        left: "50%",
                        transform: "translateX(-50%)",
                        color: "rgba(255,255,255,0.3)",
                        fontSize: "0.78rem",
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 8,
                    }}
                >
                    scroll
                    <div
                        style={{
                            width: 1,
                            height: 36,
                            background: "linear-gradient(to bottom, rgba(255,255,255,0.3), transparent)",
                        }}
                    />
                </div>
            </section>

            {/* ── Features ──────────────────────────────────────── */}
            <section style={{ padding: "80px 24px", maxWidth: 1100, margin: "0 auto" }}>
                <h2
                    style={{
                        textAlign: "center",
                        fontSize: "clamp(1.8rem, 4vw, 2.8rem)",
                        marginBottom: 60,
                        fontFamily: "var(--font-display)",
                    }}
                >
                    How it <span className="gradient-text">works</span>
                </h2>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                        gap: 24,
                    }}
                >
                    {FEATURES.map((f, i) => (
                        <div
                            key={i}
                            style={{
                                position: "relative",
                                height: 320,
                                borderRadius: 12,
                                overflow: "hidden",
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "flex-end",
                                padding: "28px",
                                border: "3px solid #1e293b",
                                boxShadow: "0 12px 30px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.1)",
                                backgroundImage: `url(${f.bgImg})`,
                                backgroundSize: "cover",
                                backgroundPosition: "center",
                                transition: "transform 0.2s ease, box-shadow 0.2s ease",
                                cursor: "default",
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.transform = "translateY(-4px)";
                                e.currentTarget.style.boxShadow = "0 18px 40px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.2)";
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.transform = "none";
                                e.currentTarget.style.boxShadow = "0 12px 30px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.1)";
                            }}
                        >
                            {/* Dark gradient overlay at bottom for text readability */}
                            <div
                                style={{
                                    position: "absolute",
                                    bottom: 0,
                                    left: 0,
                                    right: 0,
                                    height: "70%",
                                    background: "linear-gradient(to top, rgba(15,23,42,0.98) 10%, rgba(15,23,42,0.5) 60%, transparent)",
                                    pointerEvents: "none"
                                }}
                            />

                            <div style={{ position: "relative", zIndex: 10 }}>
                                <h3
                                    style={{
                                        fontFamily: "var(--font-display)",
                                        fontSize: "1.45rem",
                                        fontWeight: 900,
                                        letterSpacing: "-0.02em",
                                        marginBottom: 10,
                                        color: f.accent,
                                        textShadow: "2px 2px 0px rgba(0,0,0,0.9)",
                                    }}
                                >
                                    {String(i + 1).padStart(2, "0")} · {f.title}
                                </h3>
                                <p style={{
                                    color: "rgba(255,255,255,0.95)",
                                    lineHeight: 1.55,
                                    fontSize: "0.95rem",
                                    fontWeight: 500,
                                    textShadow: "1px 1px 3px rgba(0,0,0,0.9)"
                                }}>
                                    {f.desc}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── Tapestry Trust Section ─────────────────────────── */}
            <section
                style={{
                    padding: "80px 24px",
                    maxWidth: 900,
                    margin: "0 auto",
                    textAlign: "center",
                }}
            >
                <div
                    className="glass"
                    style={{
                        padding: "56px 48px",
                        background:
                            "linear-gradient(135deg, rgba(124,58,237,0.08), rgba(192,38,211,0.05))",
                        borderColor: "rgba(124,58,237,0.2)",
                    }}
                >
                    <span className="badge badge-violet" style={{ marginBottom: 20, display: "inline-flex" }}>
                        Tapestry Identity Layer
                    </span>
                    <h2
                        style={{
                            fontSize: "clamp(1.6rem, 3.5vw, 2.4rem)",
                            fontFamily: "var(--font-display)",
                            marginBottom: 16,
                        }}
                    >
                        Trusted identities,
                        <br />
                        <span className="gradient-text">across every Web3 app</span>
                    </h2>
                    <p
                        style={{
                            color: "rgba(255,255,255,0.5)",
                            lineHeight: 1.7,
                            maxWidth: 520,
                            margin: "0 auto 32px",
                        }}
                    >
                        ChordChain uses Tapestry's social graph to verify artists. When
                        you connect your wallet, your on-chain identity travels with you —
                        so collaborators can trust who they&apos;re working with.
                    </p>
                    <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                        <span className="badge badge-violet" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><ShieldCheck size={13} /> Verified profiles</span>
                        <span className="badge badge-violet" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Users size={13} /> Cross-app follows</span>
                        <span className="badge badge-violet" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Globe size={13} /> Social graph</span>
                        <span className="badge badge-violet" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Fingerprint size={13} /> Trust signals</span>
                    </div>
                </div>
            </section>

            {/* ── Discover Preview ───────────────────────────────── */}
            <section style={{ padding: "40px 24px 100px", maxWidth: 1100, margin: "0 auto" }}>
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 32,
                        flexWrap: "wrap",
                        gap: 16,
                    }}
                >
                    <h2 style={{ fontFamily: "var(--font-display)", fontSize: "1.8rem" }}>
                        Recent Songs
                    </h2>
                    <Link href="/discover" className="btn btn-ghost">
                        View all →
                    </Link>
                </div>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                        gap: 20,
                    }}
                >
                    {FEATURED_SONGS.map((s) => (
                        <SongCard key={s.id} {...s} />
                    ))}
                </div>
            </section>

            {/* ── Footer ─────────────────────────────────────────── */}
            <footer
                style={{
                    borderTop: "1px solid var(--border)",
                    padding: "32px 24px",
                    textAlign: "center",
                    color: "rgba(255,255,255,0.3)",
                    fontSize: "0.82rem",
                }}
            >
                <div
                    style={{
                        maxWidth: 1100,
                        margin: "0 auto",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 12,
                    }}
                >
                    <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, color: "rgba(255,255,255,0.5)" }}>
                        ChordChain
                    </span>
                    <span>Built on Solana · Identities by Tapestry · Auth by Privy</span>
                    <span>© 2026</span>
                </div>
            </footer>
        </div>
    );
}
