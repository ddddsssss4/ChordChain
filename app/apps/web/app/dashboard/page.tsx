"use client";

import { Navbar } from "../../components/Navbar";
import { TapestryBadge } from "../../components/TapestryBadge";
import { SongCard } from "../../components/SongCard";
import { Songs, TapestryProfiles } from "../../lib/api";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

interface TapestryProfile {
    profile?: {
        id: string;
        username: string;
        bio?: string;
        customProperties?: Record<string, string>;
    };
    socialCounts?: {
        followers: number;
        following: number;
        posts: number;
        likes: number;
    };
}

interface Song {
    id: string;
    title: string;
    description?: string;
    status: "DRAFT" | "FINALIZATION_PENDING" | "FINALIZED";
    ownerId: string;
    owner?: { walletAddress: string; username?: string };
    splits: { shares: number }[];
}

export default function DashboardPage() {
    const { ready, authenticated, user, login } = usePrivy();
    const router = useRouter();

    const wallet =
        user?.linkedAccounts?.find((a) => a.type === "wallet")?.address ?? null;

    const [profile, setProfile] = useState<TapestryProfile | null>(null);
    const [songs, setSongs] = useState<Song[]>([]);
    const [loadingProfile, setLoadingProfile] = useState(false);
    const [loadingSongs, setLoadingSongs] = useState(false);

    // Create song form state
    const [showForm, setShowForm] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [creating, setCreating] = useState(false);
    const [formError, setFormError] = useState("");

    const loadData = useCallback(async () => {
        if (!wallet) return;

        // Load Tapestry profile (real followers/following)
        setLoadingProfile(true);
        try {
            const res = await TapestryProfiles.getByWallet(wallet);
            setProfile(res.data);
        } catch {
            setProfile(null);
        } finally {
            setLoadingProfile(false);
        }

        // Load songs owned by this wallet (via our Express + Prisma)
        setLoadingSongs(true);
        try {
            const res = await Songs.list({ ownerId: wallet });
            setSongs(res.data);
        } catch {
            setSongs([]);
        } finally {
            setLoadingSongs(false);
        }
    }, [wallet]);

    useEffect(() => {
        if (ready && authenticated) loadData();
    }, [ready, authenticated, loadData]);

    async function handleCreateSong(e: React.FormEvent) {
        e.preventDefault();
        if (!wallet || !title.trim()) return;
        setCreating(true);
        setFormError("");
        try {
            const res = await Songs.create({
                title: title.trim(),
                description: description.trim() || undefined,
                ownerId: wallet,
            });
            setTitle("");
            setDescription("");
            setShowForm(false);
            router.push(`/songs/${res.data.id}`);
        } catch (e: any) {
            setFormError(e.message ?? "Failed to create song");
        } finally {
            setCreating(false);
        }
    }

    function AvatarCircle({ size = 72 }: { size?: number }) {
        const hue = wallet ? wallet.charCodeAt(0) % 360 : 200;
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

    if (!ready) {
        return (
            <>
                <Navbar />
                <main style={{ paddingTop: 120, minHeight: "100vh" }}>
                    <div className="container" style={{ maxWidth: 860 }}>
                        <div className="skeleton" style={{ height: 180, borderRadius: 20, marginBottom: 24 }} />
                        <div className="skeleton" style={{ height: 120, borderRadius: 20 }} />
                    </div>
                </main>
            </>
        );
    }

    if (!authenticated) {
        return (
            <>
                <Navbar />
                <main
                    style={{
                        paddingTop: 0,
                        minHeight: "100vh",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        textAlign: "center",
                    }}
                >
                    <div>
                        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "2rem", marginBottom: 16 }}>
                            Connect your wallet
                        </h1>
                        <p style={{ color: "var(--muted)", marginBottom: 28 }}>
                            Sign in to manage your songs and Tapestry identity.
                        </p>
                        <button className="btn btn-primary" onClick={login}>
                            Connect Wallet
                        </button>
                    </div>
                </main>
            </>
        );
    }

    const username = profile?.profile?.username;
    const bio = profile?.profile?.bio ?? profile?.profile?.customProperties?.["bio"];
    const followers = profile?.socialCounts?.followers ?? 0;
    const following = profile?.socialCounts?.following ?? 0;
    const totalLikes = profile?.socialCounts?.likes ?? 0;

    return (
        <>
            <Navbar />
            <main style={{ paddingTop: 100, minHeight: "100vh", paddingBottom: 80 }}>
                <div className="container" style={{ maxWidth: 900 }}>

                    {/* Profile card — Image 2 reference layout */}
                    <div className="glass" style={{ padding: "40px", marginBottom: 32 }}>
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
                                    {loadingProfile ? (
                                        <div className="skeleton" style={{ width: 160, height: 32 }} />
                                    ) : (
                                        <>
                                            <h1 style={{ fontFamily: "var(--font-display)", fontSize: "1.6rem", fontWeight: 800, color: "var(--text)" }}>
                                                {username ? `@${username}` : "Your Profile"}
                                            </h1>
                                            {username && <TapestryBadge username={username} />}
                                        </>
                                    )}
                                </div>

                                {bio ? (
                                    <p style={{ color: "var(--muted)", fontSize: "0.95rem", lineHeight: 1.5, marginBottom: 20 }}>
                                        {bio}
                                    </p>
                                ) : (
                                    <p style={{ color: "var(--border-hover)", fontSize: "0.95rem", marginBottom: 20 }}>
                                        Welcome to ChordChain 🎵
                                    </p>
                                )}

                                {/* Real Tapestry social counts */}
                                <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap", marginBottom: 28 }}>
                                    {[
                                        { label: "Followers", value: followers },
                                        { label: "Following", value: following },
                                        { label: "Songs", value: songs.length },
                                    ].map((s, i) => (
                                        <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 24 }}>
                                            <div>
                                                <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.2rem", color: "var(--text)" }}>
                                                    {loadingProfile && s.label !== "Songs" ? (
                                                        <div className="skeleton" style={{ width: 36, height: 22, display: "inline-block" }} />
                                                    ) : (
                                                        s.value
                                                    )}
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
                                        margin: "0 -40px -40px",
                                        paddingLeft: 40,
                                        paddingRight: 40,
                                        paddingBottom: 24,
                                        borderBottomLeftRadius: "var(--radius-lg)",
                                        borderBottomRightRadius: "var(--radius-lg)"
                                    }}
                                >
                                    <button className="btn btn-primary" style={{ padding: "8px 24px" }}>
                                        Edit Profile
                                    </button>
                                    {wallet && (
                                        <span style={{ fontSize: "0.85rem", color: "var(--muted)", fontFamily: "monospace" }}>
                                            {wallet.slice(0, 6)}…{wallet.slice(-6)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Songs section */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
                        <h2 style={{ fontFamily: "var(--font-display)", fontSize: "1.3rem" }}>
                            My Songs
                        </h2>
                        <button
                            className="btn btn-primary"
                            onClick={() => setShowForm((v) => !v)}
                        >
                            {showForm ? "× Cancel" : "+ New Song"}
                        </button>
                    </div>

                    {/* Create song form */}
                    {showForm && (
                        <form
                            onSubmit={handleCreateSong}
                            className="glass"
                            style={{ padding: "28px 32px", marginBottom: 28, display: "flex", flexDirection: "column", gap: 16 }}
                        >
                            <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.1rem", marginBottom: 4 }}>
                                Create a New Song
                            </h3>
                            <div>
                                <label style={{ fontSize: "0.78rem", color: "var(--muted)", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                    Title *
                                </label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Give your song a name"
                                    required
                                    style={{
                                        width: "100%",
                                        background: "rgba(255,255,255,0.05)",
                                        border: "1px solid var(--border)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        color: "#fff",
                                        fontSize: "0.95rem",
                                        outline: "none",
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ fontSize: "0.78rem", color: "var(--muted)", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                    Description
                                </label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="What&apos;s this song about?"
                                    rows={3}
                                    style={{
                                        width: "100%",
                                        background: "rgba(255,255,255,0.05)",
                                        border: "1px solid var(--border)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        color: "#fff",
                                        fontSize: "0.9rem",
                                        outline: "none",
                                        resize: "vertical",
                                    }}
                                />
                            </div>
                            {formError && (
                                <p style={{ color: "#f87171", fontSize: "0.85rem" }}>{formError}</p>
                            )}
                            <button
                                type="submit"
                                className="btn btn-yellow"
                                disabled={creating || !title.trim()}
                                style={{ alignSelf: "flex-end" }}
                            >
                                {creating ? "Creating…" : "Create Song"}
                            </button>
                        </form>
                    )}

                    {/* Songs grid */}
                    {loadingSongs ? (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20 }}>
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="skeleton" style={{ height: 260, borderRadius: 20 }} />
                            ))}
                        </div>
                    ) : songs.length === 0 ? (
                        <div
                            className="glass"
                            style={{ padding: "56px 40px", textAlign: "center" }}
                        >
                            <div style={{ fontSize: "3rem", marginBottom: 16 }}>🎵</div>
                            <h3 style={{ fontFamily: "var(--font-display)", marginBottom: 8 }}>No songs yet</h3>
                            <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                                Create your first song above to get started.
                            </p>
                        </div>
                    ) : (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20 }}>
                            {songs.map((s) => (
                                <SongCard
                                    key={s.id}
                                    id={s.id}
                                    title={s.title}
                                    ownerWallet={wallet ?? s.ownerId}
                                    ownerName={username}
                                    tapestryUsername={username}
                                    contributorCount={s.splits?.length ?? 0}
                                    status={s.status}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </main>
        </>
    );
}
