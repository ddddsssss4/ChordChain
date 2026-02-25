"use client";

import { Navbar } from "../../../components/Navbar";
import { TapestryBadge } from "../../../components/TapestryBadge";
import { Songs, TapestryLikes, TapestryComments, TapestryProfiles } from "../../../lib/api";
import { useParams } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useState, useCallback } from "react";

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
                                {s.user?.username ?? `${s.userId.slice(0, 6)}…`}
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
    const { user } = usePrivy();

    const wallet = user?.linkedAccounts?.find((a) => a.type === "wallet")?.address ?? null;

    const [song, setSong] = useState<any>(null);
    const [songLoading, setSongLoading] = useState(true);

    // Tapestry state — all from Tapestry
    const [liked, setLiked] = useState(false);
    const [likeCount, setLikeCount] = useState(0);
    const [likeLoading, setLikeLoading] = useState(false);

    const [comments, setComments] = useState<Comment[]>([]);
    const [commentsLoading, setCommentsLoading] = useState(false);
    const [commentText, setCommentText] = useState("");
    const [posting, setPosting] = useState(false);

    // Tapestry profile of the logged-in user (needed for profileId)
    const [myProfile, setMyProfile] = useState<any>(null);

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
            // Check if current user liked (simple check: wallet appears in likers)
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
                            {/* Tapestry Like button */}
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
                                {liked ? "♥" : "♡"} {likeCount}
                            </button>
                        </div>
                        {song.description && (
                            <p style={{ color: "var(--muted)", lineHeight: 1.6 }}>{song.description}</p>
                        )}
                    </div>

                    {/* Top two columns */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20, marginBottom: 28 }}>
                        {/* Splits */}
                        <div className="glass" style={{ padding: 28 }}>
                            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "1.05rem", marginBottom: 24, color: "rgba(255,255,255,0.7)" }}>
                                Royalty Splits
                            </h2>
                            {song.splits?.length > 0 ? (
                                <SharesBar splits={song.splits} />
                            ) : (
                                <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                                    No splits defined yet.
                                </p>
                            )}
                        </div>

                        {/* On-chain record */}
                        <div className="glass" style={{ padding: 28 }}>
                            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "1.05rem", marginBottom: 18, color: "rgba(255,255,255,0.7)" }}>
                                On-Chain Record
                            </h2>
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
                                    <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }}>
                                        ⚡ Finalize On-Chain
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ── Comments Section (from Tapestry) ─── */}
                    <div className="glass" style={{ padding: "28px 32px" }}>
                        <h2 style={{ fontFamily: "var(--font-display)", fontSize: "1.1rem", marginBottom: 24, color: "rgba(255,255,255,0.7)" }}>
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
                                        background: "rgba(255,255,255,0.05)",
                                        border: "1px solid var(--border)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        color: "#fff",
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
                                            background: "rgba(255,255,255,0.03)",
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
                                            ) : "🎵"}
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>@{c.author.username}</span>
                                                <TapestryBadge username={c.author.username} size="sm" showLabel={false} />
                                                <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                                                    {new Date(c.comment.createdAt).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <p style={{ fontSize: "0.9rem", lineHeight: 1.5, color: "rgba(255,255,255,0.8)" }}>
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
