"use client";

import { Navbar } from "../../../components/Navbar";
import { SongCard } from "../../../components/SongCard";
import { TapestryBadge } from "../../../components/TapestryBadge";
import { useParams } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";

// Mock profile data (replace with API call)
function getMockProfile(wallet: string) {
    return {
        username: "artistname",
        bio: "Multi-genre producer. Building on-chain. 🎵 Verified on Tapestry.",
        imageUrl: null,
        followers: 248,
        following: 64,
        wallet,
        tapestryUsername: "artistname",
    };
}

const MOCK_SONGS = [
    { id: "s1", title: "Neon Pulse", ownerWallet: "3xMpQk9bZ1AA", contributorCount: 3, status: "FINALIZED" as const },
    { id: "s4", title: "Glass Echo", ownerWallet: "3xMpQk9bZ1AA", contributorCount: 1, status: "FINALIZED" as const },
];

function AvatarCircle({ wallet, size = 72 }: { wallet: string; size?: number }) {
    const hue = wallet.charCodeAt(0) % 360;
    return (
        <div
            style={{
                width: size,
                height: size,
                borderRadius: "50%",
                background: `linear-gradient(135deg, hsl(${hue},70%,40%), hsl(${(hue + 80) % 360},80%,60%))`,
                border: "2px solid rgba(255,255,255,0.12)",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: size / 3,
            }}
        >
            🎵
        </div>
    );
}

export default function ProfilePage() {
    const params = useParams();
    const wallet = (params?.wallet as string) ?? "";
    const { user } = usePrivy();
    const profile = getMockProfile(wallet);
    const isSelf =
        user?.linkedAccounts?.find((a) => a.type === "wallet")?.address ===
        wallet;

    return (
        <>
            <Navbar />
            <main style={{ paddingTop: 100, minHeight: "100vh" }}>
                <div className="container" style={{ maxWidth: 900 }}>
                    {/* Profile card */}
                    <div
                        className="glass"
                        style={{ padding: "40px 40px 32px", marginBottom: 40 }}
                    >
                        <div style={{ display: "flex", gap: 32, alignItems: "center", flexWrap: "wrap" }}>
                            {/* Avatar */}
                            <div
                                style={{
                                    width: 110,
                                    height: 110,
                                    borderRadius: "50%",
                                    background: "#f4f4f5",
                                    border: "1px solid var(--border)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                }}
                            >
                                <svg width="56" height="56" viewBox="0 0 24 24" fill="#374151">
                                    <path d="M12 2C9.243 2 7 4.243 7 7C7 9.757 9.243 12 12 12C14.757 12 17 9.757 17 7C17 4.243 14.757 2 12 2ZM12 14C8.686 14 2 15.657 2 19V22H22V19C22 15.657 15.314 14 12 14Z" />
                                </svg>
                            </div>

                            <div style={{ flex: 1, minWidth: 260 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
                                    <h1 style={{ fontFamily: "var(--font-display)", fontSize: "1.6rem", fontWeight: 800, color: "var(--text)" }}>
                                        @{profile.username}
                                    </h1>
                                    <TapestryBadge username={profile.tapestryUsername} />
                                </div>

                                <p style={{ color: "var(--muted)", fontSize: "0.95rem", lineHeight: 1.5, marginBottom: 20 }}>
                                    {profile.bio}
                                </p>

                                {/* Stats */}
                                <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap", marginBottom: 28 }}>
                                    {[
                                        { label: "Followers", value: profile.followers },
                                        { label: "Following", value: profile.following },
                                        { label: "Songs", value: MOCK_SONGS.length },
                                    ].map((s, i) => (
                                        <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 24 }}>
                                            <div>
                                                <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.2rem", color: "var(--text)" }}>
                                                    {s.value}
                                                </div>
                                                <div style={{ color: "var(--muted)", fontSize: "0.8rem", marginTop: 2 }}>{s.label}</div>
                                            </div>
                                            {i < 2 && (
                                                <div style={{ width: 1, height: 28, background: "var(--border)" }} />
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {/* Divider & Actions */}
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 16,
                                        paddingTop: 24,
                                        borderTop: "1px solid var(--border)",
                                        background: "linear-gradient(to bottom, transparent, rgba(249,250,251,0.5))",
                                        margin: "0 -40px -32px",
                                        paddingLeft: 40,
                                        paddingRight: 40,
                                        paddingBottom: 24,
                                        borderBottomLeftRadius: "var(--radius-lg)",
                                        borderBottomRightRadius: "var(--radius-lg)"
                                    }}
                                >
                                    {isSelf ? (
                                        <button className="btn btn-primary" style={{ padding: "8px 24px" }}>
                                            Edit Profile
                                        </button>
                                    ) : (
                                        <button className="btn btn-primary" style={{ padding: "8px 24px" }}>
                                            Follow on Tapestry
                                        </button>
                                    )}
                                    <span style={{ fontSize: "0.85rem", color: "var(--muted)", fontFamily: "monospace" }}>
                                        {wallet.slice(0, 6)}…{wallet.slice(-6)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Songs */}
                    <h2
                        style={{
                            fontFamily: "var(--font-display)",
                            fontSize: "1.3rem",
                            marginBottom: 24,
                            color: "rgba(255,255,255,0.7)",
                        }}
                    >
                        Songs
                    </h2>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                            gap: 20,
                            paddingBottom: 80,
                        }}
                    >
                        {MOCK_SONGS.map((s) => (
                            <SongCard
                                key={s.id}
                                {...s}
                                ownerWallet={wallet}
                                ownerName={profile.username}
                                tapestryUsername={profile.tapestryUsername}
                            />
                        ))}
                    </div>
                </div>
            </main>
        </>
    );
}
