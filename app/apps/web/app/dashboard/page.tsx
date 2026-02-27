"use client";

import { Navbar } from "../../components/Navbar";
import { SongCard } from "../../components/SongCard";
import { Songs, TapestryProfiles, Finalization } from "../../lib/api";
import { usePrivy } from "@privy-io/react-auth";
import { useWallets, useSignAndSendTransaction } from "@privy-io/react-auth/solana";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { User, Music, Plus, X, Rocket } from "lucide-react";

const TABS = ["All", "Draft", "Pending", "Finalized"] as const;
type Tab = (typeof TABS)[number];

const TAB_STATUS_MAP: Record<Tab, string | undefined> = {
    All: undefined,
    Draft: "DRAFT",
    Pending: "FINALIZATION_PENDING",
    Finalized: "FINALIZED",
};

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
    const { wallets } = useWallets();
    const { signAndSendTransaction } = useSignAndSendTransaction();
    const router = useRouter();

    const wallet =
        // @ts-ignore
        user?.linkedAccounts?.find((a) => a.type === "wallet" && a.chainType === "solana")?.address ||
        user?.linkedAccounts?.find((a) => a.type === "wallet")?.address ||
        null;

    const [initializingPlatform, setInitializingPlatform] = useState(false);
    const [initError, setInitError] = useState("");

    const [songs, setSongs] = useState<Song[]>([]);
    const [loadingSongs, setLoadingSongs] = useState(false);

    const [tapestryUsername, setTapestryUsername] = useState<string | undefined>();

    // Create song form state
    const [showForm, setShowForm] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [price, setPrice] = useState("");
    const [ownerRoyaltyPct, setOwnerRoyaltyPct] = useState("5");
    const [creating, setCreating] = useState(false);
    const [formError, setFormError] = useState("");

    // Active tab
    const [activeTab, setActiveTab] = useState<Tab>("All");

    const loadData = useCallback(async () => {
        if (!wallet) return;

        setLoadingSongs(true);
        try {
            const res = await Songs.list({ ownerId: wallet });
            setSongs(res.data ?? []);
        } catch {
            setSongs([]);
        } finally {
            setLoadingSongs(false);
        }

        // Get Tapestry username (for SongCard)
        try {
            const pRes = await TapestryProfiles.getByWallet(wallet);
            setTapestryUsername(pRes.data?.profile?.username);
        } catch {
            setTapestryUsername(undefined);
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
            const ownerRoyaltyBps = ownerRoyaltyPct.trim() ? Math.round(parseFloat(ownerRoyaltyPct) * 100) : undefined;
            const res = await Songs.create({
                title: title.trim(),
                description: description.trim() || undefined,
                price: price.trim() ? parseFloat(price) : undefined,
                ownerRoyalty: ownerRoyaltyBps,
                ownerId: wallet,
            });
            setTitle("");
            setDescription("");
            setPrice("");
            setOwnerRoyaltyPct("5");
            setShowForm(false);
            router.push(`/songs/${res.data.id}`);
        } catch (e: any) {
            setFormError(e.message ?? "Failed to create song");
        } finally {
            setCreating(false);
        }
    }

    async function handleInitPlatform() {
        if (!wallet) return;
        const activeWallet = wallets.find((w) => w.address === wallet) || wallets[0];
        if (!activeWallet) {
            setInitError("Please connect your wallet first");
            return;
        }

        setInitializingPlatform(true);
        setInitError("");
        try {
            const res = await Finalization.initPlatform(wallet);

            // Step 3: Decode base64 → raw Uint8Array
            const txBytes = Buffer.from(res.data.transactionBase64, "base64");

            // Step 4: Privy signs and sends
            await signAndSendTransaction({
                transaction: txBytes,
                wallet: activeWallet,
            });

            alert("Platform Initialized Successfully!");
        } catch (e: any) {
            setInitError(e.message ?? "Failed to initialize platform");
        } finally {
            setInitializingPlatform(false);
        }
    }

    if (!ready) {
        return (
            <>
                <Navbar />
                <main style={{ paddingTop: 120, minHeight: "100vh" }}>
                    <div className="container" style={{ maxWidth: 960 }}>
                        <div className="skeleton" style={{ height: 100, borderRadius: 20, marginBottom: 24 }} />
                        <div className="skeleton" style={{ height: 48, borderRadius: 12, marginBottom: 24 }} />
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20 }}>
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="skeleton" style={{ height: 260, borderRadius: 20 }} />
                            ))}
                        </div>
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
                            Sign in to manage your songs and collaborations.
                        </p>
                        <button className="btn btn-primary" onClick={login}>
                            Connect Wallet
                        </button>
                    </div>
                </main>
            </>
        );
    }

    // Compute stats
    const totalSongs = songs.length;
    const draftCount = songs.filter((s) => s.status === "DRAFT").length;
    const pendingCount = songs.filter((s) => s.status === "FINALIZATION_PENDING").length;
    const finalizedCount = songs.filter((s) => s.status === "FINALIZED").length;

    // Filter songs by active tab
    const filtered = songs.filter((s) => {
        const targetStatus = TAB_STATUS_MAP[activeTab];
        return targetStatus ? s.status === targetStatus : true;
    });

    const stats = [
        { label: "Total Songs", value: totalSongs, color: "var(--text)" },
        { label: "Drafts", value: draftCount, color: "#6b7280" },
        { label: "Pending", value: pendingCount, color: "#ca8a04" },
        { label: "Finalized", value: finalizedCount, color: "#16a34a" },
    ];

    return (
        <>
            <Navbar />
            <main style={{ paddingTop: 100, minHeight: "100vh", paddingBottom: 80 }}>
                <div className="container" style={{ maxWidth: 960 }}>

                    {/* Page header */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 32, flexWrap: "wrap", gap: 12 }}>
                        <div>
                            <h1 style={{ fontFamily: "var(--font-display)", fontSize: "1.8rem", fontWeight: 800 }}>
                                Dashboard
                            </h1>
                            <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: 4 }}>
                                Your songs at a glance. Create, manage, and finalize.
                            </p>
                        </div>
                        <div style={{ display: "flex", gap: 12 }}>
                            {wallet && (
                                <>
                                    <button
                                        className="btn btn-ghost"
                                        onClick={handleInitPlatform}
                                        disabled={initializingPlatform}
                                        style={{ padding: "8px 20px" }}
                                    >
                                        <Rocket size={16} /> {initializingPlatform ? "Initializing..." : "Init Platform"}
                                    </button>
                                    <button
                                        className="btn btn-ghost"
                                        onClick={() => router.push(`/profile/${wallet}`)}
                                        style={{ padding: "8px 20px" }}
                                    >
                                        <User size={16} /> My Profile
                                    </button>
                                </>
                            )}
                            <button
                                className="btn btn-primary"
                                onClick={() => setShowForm((v) => !v)}
                                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                            >
                                {showForm ? <><X size={16} /> Cancel</> : <><Plus size={16} /> New Song</>}
                            </button>
                        </div>
                    </div>

                    {initError && (
                        <div style={{ padding: "12px 16px", borderRadius: 8, backgroundColor: "rgba(239, 68, 68, 0.1)", color: "#ef4444", marginBottom: 24, fontSize: "0.9rem" }}>
                            {initError}
                        </div>
                    )}

                    {/* Stats row */}
                    <div
                        className="glass"
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(4, 1fr)",
                            gap: 0,
                            marginBottom: 28,
                            overflow: "hidden",
                        }}
                    >
                        {stats.map((s, i) => (
                            <div
                                key={s.label}
                                style={{
                                    padding: "24px 20px",
                                    textAlign: "center",
                                    borderRight: i < 3 ? "1px solid var(--border)" : "none",
                                }}
                            >
                                <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.6rem", color: s.color }}>
                                    {loadingSongs ? (
                                        <div className="skeleton" style={{ width: 36, height: 28, margin: "0 auto", display: "inline-block" }} />
                                    ) : (
                                        s.value
                                    )}
                                </div>
                                <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                                    {s.label}
                                </div>
                            </div>
                        ))}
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
                                        background: "var(--surface)",
                                        border: "1px solid var(--border)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        color: "var(--text)",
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
                                        background: "var(--surface)",
                                        border: "1px solid var(--border)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        color: "var(--text)",
                                        fontSize: "0.9rem",
                                        outline: "none",
                                        resize: "vertical",
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ fontSize: "0.78rem", color: "var(--muted)", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                    Price (SOL)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    placeholder="e.g. 15.00"
                                    style={{
                                        width: "100%",
                                        background: "var(--surface)",
                                        border: "1px solid var(--border)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        color: "var(--text)",
                                        fontSize: "0.95rem",
                                        outline: "none",
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ fontSize: "0.78rem", color: "var(--muted)", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                    Creator Royalty (%)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.1"
                                    value={ownerRoyaltyPct}
                                    onChange={(e) => setOwnerRoyaltyPct(e.target.value)}
                                    placeholder="e.g. 5"
                                    style={{
                                        width: "100%",
                                        background: "var(--surface)",
                                        border: "1px solid var(--border)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        color: "var(--text)",
                                        fontSize: "0.95rem",
                                        outline: "none",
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

                    {/* Tab filters */}
                    <div style={{ display: "flex", gap: 6, marginBottom: 24, flexWrap: "wrap" }}>
                        {TABS.map((t) => (
                            <button
                                key={t}
                                onClick={() => setActiveTab(t)}
                                style={{
                                    padding: "7px 18px",
                                    borderRadius: 100,
                                    border: "1px solid",
                                    fontSize: "0.82rem",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    transition: "all 0.2s",
                                    background: activeTab === t ? "#374151" : "var(--surface)",
                                    borderColor: activeTab === t ? "transparent" : "var(--border)",
                                    color: activeTab === t ? "#fff" : "var(--text)",
                                }}
                            >
                                {t}
                                {t !== "All" && (
                                    <span style={{ marginLeft: 6, opacity: 0.7, fontSize: "0.75rem" }}>
                                        {t === "Draft" ? draftCount : t === "Pending" ? pendingCount : finalizedCount}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Songs grid */}
                    {loadingSongs ? (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20 }}>
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="skeleton" style={{ height: 260, borderRadius: 20 }} />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div
                            className="glass"
                            style={{ padding: "56px 40px", textAlign: "center" }}
                        >
                            <div style={{ marginBottom: 16 }}><Music size={40} color="var(--muted)" strokeWidth={1.5} /></div>
                            <h3 style={{ fontFamily: "var(--font-display)", marginBottom: 8 }}>
                                {activeTab === "All" ? "No songs yet" : `No ${activeTab.toLowerCase()} songs`}
                            </h3>
                            <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                                {activeTab === "All"
                                    ? "Create your first song above to get started."
                                    : "Try a different filter or create a new song."}
                            </p>
                        </div>
                    ) : (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20 }}>
                            {filtered.map((s) => (
                                <SongCard
                                    key={s.id}
                                    id={s.id}
                                    title={s.title}
                                    ownerWallet={wallet ?? s.owner?.walletAddress ?? s.ownerId}
                                    ownerName={tapestryUsername}
                                    tapestryUsername={tapestryUsername}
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
