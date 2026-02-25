"use client";

import { Navbar } from "../../../components/Navbar";
import { TapestryBadge } from "../../../components/TapestryBadge";
import { Songs, Finalization, TapestryLikes, TapestryComments, TapestryProfiles } from "../../../lib/api";
import { useParams } from "next/navigation";
import { usePrivy, useWallets } from "@privy-io/react-auth";
import { useEffect, useState, useCallback } from "react";
import { Heart, Zap, Headphones, Music, Trash2 } from "lucide-react";
import { VersionedTransaction } from "@solana/web3.js";

interface Comment {
    comment: { id: string; text: string; createdAt: string };
    author: { id: string; username: string; profileImage?: string };
}

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
    DRAFT: { bg: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.45)" },
    FINALIZATION_PENDING: { bg: "rgba(250,204,21,0.15)", color: "#facc15" },
    FINALIZED: { bg: "rgba(34,197,94,0.15)", color: "#4ade80" },
};

const SPLIT_COLORS = ["#7c3aed", "#c026d3", "#facc15", "#ec4899", "#06b6d4"];

const ROLES = ["PRODUCER", "VOCALIST", "LYRICIST", "ENGINEER", "OTHER"] as const;

function SharesBar({ splits }: { splits: { userId: string; shares: number; user?: any }[] }) {
    return (
        <div>
            <div style={{ height: 10, borderRadius: 100, overflow: "hidden", display: "flex", marginBottom: 20 }}>
                {splits.map((s, i) => (
                    <div key={s.userId} style={{ flex: s.shares, background: SPLIT_COLORS[i % SPLIT_COLORS.length] }} />
                ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {splits.map((s, i) => (
                    <div key={s.userId} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ width: 10, height: 10, borderRadius: 3, background: SPLIT_COLORS[i % SPLIT_COLORS.length], flexShrink: 0 }} />
                        <div style={{ flex: 1 }}>
                            <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                                {s.user?.username ?? `${(s.user?.walletAddress || s.userId).slice(0, 6)}…`}
                            </span>
                        </div>
                        <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, color: SPLIT_COLORS[i % SPLIT_COLORS.length], fontSize: "1rem" }}>
                            {(s.shares / 100).toFixed(0)}%
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function SongPage() {
    const params = useParams();
    const songId = params?.songId as string;
    const { user, authenticated } = usePrivy();
    const { wallets } = useWallets();

    const wallet =
        // @ts-ignore
        user?.linkedAccounts?.find((a) => a.type === "wallet" && a.chainType === "solana")?.address ||
        user?.linkedAccounts?.find((a) => a.type === "wallet")?.address ||
        null;

    const [song, setSong] = useState<any>(null);
    const [songLoading, setSongLoading] = useState(true);

    // Tapestry state
    const [liked, setLiked] = useState(false);
    const [likeCount, setLikeCount] = useState(0);
    const [likeLoading, setLikeLoading] = useState(false);

    const [comments, setComments] = useState<Comment[]>([]);
    const [commentsLoading, setCommentsLoading] = useState(false);
    const [commentText, setCommentText] = useState("");
    const [posting, setPosting] = useState(false);

    const [myProfile, setMyProfile] = useState<any>(null);

    // Revision form
    const [showRevisionForm, setShowRevisionForm] = useState(false);
    const [revVersionName, setRevVersionName] = useState("");
    const [revLyrics, setRevLyrics] = useState("");
    const [revAudioUrl, setRevAudioUrl] = useState("");
    const [revSaving, setRevSaving] = useState(false);
    const [revError, setRevError] = useState("");

    // Contribution form
    const [showContribForm, setShowContribForm] = useState(false);
    const [contribWallet, setContribWallet] = useState("");
    const [contribRole, setContribRole] = useState<(typeof ROLES)[number]>("PRODUCER");
    const [contribContent, setContribContent] = useState("");
    const [contribSaving, setContribSaving] = useState(false);
    const [contribError, setContribError] = useState("");

    // Split editor
    const [showSplitEditor, setShowSplitEditor] = useState(false);
    const [splitEntries, setSplitEntries] = useState<{ userId: string; shares: number }[]>([]);
    const [splitSaving, setSplitSaving] = useState(false);
    const [splitError, setSplitError] = useState("");

    // Finalization
    const [finalizing, setFinalizing] = useState(false);
    const [finalizeError, setFinalizeError] = useState("");

    const isOwner = wallet && (song?.owner?.walletAddress || song?.ownerId) === wallet;

    const loadSong = useCallback(async () => {
        try {
            const res = await Songs.get(songId);
            setSong(res.data);
        } catch {
            setSong(null);
        } finally {
            setSongLoading(false);
        }
    }, [songId]);

    const loadLikes = useCallback(async () => {
        try {
            const res = await TapestryLikes.getForSong(songId);
            const data = res.data;
            const total = data?.pagination?.total ?? data?.likes?.length ?? 0;
            setLikeCount(total);
            if (wallet && data?.likes) {
                const hasLiked = data.likes.some(
                    (l: any) => l.user?.walletAddress === wallet
                );
                setLiked(hasLiked);
            }
        } catch {
            setLikeCount(0);
        }
    }, [songId, wallet]);

    const loadComments = useCallback(async () => {
        setCommentsLoading(true);
        try {
            const res = await TapestryComments.getBySong(songId);
            setComments(res.data?.comments ?? []);
        } catch {
            setComments([]);
        } finally {
            setCommentsLoading(false);
        }
    }, [songId]);

    const loadMyProfile = useCallback(async () => {
        if (!wallet) return;
        try {
            const res = await TapestryProfiles.getByWallet(wallet);
            setMyProfile(res.data?.profile);
        } catch {
            setMyProfile(null);
        }
    }, [wallet]);

    useEffect(() => {
        loadSong();
        loadLikes();
        loadComments();
    }, [loadSong, loadLikes, loadComments]);

    useEffect(() => {
        loadMyProfile();
    }, [loadMyProfile]);

    async function toggleLike() {
        if (!myProfile?.id || likeLoading) return;
        setLikeLoading(true);
        try {
            if (liked) {
                await TapestryLikes.unlike(songId, myProfile.id);
                setLiked(false);
                setLikeCount((c) => Math.max(0, c - 1));
            } else {
                await TapestryLikes.like(songId, myProfile.id);
                setLiked(true);
                setLikeCount((c) => c + 1);
            }
        } finally {
            setLikeLoading(false);
        }
    }

    async function postComment(e: React.FormEvent) {
        e.preventDefault();
        if (!myProfile?.id || !commentText.trim() || posting) return;
        setPosting(true);
        try {
            await TapestryComments.add(songId, myProfile.id, commentText.trim());
            setCommentText("");
            await loadComments();
        } finally {
            setPosting(false);
        }
    }

    async function handleDeleteComment(commentId: string) {
        try {
            await TapestryComments.delete(commentId);
            await loadComments();
        } catch {
            // silently fail
        }
    }

    // ── Revision ──
    async function handleAddRevision(e: React.FormEvent) {
        e.preventDefault();
        if (!revVersionName.trim() || revSaving) return;
        if (!revLyrics.trim() && !revAudioUrl.trim()) {
            setRevError("Provide lyrics or an audio URL.");
            return;
        }
        setRevSaving(true);
        setRevError("");
        try {
            await Songs.addRevision(songId, {
                versionName: revVersionName.trim(),
                lyrics: revLyrics.trim() || undefined,
                audioUrl: revAudioUrl.trim() || undefined,
            });
            setRevVersionName("");
            setRevLyrics("");
            setRevAudioUrl("");
            setShowRevisionForm(false);
            await loadSong();
        } catch (e: any) {
            setRevError(e.message);
        } finally {
            setRevSaving(false);
        }
    }

    // ── Contribution ──
    async function handleAddContribution(e: React.FormEvent) {
        e.preventDefault();
        if (!contribWallet.trim() || contribSaving) return;
        setContribSaving(true);
        setContribError("");
        try {
            await Songs.addContribution(songId, {
                contributorId: contribWallet.trim(),
                role: contribRole,
                content: contribContent.trim() || undefined,
            });
            setContribWallet("");
            setContribContent("");
            setShowContribForm(false);
            await loadSong();
        } catch (e: any) {
            setContribError(e.message);
        } finally {
            setContribSaving(false);
        }
    }

    // ── Split Editor ──
    function openSplitEditor() {
        const existing = song?.splits?.length > 0
            ? song.splits.map((s: any) => ({ userId: s.user?.walletAddress || s.userId, shares: s.shares }))
            : wallet
                ? [{ userId: wallet, shares: 10000 }]
                : [];
        setSplitEntries(existing);
        setSplitError("");
        setShowSplitEditor(true);
    }

    function updateSplitEntry(idx: number, field: string, value: string) {
        setSplitEntries((prev) => {
            const next = [...prev];
            const current = next[idx]!;
            if (field === "userId") next[idx] = { userId: value, shares: current.shares };
            if (field === "shares") next[idx] = { userId: current.userId, shares: Number(value) || 0 };
            return next;
        });
    }

    function addSplitRow() {
        setSplitEntries((prev) => [...prev, { userId: "", shares: 0 }]);
    }

    function removeSplitRow(idx: number) {
        setSplitEntries((prev) => prev.filter((_, i) => i !== idx));
    }

    async function handleSaveSplits(e: React.FormEvent) {
        e.preventDefault();
        const total = splitEntries.reduce((sum, s) => sum + s.shares, 0);
        if (total !== 10000) {
            setSplitError(`Total must equal 10000 (100%). Current: ${total}`);
            return;
        }
        if (splitEntries.some((s) => !s.userId.trim())) {
            setSplitError("All user IDs are required.");
            return;
        }
        setSplitSaving(true);
        setSplitError("");
        try {
            await Songs.updateSplits(songId, splitEntries);
            setShowSplitEditor(false);
            await loadSong();
        } catch (e: any) {
            setSplitError(e.message);
        } finally {
            setSplitSaving(false);
        }
    }

    // ── Finalization ──
    async function handleFinalize() {
        if (finalizing) return;
        setFinalizing(true);
        setFinalizeError("");
        try {
            // Step 1: Build the unsigned TX
            const prepRes = await Finalization.prepare(songId);
            const txBase64 = prepRes.data?.transaction;

            if (!txBase64) {
                setFinalizeError("No transaction returned from server.");
                return;
            }

            // Step 2: Prompt the active Privy wallet to sign and send
            const solanaWallet: any = wallets.find((w: any) => w.walletClientType === "privy" && w.chainType === "solana")
                || wallets.find((w: any) => w.chainType === "solana");

            if (!solanaWallet) {
                setFinalizeError("No Solana wallet connected.");
                return;
            }

            // Convert base64 to Uint8Array
            const txBuffer = Buffer.from(txBase64, "base64");
            const transaction = VersionedTransaction.deserialize(txBuffer);

            // Get provider and sign/send
            const provider = await solanaWallet.getSolanaProvider();
            const { signature } = await provider.signAndSendTransaction(transaction);

            // Step 3: Confirm with backend
            await Finalization.confirm(songId, signature);
            await loadSong();
        } catch (e: any) {
            setFinalizeError(e.message);
        } finally {
            setFinalizing(false);
        }
    }

    // ── Render ──

    if (songLoading) {
        return (
            <>
                <Navbar />
                <main style={{ paddingTop: 100, minHeight: "100vh" }}>
                    <div className="container" style={{ maxWidth: 860 }}>
                        <div className="skeleton" style={{ height: 60, borderRadius: 12, marginBottom: 24 }} />
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                            <div className="skeleton" style={{ height: 240, borderRadius: 20 }} />
                            <div className="skeleton" style={{ height: 240, borderRadius: 20 }} />
                        </div>
                    </div>
                </main>
            </>
        );
    }

    if (!song) {
        return (
            <>
                <Navbar />
                <main style={{ paddingTop: 120, textAlign: "center", minHeight: "100vh" }}>
                    <h1 style={{ fontFamily: "var(--font-display)", fontSize: "2rem" }}>Song not found</h1>
                </main>
            </>
        );
    }

    const statusStyle = STATUS_COLORS[song.status] ?? STATUS_COLORS.DRAFT;

    /** Helper styling for section titles */
    const sectionTitle: React.CSSProperties = {
        fontFamily: "var(--font-display)",
        fontSize: "1.05rem",
        marginBottom: 18,
        color: "var(--muted)",
    };

    const inputStyle: React.CSSProperties = {
        width: "100%",
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        padding: "10px 14px",
        color: "var(--text)",
        fontSize: "0.9rem",
        outline: "none",
    };

    const labelStyle: React.CSSProperties = {
        fontSize: "0.75rem",
        color: "var(--muted)",
        display: "block",
        marginBottom: 5,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
    };

    return (
        <>
            <Navbar />
            <main style={{ paddingTop: 100, minHeight: "100vh", paddingBottom: 80 }}>
                <div className="container" style={{ maxWidth: 860 }}>

                    {/* Header */}
                    <div style={{ marginBottom: 32 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
                            <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(1.8rem,4vw,2.8rem)", fontWeight: 800 }}>
                                {song.title}
                            </h1>
                            <span style={{ ...statusStyle, padding: "4px 12px", borderRadius: 100, fontSize: "0.78rem", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase" }}>
                                {song.status.replace("_", " ")}
                            </span>
                            {/* Like button */}
                            <button
                                onClick={toggleLike}
                                disabled={!myProfile || likeLoading}
                                style={{
                                    marginLeft: "auto",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 6,
                                    padding: "8px 18px",
                                    borderRadius: 100,
                                    border: "1px solid",
                                    borderColor: liked ? "rgba(236,72,153,0.5)" : "var(--border)",
                                    background: liked ? "rgba(236,72,153,0.12)" : "var(--surface)",
                                    color: liked ? "#ec4899" : "var(--muted)",
                                    cursor: myProfile ? "pointer" : "not-allowed",
                                    fontSize: "0.9rem",
                                    fontWeight: 600,
                                    transition: "all 0.2s",
                                }}
                            >
                                {liked ? <Heart size={16} fill="#ec4899" /> : <Heart size={16} />} {likeCount}
                            </button>
                        </div>
                        {song.description && (
                            <p style={{ color: "var(--muted)", lineHeight: 1.6 }}>{song.description}</p>
                        )}
                    </div>

                    {/* Top two columns: Splits + On-Chain */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20, marginBottom: 28 }}>
                        {/* Splits */}
                        <div className="glass" style={{ padding: 28 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                                <h2 style={sectionTitle}>Royalty Splits</h2>
                                {isOwner && song.status === "DRAFT" && (
                                    <button className="btn btn-ghost" style={{ fontSize: "0.78rem", padding: "5px 14px" }} onClick={openSplitEditor}>
                                        ✏️ Edit
                                    </button>
                                )}
                            </div>
                            {song.splits?.length > 0 ? (
                                <SharesBar splits={song.splits} />
                            ) : (
                                <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                                    No splits defined yet.{isOwner ? " Click Edit to set them up." : ""}
                                </p>
                            )}
                        </div>

                        {/* On-chain record */}
                        <div className="glass" style={{ padding: 28 }}>
                            <h2 style={sectionTitle}>On-Chain Record</h2>
                            {song.onChainTxId ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                    <div>
                                        <div style={{ fontSize: "0.7rem", color: "var(--muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>TX Signature</div>
                                        <span style={{ fontFamily: "monospace", fontSize: "0.72rem", color: "#4ade80", wordBreak: "break-all" }}>
                                            {song.onChainTxId.slice(0, 28)}…
                                        </span>
                                    </div>
                                    <a
                                        href={`https://solscan.io/tx/${song.onChainTxId}?cluster=devnet`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-ghost"
                                        style={{ fontSize: "0.82rem", textAlign: "center" }}
                                    >
                                        View on Solscan ↗
                                    </a>
                                </div>
                            ) : (
                                <div>
                                    <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: 16 }}>
                                        Not yet on-chain. Finalize to lock splits permanently.
                                    </p>
                                    {isOwner && song.status !== "FINALIZED" && (
                                        <>
                                            <button
                                                className="btn btn-primary"
                                                style={{ width: "100%", justifyContent: "center" }}
                                                onClick={handleFinalize}
                                                disabled={finalizing}
                                            >
                                                {finalizing ? "Finalizing…" : <><Zap size={16} /> Finalize On-Chain</>}
                                            </button>
                                            {finalizeError && (
                                                <p style={{ color: "#f87171", fontSize: "0.82rem", marginTop: 10 }}>{finalizeError}</p>
                                            )}
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Split Editor Modal */}
                    {showSplitEditor && (
                        <div className="glass" style={{ padding: "28px 32px", marginBottom: 28 }}>
                            <form onSubmit={handleSaveSplits}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                                    <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.05rem" }}>Edit Splits</h3>
                                    <button type="button" className="btn btn-ghost" style={{ fontSize: "0.78rem", padding: "5px 14px" }} onClick={() => setShowSplitEditor(false)}>
                                        Close
                                    </button>
                                </div>
                                <p style={{ color: "var(--muted)", fontSize: "0.82rem", marginBottom: 16 }}>
                                    Shares must total 10,000 (100% in basis points). E.g. 5000 = 50%.
                                </p>
                                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
                                    {splitEntries.map((entry, idx) => (
                                        <div key={idx} style={{ display: "flex", gap: 10, alignItems: "center" }}>
                                            <input
                                                type="text"
                                                placeholder="Wallet address"
                                                value={entry.userId}
                                                onChange={(e) => updateSplitEntry(idx, "userId", e.target.value)}
                                                style={{ ...inputStyle, flex: 2 }}
                                            />
                                            <input
                                                type="number"
                                                placeholder="Shares"
                                                value={entry.shares || ""}
                                                onChange={(e) => updateSplitEntry(idx, "shares", e.target.value)}
                                                style={{ ...inputStyle, flex: 1, maxWidth: 120 }}
                                            />
                                            <span style={{ fontSize: "0.8rem", color: "var(--muted)", minWidth: 40 }}>
                                                {(entry.shares / 100).toFixed(0)}%
                                            </span>
                                            <button type="button" onClick={() => removeSplitRow(idx)} style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: "1.1rem" }}>
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>
                                <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
                                    <button type="button" className="btn btn-ghost" style={{ fontSize: "0.82rem" }} onClick={addSplitRow}>
                                        + Add Contributor
                                    </button>
                                    <span style={{ fontSize: "0.82rem", color: "var(--muted)", alignSelf: "center", marginLeft: "auto" }}>
                                        Total: {splitEntries.reduce((s, e) => s + e.shares, 0)} / 10000
                                    </span>
                                </div>
                                {splitError && <p style={{ color: "#f87171", fontSize: "0.82rem", marginBottom: 10 }}>{splitError}</p>}
                                <button type="submit" className="btn btn-primary" disabled={splitSaving}>
                                    {splitSaving ? "Saving…" : "Save Splits"}
                                </button>
                            </form>
                        </div>
                    )}

                    {/* Revisions & Contributions side-by-side */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20, marginBottom: 28 }}>
                        {/* Revisions */}
                        <div className="glass" style={{ padding: 28 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                                <h2 style={sectionTitle}>Revisions</h2>
                                {isOwner && (
                                    <button className="btn btn-ghost" style={{ fontSize: "0.78rem", padding: "5px 14px" }} onClick={() => setShowRevisionForm((v) => !v)}>
                                        {showRevisionForm ? "Cancel" : "+ Add"}
                                    </button>
                                )}
                            </div>

                            {showRevisionForm && (
                                <form onSubmit={handleAddRevision} style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18, paddingBottom: 18, borderBottom: "1px solid var(--border)" }}>
                                    <div>
                                        <label style={labelStyle}>Version Name *</label>
                                        <input type="text" value={revVersionName} onChange={(e) => setRevVersionName(e.target.value)} placeholder="e.g. v1.0-demo" required style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Lyrics</label>
                                        <textarea value={revLyrics} onChange={(e) => setRevLyrics(e.target.value)} placeholder="Paste lyrics here…" rows={4} style={{ ...inputStyle, resize: "vertical" }} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Audio URL (IPFS, etc.)</label>
                                        <input type="url" value={revAudioUrl} onChange={(e) => setRevAudioUrl(e.target.value)} placeholder="https://..." style={inputStyle} />
                                    </div>
                                    {revError && <p style={{ color: "#f87171", fontSize: "0.82rem" }}>{revError}</p>}
                                    <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-end" }} disabled={revSaving}>
                                        {revSaving ? "Saving…" : "Add Revision"}
                                    </button>
                                </form>
                            )}

                            {song.revisions?.length > 0 ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                    {song.revisions.map((r: any, i: number) => (
                                        <div key={r.id ?? i} style={{ padding: "14px 16px", background: "var(--surface-hover)", borderRadius: 12, border: "1px solid var(--border)" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                                <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>{r.versionName}</span>
                                                <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                                                    {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ""}
                                                </span>
                                            </div>
                                            {r.lyrics && (
                                                <p style={{ fontSize: "0.82rem", color: "var(--muted)", whiteSpace: "pre-wrap", maxHeight: 80, overflow: "hidden" }}>
                                                    {r.lyrics.slice(0, 200)}{r.lyrics.length > 200 ? "…" : ""}
                                                </p>
                                            )}
                                            {r.audioUrl && (
                                                <a href={r.audioUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: "0.8rem", color: "#7c3aed", display: "inline-flex", alignItems: "center", gap: 5 }}>
                                                    <Headphones size={14} /> Audio link ↗
                                                </a>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>No revisions yet.</p>
                            )}
                        </div>

                        {/* Contributions */}
                        <div className="glass" style={{ padding: 28 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                                <h2 style={sectionTitle}>Contributors</h2>
                                {isOwner && (
                                    <button className="btn btn-ghost" style={{ fontSize: "0.78rem", padding: "5px 14px" }} onClick={() => setShowContribForm((v) => !v)}>
                                        {showContribForm ? "Cancel" : "+ Add"}
                                    </button>
                                )}
                            </div>

                            {showContribForm && (
                                <form onSubmit={handleAddContribution} style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18, paddingBottom: 18, borderBottom: "1px solid var(--border)" }}>
                                    <div>
                                        <label style={labelStyle}>Contributor Wallet *</label>
                                        <input type="text" value={contribWallet} onChange={(e) => setContribWallet(e.target.value)} placeholder="Wallet address" required style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Role *</label>
                                        <select
                                            value={contribRole}
                                            onChange={(e) => setContribRole(e.target.value as (typeof ROLES)[number])}
                                            style={{ ...inputStyle, cursor: "pointer" }}
                                        >
                                            {ROLES.map((r) => (
                                                <option key={r} value={r}>{r}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Notes</label>
                                        <input type="text" value={contribContent} onChange={(e) => setContribContent(e.target.value)} placeholder="What did they work on?" style={inputStyle} />
                                    </div>
                                    {contribError && <p style={{ color: "#f87171", fontSize: "0.82rem" }}>{contribError}</p>}
                                    <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-end" }} disabled={contribSaving}>
                                        {contribSaving ? "Saving…" : "Add Contributor"}
                                    </button>
                                </form>
                            )}

                            {song.contributions?.length > 0 ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                    {song.contributions.map((c: any, i: number) => (
                                        <div key={c.id ?? i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", background: "var(--surface-hover)", borderRadius: 10, border: "1px solid var(--border)" }}>
                                            <div
                                                style={{
                                                    width: 36,
                                                    height: 36,
                                                    borderRadius: "50%",
                                                    background: `linear-gradient(135deg, hsl(${c.contributorId.charCodeAt(0) % 360},70%,40%), hsl(${(c.contributorId.charCodeAt(0) + 80) % 360},80%,60%))`,
                                                    flexShrink: 0,
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    fontSize: "0.85rem",
                                                }}
                                            >
                                                <Music size={18} strokeWidth={1.5} />
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 600, fontSize: "0.85rem" }}>
                                                    {c.contributorId.slice(0, 6)}…{c.contributorId.slice(-4)}
                                                </div>
                                                <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{c.role}{c.content ? ` • ${c.content}` : ""}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>No contributors yet.</p>
                            )}
                        </div>
                    </div>

                    {/* ── Comments Section (from Tapestry) ─── */}
                    <div className="glass" style={{ padding: "28px 32px" }}>
                        <h2 style={{ fontFamily: "var(--font-display)", fontSize: "1.1rem", marginBottom: 24, color: "var(--muted)" }}>
                            Comments
                            <span style={{ marginLeft: 10, fontSize: "0.8rem", color: "var(--muted)", fontFamily: "var(--font-body)", fontWeight: 400 }}>
                                powered by Tapestry
                            </span>
                        </h2>

                        {/* Post comment input */}
                        {myProfile ? (
                            <form onSubmit={postComment} style={{ display: "flex", gap: 12, marginBottom: 28 }}>
                                <input
                                    type="text"
                                    value={commentText}
                                    onChange={(e) => setCommentText(e.target.value)}
                                    placeholder="Leave a comment…"
                                    style={{
                                        flex: 1,
                                        background: "var(--surface)",
                                        border: "1px solid var(--border)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        color: "var(--text)",
                                        fontSize: "0.9rem",
                                        outline: "none",
                                    }}
                                />
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={posting || !commentText.trim()}
                                    style={{ flexShrink: 0 }}
                                >
                                    {posting ? "…" : "Post"}
                                </button>
                            </form>
                        ) : (
                            <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: 20 }}>
                                Connect your wallet to leave a comment.
                            </p>
                        )}

                        {/* Comments list */}
                        {commentsLoading ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                {[1, 2, 3].map((i) => (
                                    <div key={i} className="skeleton" style={{ height: 56, borderRadius: 10 }} />
                                ))}
                            </div>
                        ) : comments.length === 0 ? (
                            <div style={{ textAlign: "center", padding: "32px 0", color: "var(--muted)", fontSize: "0.9rem" }}>
                                No comments yet. Be the first!
                            </div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                {comments.map((c) => (
                                    <div
                                        key={c.comment.id}
                                        style={{
                                            display: "flex",
                                            gap: 12,
                                            padding: "14px 16px",
                                            background: "var(--surface-hover)",
                                            borderRadius: 12,
                                            border: "1px solid var(--border)",
                                        }}
                                    >
                                        {/* Avatar */}
                                        <div
                                            style={{
                                                width: 36,
                                                height: 36,
                                                borderRadius: "50%",
                                                background: `linear-gradient(135deg, hsl(${c.author.id.charCodeAt(0) % 360},70%,40%), hsl(${(c.author.id.charCodeAt(0) + 80) % 360},80%,60%))`,
                                                flexShrink: 0,
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                fontSize: "0.9rem",
                                                overflow: "hidden",
                                            }}
                                        >
                                            {c.author.profileImage ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={c.author.profileImage} alt={c.author.username} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                            ) : <Music size={18} strokeWidth={1.5} />}
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>@{c.author.username}</span>
                                                <TapestryBadge username={c.author.username} size="sm" showLabel={false} />
                                                <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                                                    {new Date(c.comment.createdAt).toLocaleDateString()}
                                                </span>
                                                {/* Delete button — own comments only */}
                                                {myProfile?.id === c.author.id && (
                                                    <button
                                                        onClick={() => handleDeleteComment(c.comment.id)}
                                                        style={{
                                                            marginLeft: "auto",
                                                            background: "none",
                                                            border: "none",
                                                            color: "#f87171",
                                                            cursor: "pointer",
                                                            fontSize: "0.75rem",
                                                            padding: "2px 6px",
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            gap: 4,
                                                        }}
                                                    >
                                                        <Trash2 size={12} /> Delete
                                                    </button>
                                                )}
                                            </div>
                                            <p style={{ fontSize: "0.9rem", lineHeight: 1.5, color: "var(--text)" }}>
                                                {c.comment.text}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                </div>
            </main>
        </>
    );
}
