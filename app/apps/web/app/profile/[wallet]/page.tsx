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
                        <div style={{ display: "flex", gap: 28, alignItems: "flex-start", flexWrap: "wrap" }}>
                            <AvatarCircle wallet={wallet} size={88} />

                            <div style={{ flex: 1, minWidth: 240 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
                                    <h1 style={{ fontFamily: "var(--font-display)", fontSize: "1.6rem", fontWeight: 800 }}>
                                        @{profile.username}
                                    </h1>
                                    <TapestryBadge username={profile.tapestryUsername} />
                                </div>

                                <p style={{ color: "var(--muted)", lineHeight: 1.6, marginBottom: 20, maxWidth: 480 }}>
                                    {profile.bio}
                                </p>

                                {/* Stats */}
                                <div style={{ display: "flex", gap: 28, flexWrap: "wrap", marginBottom: 24 }}>
                                    {[
                                        { label: "Followers", value: profile.followers },
                                        { label: "Following", value: profile.following },
                                        { label: "Songs", value: MOCK_SONGS.length },
                                    ].map((s) => (
                                        <div key={s.label}>
                                            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "1.3rem" }}>
                                                {s.value}
                                            </div>
                                            <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>{s.label}</div>
                                        </div>
                                    ))}
                                </div>

                                {/* Actions */}
                                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                    {isSelf ? (
                                        <button className="btn btn-ghost" style={{ fontSize: "0.85rem" }}>
                                            Edit Profile
                                        </button>
                                    ) : (
                                        <button className="btn btn-primary" style={{ fontSize: "0.85rem" }}>
                                            Follow on Tapestry
                                        </button>
                                    )}
                                    <span
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            fontSize: "0.78rem",
                                            color: "var(--muted)",
                                            fontFamily: "monospace",
                                        }}
                                    >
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
