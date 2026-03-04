import Link from "next/link";
import { TapestryBadge } from "./TapestryBadge";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";

interface SongCardProps {
    id: string;
    title: string;
    ownerWallet: string;
    ownerName?: string;
    tapestryUsername?: string;
    contributorCount: number;
    status: "DRAFT" | "FINALIZATION_PENDING" | "FINALIZED";
    coverColor?: string;
}

const STATUS_MAP = {
    DRAFT: { label: "DRAFT", fg: "#6b7280", bg: "rgba(0,0,0,0.4)" },
    FINALIZATION_PENDING: { label: "PENDING", fg: "#facc15", bg: "rgba(0,0,0,0.5)" },
    FINALIZED: { label: "ON-CHAIN", fg: "#111827", bg: "rgba(255,255,255,0.6)" },
} as const;

function coverGradient(id: string) {
    const hue = (id.charCodeAt(0) + id.charCodeAt(id.length - 1)) % 360;
    return `linear-gradient(135deg, hsl(${hue},70%,55%), hsl(${(hue + 40) % 360},80%,65%))`;
}

export function SongCard({
    id,
    title,
    ownerWallet,
    ownerName,
    tapestryUsername,
    contributorCount,
    status,
}: SongCardProps) {
    const statusInfo = STATUS_MAP[status];
    const router = useRouter();

    return (
        <div style={{ textDecoration: "none", display: "block" }}>
            <article
                className="glass"
                onClick={() => router.push(`/songs/${id}`)}
                style={{
                    overflow: "hidden",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    position: "relative",
                    background: "var(--surface)",
                }}
            >
                {/* ── Top Cover (Dark + Waveform) ── */}
                <div
                    style={{
                        height: 160,
                        backgroundColor: "#111827",
                        position: "relative",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                    }}
                >
                    {/* Wavy bottom border (decorative) */}
                    <svg
                        width="100%"
                        height="40"
                        viewBox="0 0 1440 100"
                        preserveAspectRatio="none"
                        style={{ position: "absolute", bottom: 0, left: 0, fill: "var(--surface)", zIndex: 2 }}
                    >
                        <path d="M0,50 C320,120 420,0 720,50 C1020,100 1120,-20 1440,50 L1440,100 L0,100 Z" opacity="0.5" />
                        <path d="M0,70 C280,-10 400,100 720,70 C1040,40 1160,120 1440,70 L1440,100 L0,100 Z" opacity="0.3" />
                        <path d="M0,90 C300,130 400,30 720,80 C1040,130 1140,20 1440,90 L1440,100 L0,100 Z" />
                    </svg>

                    {/* Fake waveform bars */}
                    <div style={{ position: "absolute", display: "flex", gap: 4, width: "100%", justifyContent: "center", alignItems: "center", opacity: 0.6 }}>
                        {Array.from({ length: 40 }).map((_, i) => (
                            <div
                                key={i}
                                style={{
                                    width: 3,
                                    borderRadius: 3,
                                    backgroundColor: "#fff",
                                    height: 10 + ((i * 17 + 7) % 40),
                                }}
                            />
                        ))}
                    </div>

                    {/* Center Icon Block */}
                    <div
                        style={{
                            width: 64,
                            height: 64,
                            background: "linear-gradient(135deg, #f43f5e, #fb7185)",
                            borderRadius: "var(--radius-lg)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 1,
                            boxShadow: "0 8px 24px rgba(244,63,94,0.3)",
                        }}
                    >
                        <svg width="34" height="34" viewBox="0 0 24 24" fill="white">
                            <path d="M21 3v11c0 2.21-1.79 4-4 4s-4-1.79-4-4 1.79-4 4-4c.34 0 .67.04 1 .12V7h-7v7c0 2.21-1.79 4-4 4s-4-1.79-4-4 1.79-4 4-4c.34 0 .67.04 1 .12V3h12z" />
                        </svg>
                    </div>

                    {/* Status badge top-right */}
                    <span
                        style={{
                            position: "absolute",
                            top: 14,
                            right: 14,
                            background: statusInfo.bg,
                            color: statusInfo.fg,
                            padding: "4px 12px",
                            borderRadius: "var(--radius-full)",
                            fontSize: "var(--text-xs)",
                            fontWeight: 700,
                            letterSpacing: "0.06em",
                            backdropFilter: "blur(8px)",
                            zIndex: 3,
                        }}
                    >
                        {statusInfo.label}
                    </span>
                </div>

                {/* ── Card Body (Clean Light Theme) ── */}
                <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14, zIndex: 10 }}>
                    <h3
                        className="truncate"
                        style={{ fontSize: "var(--text-xl)", fontFamily: "var(--font-body)", fontWeight: 600, letterSpacing: "-0.01em", color: "var(--text)" }}
                    >
                        {title}
                    </h3>

                    {/* Owner Row */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                        <Link
                            href={`/profile/${ownerWallet}`}
                            onClick={(e) => {
                                e.stopPropagation();
                            }}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                textDecoration: "none",
                                cursor: "pointer",
                            }}
                        >
                            <div
                                style={{
                                    width: 18,
                                    height: 18,
                                    borderRadius: "50%",
                                    background: coverGradient(ownerWallet),
                                    flexShrink: 0,
                                }}
                            />
                            <span
                                className="truncate"
                                style={{ fontSize: "var(--text-sm)", color: "var(--muted)", fontWeight: 500, transition: "color 0.2s" }}
                                onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text)")}
                                onMouseLeave={(e) => (e.currentTarget.style.color = "var(--muted)")}
                            >
                                {ownerName ?? `${ownerWallet.slice(0, 4)}…${ownerWallet.slice(-4)}`}
                            </span>
                        </Link>
                        {tapestryUsername && (
                            <TapestryBadge username={tapestryUsername} size="sm" showLabel={false} />
                        )}
                    </div>

                    {/* Footer Row */}
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            paddingTop: 16,
                            marginTop: 4,
                            borderTop: "1px solid var(--border)",
                        }}
                    >
                        <span style={{ fontSize: "var(--text-sm)", color: "var(--muted)", whiteSpace: "nowrap" }}>
                            {contributorCount} contributor{contributorCount !== 1 ? "s" : ""}
                        </span>
                        <div
                            style={{
                                background: "#374151",
                                color: "#ffffff",
                                padding: "5px 12px",
                                borderRadius: "var(--radius-full)",
                                fontSize: "var(--text-xs)",
                                fontWeight: 600,
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                                whiteSpace: "nowrap",
                                flexShrink: 0,
                                transition: "background 0.2s",
                            }}
                        >
                            View Details <ArrowRight size={14} />
                        </div>
                    </div>
                </div>
            </article>
        </div>
    );
}

