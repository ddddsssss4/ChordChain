import Link from "next/link";
import { TapestryBadge } from "./TapestryBadge";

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
    DRAFT: { label: "Draft", cls: "badge-muted" },
    FINALIZATION_PENDING: { label: "Pending", cls: "badge-yellow" },
    FINALIZED: { label: "On-Chain", cls: "badge-green" },
} as const;

// Generate a deterministic gradient from the song id
function coverGradient(id: string) {
    const hue = (id.charCodeAt(0) + id.charCodeAt(id.length - 1)) % 360;
    return `linear-gradient(135deg, hsl(${hue},70%,35%), hsl(${(hue + 60) % 360},80%,55%))`;
}

export function SongCard({
    id,
    title,
    ownerWallet,
    ownerName,
    tapestryUsername,
    contributorCount,
    status,
    coverColor,
}: SongCardProps) {
    const statusInfo = STATUS_MAP[status];

    return (
        <Link href={`/songs/${id}`} style={{ textDecoration: "none", display: "block" }}>
            <article
                className="glass"
                style={{
                    overflow: "hidden",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                }}
            >
                {/* Cover art */}
                <div
                    style={{
                        height: 180,
                        background: coverColor ?? coverGradient(id),
                        position: "relative",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: "var(--radius-lg) var(--radius-lg) 0 0",
                        overflow: "hidden",
                    }}
                >
                    {/* Musical note icon */}
                    <svg width="52" height="52" viewBox="0 0 52 52" fill="none" opacity="0.3">
                        <path
                            d="M20 38V16l24-4v22"
                            stroke="white"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <circle cx="16" cy="38" r="4" fill="white" />
                        <circle cx="40" cy="34" r="4" fill="white" />
                    </svg>

                    {/* Status badge top-right */}
                    <span
                        className={`badge ${statusInfo.cls}`}
                        style={{ position: "absolute", top: 12, right: 12 }}
                    >
                        {statusInfo.label}
                    </span>
                </div>

                {/* Card body */}
                <div style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
                    <h3
                        className="truncate"
                        style={{ fontSize: "1rem", fontFamily: "var(--font-display)", fontWeight: 700 }}
                    >
                        {title}
                    </h3>

                    {/* Owner */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div
                            style={{
                                width: 24,
                                height: 24,
                                borderRadius: "50%",
                                background: coverGradient(ownerWallet),
                                flexShrink: 0,
                            }}
                        />
                        <span
                            className="truncate"
                            style={{ fontSize: "0.8rem", color: "var(--muted)" }}
                        >
                            {ownerName ??
                                `${ownerWallet.slice(0, 4)}…${ownerWallet.slice(-4)}`}
                        </span>
                        {tapestryUsername && (
                            <TapestryBadge username={tapestryUsername} size="sm" showLabel={false} />
                        )}
                    </div>

                    {/* Footer stats */}
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            paddingTop: 8,
                            borderTop: "1px solid var(--border)",
                            marginTop: 2,
                        }}
                    >
                        <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                            {contributorCount} contributor{contributorCount !== 1 ? "s" : ""}
                        </span>
                        <span
                            style={{
                                fontSize: "0.75rem",
                                color: "#7c3aed",
                                fontWeight: 600,
                            }}
                        >
                            View →
                        </span>
                    </div>
                </div>
            </article>
        </Link>
    );
}
