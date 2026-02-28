"use client";

import { Navbar } from "../../../components/Navbar";
import { SongCard } from "../../../components/SongCard";
import { TapestryBadge } from "../../../components/TapestryBadge";
import { Songs, TapestryProfiles, TapestryFollow, TapestryComments } from "../../../lib/api";
import { useParams } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useState, useCallback } from "react";
import { Music, UserCircle, MessageSquare, Trash2 } from "lucide-react";
import { toast } from "../../../components/Toast";

interface TapestryProfile {
    profile?: {
        id: string;
        username: string;
        bio?: string;
        customProperties?: Record<string, string>;
        profileImage?: string;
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
    splits: { shares: number }[];
}

interface FollowUser {
    id: string;
    username: string;
    profileImage?: string;
}

export default function ProfilePage() {
    const params = useParams();
    const wallet = (params?.wallet as string) ?? "";
    const { user } = usePrivy();
    const myWallet =
        // @ts-ignore
        user?.linkedAccounts?.find((a) => a.type === "wallet" && a.chainType === "solana")?.address ||
        user?.linkedAccounts?.find((a) => a.type === "wallet")?.address ||
        null;
    const isSelf = myWallet === wallet;

    // Profile data
    const [profile, setProfile] = useState<TapestryProfile | null>(null);
    const [loadingProfile, setLoadingProfile] = useState(true);

    // Songs
    const [songs, setSongs] = useState<Song[]>([]);
    const [loadingSongs, setLoadingSongs] = useState(true);

    // Follow state
    const [isFollowing, setIsFollowing] = useState(false);
    const [followLoading, setFollowLoading] = useState(false);

    // Followers / Following lists
    const [showFollowers, setShowFollowers] = useState(false);
    const [showFollowing, setShowFollowing] = useState(false);
    const [followersList, setFollowersList] = useState<FollowUser[]>([]);
    const [followingList, setFollowingList] = useState<FollowUser[]>([]);
    const [listLoading, setListLoading] = useState(false);

    // Edit profile modal
    const [showEdit, setShowEdit] = useState(false);
    const [editUsername, setEditUsername] = useState("");
    const [editBio, setEditBio] = useState("");
    const [editImageUrl, setEditImageUrl] = useState("");
    const [editSaving, setEditSaving] = useState(false);

    // Tabs state
    const [activeTab, setActiveTab] = useState<"SONGS" | "COMMENTS">("SONGS");

    // Profile Comments
    const [comments, setComments] = useState<any[]>([]);
    const [loadingComments, setLoadingComments] = useState(false);
    const [commentText, setCommentText] = useState("");
    const [postingComment, setPostingComment] = useState(false);

    const loadProfile = useCallback(async () => {
        setLoadingProfile(true);
        try {
            const res = await TapestryProfiles.getByWallet(wallet);
            setProfile(res.data);
        } catch {
            setProfile(null);
        } finally {
            setLoadingProfile(false);
        }
    }, [wallet]);

    const loadSongs = useCallback(async () => {
        setLoadingSongs(true);
        try {
            const res = await Songs.list({ ownerId: wallet });
            setSongs(res.data ?? []);
        } catch {
            setSongs([]);
        } finally {
            setLoadingSongs(false);
        }
    }, [wallet]);

    // Check if current user follows this profile
    const checkFollowing = useCallback(async () => {
        if (!myWallet || isSelf || !profile?.profile?.id) return;
        try {
            const res = await TapestryFollow.getFollowing(
                // We need the current user's profileId — fetch it
                (await TapestryProfiles.getByWallet(myWallet)).data?.profile?.id
            );
            const followingIds = (res.data?.profiles ?? []).map((p: any) => p.id);
            setIsFollowing(followingIds.includes(profile.profile.id));
        } catch {
            setIsFollowing(false);
        }
    }, [myWallet, isSelf, profile?.profile?.id]);

    useEffect(() => {
        loadProfile();
        loadSongs();
    }, [loadProfile, loadSongs]);

    const loadComments = useCallback(async () => {
        if (!profile?.profile?.id) return;
        setLoadingComments(true);
        try {
            const res = await TapestryComments.getByProfile(wallet);
            setComments(res.data?.comments ?? []);
        } catch {
            setComments([]);
        } finally {
            setLoadingComments(false);
        }
    }, [wallet, profile]);

    useEffect(() => {
        if (activeTab === "COMMENTS") loadComments();
    }, [activeTab, loadComments]);

    useEffect(() => {
        checkFollowing();
    }, [checkFollowing]);

    async function handleFollow() {
        if (!myWallet || followLoading) return;
        setFollowLoading(true);
        try {
            // Tapestry needs profile IDs (not wallet addresses) for startId/endId
            const myProfileRes = await TapestryProfiles.getByWallet(myWallet);
            const myProfileId = myProfileRes.data?.profile?.id;
            const targetProfileId = profile?.profile?.id;

            if (!myProfileId) {
                alert("Could not find your profile. Please create a username in Dashboard settings.");
                return;
            }
            if (!targetProfileId) return;

            if (isFollowing) {
                await TapestryFollow.unfollow(myProfileId, targetProfileId);
                setIsFollowing(false);
                setProfile((prev) =>
                    prev
                        ? {
                            ...prev,
                            socialCounts: {
                                ...prev.socialCounts!,
                                followers: Math.max(0, (prev.socialCounts?.followers ?? 1) - 1),
                            },
                        }
                        : prev
                );
            } else {
                await TapestryFollow.follow(myProfileId, targetProfileId);
                setIsFollowing(true);
                setProfile((prev) =>
                    prev
                        ? {
                            ...prev,
                            socialCounts: {
                                ...prev.socialCounts!,
                                followers: (prev.socialCounts?.followers ?? 0) + 1,
                            },
                        }
                        : prev
                );
            }
        } finally {
            setFollowLoading(false);
        }
    }

    async function loadFollowers() {
        if (!profile?.profile?.id) return;
        setShowFollowers(true);
        setShowFollowing(false);
        setListLoading(true);
        try {
            const res = await TapestryFollow.getFollowers(profile.profile.id);
            setFollowersList(res.data?.profiles ?? []);
        } catch {
            setFollowersList([]);
        } finally {
            setListLoading(false);
        }
    }

    async function loadFollowing() {
        if (!profile?.profile?.id) return;
        setShowFollowing(true);
        setShowFollowers(false);
        setListLoading(true);
        try {
            const res = await TapestryFollow.getFollowing(profile.profile.id);
            setFollowingList(res.data?.profiles ?? []);
        } catch {
            setFollowingList([]);
        } finally {
            setListLoading(false);
        }
    }

    function openEditModal() {
        setEditUsername(profile?.profile?.username ?? "");
        setEditBio(profile?.profile?.bio ?? profile?.profile?.customProperties?.["bio"] ?? "");
        setEditImageUrl(profile?.profile?.customProperties?.["profileImage"] ?? "");
        setShowEdit(true);
    }

    async function handleSaveProfile(e: React.FormEvent) {
        e.preventDefault();
        if (editSaving) return;
        setEditSaving(true);
        try {
            if (profile?.profile?.id) {
                await TapestryProfiles.update(profile.profile.id, {
                    username: editUsername.trim() || undefined,
                    bio: editBio.trim() || undefined,
                    imageUrl: editImageUrl.trim() || undefined,
                });
            } else {
                await TapestryProfiles.upsert({
                    walletAddress: wallet,
                    username: editUsername.trim(),
                    bio: editBio.trim() || undefined,
                    imageUrl: editImageUrl.trim() || undefined,
                });
            }
            await loadProfile(); // refresh
            setShowEdit(false);
            toast.success("Profile saved!");
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setEditSaving(false);
        }
    }

    async function handlePostComment(e: React.FormEvent) {
        e.preventDefault();
        if (!myWallet || !commentText.trim() || postingComment) return;
        setPostingComment(true);
        try {
            const myProfRes = await TapestryProfiles.getByWallet(myWallet);
            const myProfId = myProfRes.data?.profile?.id;
            if (!myProfId) throw new Error("Could not find your profile. Please create a username in Dashboard settings.");

            await TapestryComments.addProfileComment(wallet, myProfId, commentText.trim());
            setCommentText("");
            await loadComments();
        } catch (e: any) {
            alert(e.message);
        } finally {
            setPostingComment(false);
        }
    }

    async function handleDeleteComment(commentId: string) {
        if (!confirm("Delete this comment?")) return;
        try {
            await TapestryComments.delete(commentId);
            await loadComments();
        } catch (e: any) {
            alert(e.message);
        }
    }

    const username = profile?.profile?.username;
    const bio = profile?.profile?.bio ?? profile?.profile?.customProperties?.["bio"];
    const profileImage = (profile?.profile as any)?.image ?? profile?.profile?.profileImage ?? null;
    const followers = profile?.socialCounts?.followers ?? 0;
    const following = profile?.socialCounts?.following ?? 0;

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
                                    overflow: "hidden",
                                }}
                            >
                                {profileImage ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={profileImage}
                                        alt={username ?? "profile"}
                                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                    />
                                ) : (
                                    <UserCircle size={56} color="#374151" strokeWidth={1.2} />
                                )}
                            </div>

                            <div style={{ flex: 1, minWidth: 260 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
                                    {loadingProfile ? (
                                        <div className="skeleton" style={{ width: 160, height: 32 }} />
                                    ) : (
                                        <>
                                            <h1 style={{ fontFamily: "var(--font-display)", fontSize: "1.6rem", fontWeight: 800, color: "var(--text)" }}>
                                                {username ? `@${username}` : `${wallet.slice(0, 6)}…${wallet.slice(-4)}`}
                                            </h1>
                                            {username && <TapestryBadge username={username} />}
                                        </>
                                    )}
                                </div>

                                {loadingProfile ? (
                                    <div className="skeleton" style={{ width: 240, height: 18, marginBottom: 20 }} />
                                ) : bio ? (
                                    <p style={{ color: "var(--muted)", fontSize: "0.95rem", lineHeight: 1.5, marginBottom: 20 }}>
                                        {bio}
                                    </p>
                                ) : (
                                    <p style={{ color: "var(--border-hover)", fontSize: "0.95rem", marginBottom: 20 }}>
                                        No bio set yet.
                                    </p>
                                )}

                                {/* Stats — clickable followers/following */}
                                <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap", marginBottom: 28 }}>
                                    {[
                                        { label: "Followers", value: followers, onClick: loadFollowers },
                                        { label: "Following", value: following, onClick: loadFollowing },
                                        { label: "Songs", value: songs.length },
                                    ].map((s, i) => (
                                        <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 24 }}>
                                            <div
                                                style={{ cursor: s.onClick ? "pointer" : "default" }}
                                                onClick={s.onClick}
                                            >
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

                                {/* Actions */}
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
                                        <button className="btn btn-primary" style={{ padding: "8px 24px" }} onClick={openEditModal}>
                                            Edit Profile
                                        </button>
                                    ) : myWallet ? (
                                        <button
                                            className={`btn ${isFollowing ? "btn-ghost" : "btn-primary"}`}
                                            style={{ padding: "8px 24px" }}
                                            onClick={handleFollow}
                                            disabled={followLoading}
                                        >
                                            {followLoading ? "…" : isFollowing ? "Unfollow" : "Follow"}
                                        </button>
                                    ) : null}
                                    <span style={{ fontSize: "0.85rem", color: "var(--muted)", fontFamily: "monospace" }}>
                                        {wallet.slice(0, 6)}…{wallet.slice(-6)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Followers / Following popup */}
                    {(showFollowers || showFollowing) && (
                        <div className="glass" style={{ padding: "28px 32px", marginBottom: 28 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.1rem" }}>
                                    {showFollowers ? "Followers" : "Following"}
                                </h3>
                                <button
                                    className="btn btn-ghost"
                                    style={{ padding: "6px 16px", fontSize: "0.8rem" }}
                                    onClick={() => { setShowFollowers(false); setShowFollowing(false); }}
                                >
                                    Close
                                </button>
                            </div>
                            {listLoading ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                    {[1, 2, 3].map((i) => (
                                        <div key={i} className="skeleton" style={{ height: 44, borderRadius: 10 }} />
                                    ))}
                                </div>
                            ) : (showFollowers ? followersList : followingList).length === 0 ? (
                                <p style={{ color: "var(--muted)", fontSize: "0.9rem", textAlign: "center", padding: "20px 0" }}>
                                    {showFollowers ? "No followers yet." : "Not following anyone yet."}
                                </p>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                    {(showFollowers ? followersList : followingList).map((u) => (
                                        <a
                                            key={u.id}
                                            href={`/profile/${u.id}`}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 12,
                                                padding: "10px 14px",
                                                background: "var(--surface-hover)",
                                                borderRadius: 10,
                                                border: "1px solid var(--border)",
                                                textDecoration: "none",
                                                color: "var(--text)",
                                                transition: "border-color 0.2s",
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: 36,
                                                    height: 36,
                                                    borderRadius: "50%",
                                                    background: `linear-gradient(135deg, hsl(${u.id.charCodeAt(0) % 360},70%,40%), hsl(${(u.id.charCodeAt(0) + 80) % 360},80%,60%))`,
                                                    flexShrink: 0,
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    fontSize: "0.85rem",
                                                }}
                                            >
                                                <Music size={18} strokeWidth={1.5} />
                                            </div>
                                            <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>@{u.username}</span>
                                            <TapestryBadge username={u.username} size="sm" showLabel={false} />
                                        </a>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Edit Profile Modal */}
                    {showEdit && (
                        <div
                            style={{
                                position: "fixed",
                                inset: 0,
                                zIndex: 100,
                                background: "rgba(0,0,0,0.5)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                padding: 20,
                            }}
                            onClick={() => setShowEdit(false)}
                        >
                            <form
                                className="glass"
                                style={{ padding: "32px", maxWidth: 460, width: "100%", display: "flex", flexDirection: "column", gap: 18 }}
                                onClick={(e) => e.stopPropagation()}
                                onSubmit={handleSaveProfile}
                            >
                                <h2 style={{ fontFamily: "var(--font-display)", fontSize: "1.3rem", marginBottom: 4 }}>
                                    Edit Profile
                                </h2>
                                <div>
                                    <label style={{ fontSize: "0.78rem", color: "var(--muted)", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                        Username
                                    </label>
                                    <input
                                        type="text"
                                        value={editUsername}
                                        onChange={(e) => setEditUsername(e.target.value)}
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
                                        Image URL
                                    </label>
                                    <input
                                        type="text"
                                        value={editImageUrl}
                                        onChange={(e) => setEditImageUrl(e.target.value)}
                                        placeholder="https://example.com/image.jpg"
                                        style={{
                                            width: "100%",
                                            background: "var(--surface)",
                                            border: "1px solid var(--border)",
                                            borderRadius: 10,
                                            padding: "10px 14px",
                                            color: "var(--text)",
                                            fontSize: "0.95rem",
                                            outline: "none",
                                            marginBottom: 18,
                                        }}
                                    />
                                </div>
                                <div>
                                    <label style={{ fontSize: "0.78rem", color: "var(--muted)", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                        Bio
                                    </label>
                                    <textarea
                                        value={editBio}
                                        onChange={(e) => setEditBio(e.target.value)}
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
                                <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                                    <button type="button" className="btn btn-ghost" onClick={() => setShowEdit(false)}>
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn btn-primary" disabled={editSaving}>
                                        {editSaving ? "Saving…" : "Save Changes"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Tabs Navigation */}
                    <div style={{ display: "flex", gap: 32, borderBottom: "1px solid var(--border)", marginBottom: 32 }}>
                        {[
                            { id: "SONGS", label: "Songs" },
                            { id: "COMMENTS", label: "Comments" },
                        ].map((t) => (
                            <button
                                key={t.id}
                                onClick={() => setActiveTab(t.id as any)}
                                style={{
                                    background: "none",
                                    border: "none",
                                    padding: "0 0 16px 0",
                                    fontSize: "1.1rem",
                                    fontWeight: 700,
                                    fontFamily: "var(--font-display)",
                                    color: activeTab === t.id ? "var(--text)" : "var(--muted)",
                                    borderBottom: activeTab === t.id ? "2px solid #ec4899" : "2px solid transparent",
                                    cursor: "pointer",
                                    transition: "all 0.2s",
                                }}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    {activeTab === "SONGS" && (
                        <div>
                            {loadingSongs ? (
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20, paddingBottom: 80 }}>
                                    {[1, 2, 3].map((i) => (
                                        <div key={i} className="skeleton" style={{ height: 260, borderRadius: 20 }} />
                                    ))}
                                </div>
                            ) : songs.length === 0 ? (
                                <div className="glass" style={{ padding: "56px 40px", textAlign: "center", marginBottom: 80 }}>
                                    <div style={{ marginBottom: 16 }}><Music size={40} color="var(--muted)" strokeWidth={1.5} /></div>
                                    <h3 style={{ fontFamily: "var(--font-display)", marginBottom: 8 }}>No songs yet</h3>
                                    <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                                        {isSelf ? "Head to the Dashboard to create your first song." : "This artist hasn't published any songs yet."}
                                    </p>
                                </div>
                            ) : (
                                <div
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                                        gap: 20,
                                        paddingBottom: 80,
                                    }}
                                >
                                    {songs.map((s) => (
                                        <SongCard
                                            key={s.id}
                                            id={s.id}
                                            title={s.title}
                                            ownerWallet={wallet}
                                            ownerName={username}
                                            tapestryUsername={username}
                                            contributorCount={s.splits?.length ?? 0}
                                            status={s.status}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === "COMMENTS" && (
                        <div style={{ paddingBottom: 80 }}>
                            <div className="glass" style={{ padding: 32 }}>
                                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.2rem", marginBottom: 20 }}>
                                    Join the discussion
                                </h3>

                                <form onSubmit={handlePostComment} style={{ marginBottom: 32, display: "flex", gap: 16 }}>
                                    <input
                                        type="text"
                                        value={commentText}
                                        onChange={(e) => setCommentText(e.target.value)}
                                        placeholder="Write a comment..."
                                        style={{
                                            flex: 1,
                                            background: "var(--surface)",
                                            border: "1px solid var(--border)",
                                            padding: "12px 20px",
                                            borderRadius: 100,
                                            fontSize: "0.95rem",
                                            color: "var(--text)",
                                            outline: "none",
                                        }}
                                        disabled={!myWallet}
                                    />
                                    <button
                                        type="submit"
                                        className="btn btn-primary"
                                        disabled={!myWallet || !commentText.trim() || postingComment}
                                        style={{ borderRadius: 100, padding: "0 24px" }}
                                    >
                                        {postingComment ? "..." : "Post"}
                                    </button>
                                </form>

                                {loadingComments ? (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                        {[1, 2].map(i => (
                                            <div key={i} className="skeleton" style={{ height: 80, borderRadius: 16 }} />
                                        ))}
                                    </div>
                                ) : comments.length === 0 ? (
                                    <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted)" }}>
                                        <MessageSquare size={32} style={{ marginBottom: 12, opacity: 0.5 }} />
                                        <p>No comments yet. Be the first!</p>
                                    </div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                                        {comments.map((c: any) => (
                                            <div key={c.comment.id} style={{ display: "flex", gap: 16 }}>
                                                <div
                                                    style={{
                                                        width: 40,
                                                        height: 40,
                                                        borderRadius: "50%",
                                                        background: "var(--surface-hover)",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        overflow: "hidden",
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    {c.author.profileImage ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img
                                                            src={c.author.profileImage}
                                                            alt={c.author.username}
                                                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                                        />
                                                    ) : (
                                                        <UserCircle size={24} color="var(--muted)" />
                                                    )}
                                                </div>
                                                <div style={{ flex: 1 }}>
                                                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                                        <span style={{ fontWeight: 600, fontSize: "0.95rem" }}>
                                                            @{c.author.username}
                                                        </span>
                                                        <TapestryBadge username={c.author.username} size="sm" showLabel={false} />
                                                        <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                                                            {new Date(c.comment.createdAt).toLocaleDateString()}
                                                        </span>
                                                        {myWallet && c.author.walletAddress === myWallet && (
                                                            <button
                                                                onClick={() => handleDeleteComment(c.comment.id)}
                                                                style={{
                                                                    marginLeft: "auto",
                                                                    background: "none",
                                                                    border: "none",
                                                                    color: "#f87171",
                                                                    cursor: "pointer",
                                                                    padding: 4,
                                                                    opacity: 0.8,
                                                                }}
                                                                title="Delete comment"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                    <p style={{ fontSize: "0.95rem", lineHeight: 1.5, color: "var(--text)" }}>
                                                        {c.comment.text}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </>
    );
}
