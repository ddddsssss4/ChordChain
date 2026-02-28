"use client";

import { Navbar } from "../../../components/Navbar";
import { TapestryBadge } from "../../../components/TapestryBadge";
import Link from "next/link";
import {
  Songs,
  Finalization,
  TapestryLikes,
  TapestryComments,
  TapestryProfiles,
  TapestryFollow,
} from "../../../lib/api";
import { useParams, useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import {
  useWallets,
  useSignAndSendTransaction,
} from "@privy-io/react-auth/solana";
import { useEffect, useState, useCallback } from "react";
import { Heart, Zap, Headphones, Music, Trash2, UserPlus, UserMinus, MessageSquare } from "lucide-react";
import { toast } from "../../../components/Toast";
import bs58 from "bs58";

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

const ROLES = [
  "PRODUCER",
  "VOCALIST",
  "LYRICIST",
  "ENGINEER",
  "OTHER",
] as const;

// ── Helper: safely extract a base58 signature from Privy's result ──
function extractSignature(txResult: any): string {
  if (typeof txResult === "string") return txResult;
  if (txResult?.signature instanceof Uint8Array)
    return bs58.encode(txResult.signature);
  if (typeof txResult?.signature === "string") return txResult.signature;
  throw new Error("Could not extract signature from transaction result");
}

// ── Helper: decode a base64 transaction string to raw Uint8Array ──
// NOTE: We intentionally skip VersionedTransaction.deserialize() + re-serialize
// because that preserves the empty (all-zero) signature slot from the server,
// causing "Transaction simulation failed" with an unsigned transaction.
// Privy's signAndSendTransaction expects the raw bytes and handles signing itself.
function base64ToTxBytes(base64: string): Uint8Array {
  return Uint8Array.from(Buffer.from(base64, "base64"));
}

function SharesBar({
  splits,
}: {
  splits: { userId: string; fixedCut: number; user?: any }[];
}) {
  const totalCut = splits.reduce((acc, s) => acc + s.fixedCut, 0);
  return (
    <div>
      {totalCut > 0 && (
        <div
          style={{
            height: 10,
            borderRadius: 100,
            overflow: "hidden",
            display: "flex",
            marginBottom: 20,
          }}
        >
          {splits.map((s, i) => (
            <div
              key={s.userId}
              style={{
                flex: s.fixedCut,
                background: SPLIT_COLORS[i % SPLIT_COLORS.length],
              }}
            />
          ))}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {splits.map((s, i) => (
          <div
            key={s.userId}
            style={{ display: "flex", alignItems: "center", gap: 10 }}
          >
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: SPLIT_COLORS[i % SPLIT_COLORS.length],
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1 }}>
              <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                {s.user?.username ??
                  `${(s.user?.walletAddress || s.userId).slice(0, 6)}…`}
              </span>
            </div>
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 700,
                color: SPLIT_COLORS[i % SPLIT_COLORS.length],
                fontSize: "1rem",
              }}
            >
              {s.fixedCut} SOL
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SongPage() {
  const params = useParams();
  const router = useRouter();
  const songId = params?.songId as string;
  const { user, authenticated } = usePrivy();
  const { wallets } = useWallets();
  const { signAndSendTransaction } = useSignAndSendTransaction();

  // Get wallet address from user.linkedAccounts or from the wallets array
  const walletFromUser =
    (user?.linkedAccounts?.find(
      (a) => a.type === "wallet" && a.chainType === "solana"
    ) as any)?.address ||
    (user?.linkedAccounts?.find((a) => a.type === "wallet") as any)?.address ||
    null;

  const walletFromWallets = wallets[0]?.address;
  const wallet = walletFromUser || walletFromWallets || null;

  // Profile Creation (if wallet exists but no profile)
  const [createUsername, setCreateUsername] = useState("");
  const [creatingProfile, setCreatingProfile] = useState(false);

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

  // Owner profile & following state
  const [ownerProfile, setOwnerProfile] = useState<any>(null);
  const [isFollowingOwner, setIsFollowingOwner] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);

  // Revision form
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revVersionName, setRevVersionName] = useState("");
  const [revLyrics, setRevLyrics] = useState("");
  const [revAudioUrl, setRevAudioUrl] = useState("");
  const [revSaving, setRevSaving] = useState(false);
  const [revError, setRevError] = useState("");

  // Contribution form
  const [showContribForm, setShowContribForm] = useState(false);
  const [contribRole, setContribRole] =
    useState<(typeof ROLES)[number]>("PRODUCER");
  const [contribContent, setContribContent] = useState("");
  const [contribCut, setContribCut] = useState("");
  const [contribSaving, setContribSaving] = useState(false);
  const [contribError, setContribError] = useState("");

  // Buy Song
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState("");

  // Finalization
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState("");

  // Deletion
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Update Price
  const [showUpdatePrice, setShowUpdatePrice] = useState(false);
  const [newPrice, setNewPrice] = useState("");
  const [updatingPrice, setUpdatingPrice] = useState(false);
  const [updatePriceError, setUpdatePriceError] = useState("");

  const isOwner =
    wallet &&
    (song?.owner?.walletAddress?.toLowerCase() === wallet?.toLowerCase() ||
      song?.ownerId?.toLowerCase() === wallet?.toLowerCase());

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

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet || !createUsername.trim() || creatingProfile) return;
    setCreatingProfile(true);
    try {
      await TapestryProfiles.upsert({
        walletAddress: wallet,
        username: createUsername.trim(),
      });
      await loadMyProfile();
      toast.success("Profile created. You can now comment!");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCreatingProfile(false);
    }
  };

  const loadOwnerProfile = useCallback(async () => {
    if (!song) return;
    const ownerWallet = song.owner?.walletAddress || song.ownerId;
    if (!ownerWallet) return;
    try {
      const res = await TapestryProfiles.getByWallet(ownerWallet);
      setOwnerProfile(res.data?.profile);

      if (myProfile?.id && res.data?.profile?.id) {
        const followRes = await TapestryFollow.getFollowing(myProfile.id);
        const followingIds = (followRes.data?.profiles ?? []).map(
          (p: any) => p.id
        );
        setIsFollowingOwner(followingIds.includes(res.data.profile.id));
      }
    } catch { }
  }, [song, myProfile]);

  useEffect(() => {
    loadSong();
    loadLikes();
    loadComments();
  }, [loadSong, loadLikes, loadComments]);

  useEffect(() => {
    loadMyProfile();
  }, [loadMyProfile]);

  useEffect(() => {
    loadOwnerProfile();
  }, [loadOwnerProfile]);

  async function handleToggleFollow() {
    if (!wallet || !ownerProfile || followLoading) return;
    const ownerWallet = song.owner?.walletAddress || song.ownerId;
    setFollowLoading(true);
    try {
      if (isFollowingOwner) {
        await TapestryFollow.unfollow(wallet, ownerWallet);
        setIsFollowingOwner(false);
      } else {
        await TapestryFollow.follow(wallet, ownerWallet);
        setIsFollowingOwner(true);
      }
    } finally {
      setFollowLoading(false);
    }
  }

  async function toggleLike() {
    if (!myProfile?.id || likeLoading) return;
    setLikeLoading(true);
    try {
      if (liked) {
        await TapestryLikes.unlike(songId, myProfile.id);
        setLiked(false);
        setLikeCount((c) => Math.max(0, c - 1));
      } else {
        await TapestryLikes.like(songId, myProfile.id, song?.title);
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
      await TapestryComments.add(songId, myProfile.id, commentText.trim(), song?.title);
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
    if (contribSaving) return;
    if (!wallet) {
      setContribError("Please connect your wallet to contribute.");
      return;
    }
    setContribSaving(true);
    setContribError("");
    try {
      await Songs.addContribution(songId, {
        contributorId: wallet,
        role: contribRole,
        content: contribContent.trim() || undefined,
        requestedCut: contribCut.trim() ? parseFloat(contribCut) : undefined,
      });
      setContribContent("");
      setContribCut("");
      setShowContribForm(false);
      await loadSong();
    } catch (e: any) {
      setContribError(e.message);
    } finally {
      setContribSaving(false);
    }
  }

  async function handleReviewContribution(
    contributionId: string,
    status: "ACCEPTED" | "REJECTED"
  ) {
    if (
      !confirm(
        `Are you sure you want to ${status.toLowerCase()} this contribution?`
      )
    )
      return;
    try {
      await Songs.reviewContribution(songId, contributionId, { status });
      await loadSong();
    } catch (e: any) {
      alert(e.message);
    }
  }

  // ── Finalization ──
  // FIX: Previously used VersionedTransaction.deserialize() + re-serialize which
  // preserved the empty (all-zero) signature slot from the server, causing
  // "Transaction simulation failed". Now we pass raw bytes directly to Privy
  // so it can sign and send correctly.
  async function handleFinalize() {
    if (finalizing) return;
    setFinalizing(true);
    setFinalizeError("");
    try {
      // Step 1: Get unsigned transaction from server
      const prepRes = await Finalization.prepare(songId);
      const txBase64 =
        prepRes.data?.transactionBase64 || prepRes.data?.transaction;

      if (!txBase64) {
        setFinalizeError("No transaction returned from server.");
        return;
      }

      // Step 2: Find the active Solana wallet
      const solanaWallet: any =
        wallets.find(
          (w: any) => w.address?.toLowerCase() === wallet?.toLowerCase()
        ) ||
        wallets.find((w: any) => w.chainType?.toLowerCase() === "solana") ||
        wallets[0];

      if (!solanaWallet) {
        setFinalizeError("No Solana wallet connected.");
        return;
      }

      // Step 3: Decode base64 → raw Uint8Array (DO NOT deserialize/re-serialize)
      // Re-serializing via VersionedTransaction preserves the empty signature
      // slot, which causes simulation to fail with an "unsigned" transaction.
      const txBytes = base64ToTxBytes(txBase64);

      // Step 4: Privy signs and sends the raw transaction bytes
      const txResult: any = await signAndSendTransaction({
        transaction: txBytes,
        wallet: solanaWallet,
      });

      // Step 5: Safely extract signature (handles string or Uint8Array)
      const signature = extractSignature(txResult);

      // Step 6: Confirm with backend
      await Finalization.confirm(songId, signature);
      await loadSong();
    } catch (e: any) {
      // Log full error details to help debug simulation failures
      console.error("Finalize error:", e);

      setFinalizeError(e.message ?? "Transaction failed");
    } finally {
      setFinalizing(false);
    }
  }

  // ── Purchase ──
  // FIX: Same fix as handleFinalize — pass raw bytes directly instead of
  // deserializing and re-serializing via VersionedTransaction.
  async function handleBuy() {
    if (!wallet) {
      setBuyError("Please connect your wallet first.");
      return;
    }
    if (buying) return;
    setBuying(true);
    setBuyError("");
    try {
      // Step 1: Get unsigned transaction from server
      const prepRes = await Finalization.prepareBuy(songId, wallet);
      const txBase64 = prepRes.data?.transactionBase64;

      if (!txBase64) {
        setBuyError("No transaction returned from server.");
        return;
      }

      // Step 2: Find the active Solana wallet
      const solanaWallet: any =
        wallets.find(
          (w: any) => w.address?.toLowerCase() === wallet?.toLowerCase()
        ) ||
        wallets.find((w: any) => w.chainType?.toLowerCase() === "solana") ||
        wallets[0];

      if (!solanaWallet) {
        setBuyError("No Solana wallet connected.");
        return;
      }

      // Step 3: Decode base64 → raw Uint8Array (DO NOT deserialize/re-serialize)
      const txBytes = base64ToTxBytes(txBase64);

      // Step 4: Privy signs and sends
      const txResult: any = await signAndSendTransaction({
        transaction: txBytes,
        wallet: solanaWallet,
      });

      // Step 5: Extract signature if needed for any post-buy confirmation
      const signature = extractSignature(txResult);
      console.log("Buy tx signature:", signature);

      // Step 6: Confirm purchase with backend to store purchase record
      await Finalization.confirmBuy(songId, wallet, signature);

      alert("Song purchased successfully!");
      await loadSong();
    } catch (e: any) {
      console.error("Buy error:", e);
      console.error("Error cause:", e?.cause);
      console.error("Program logs:", e?.cause?.logs);
      setBuyError(e.message ?? "Purchase failed");
    } finally {
      setBuying(false);
    }
  }

  // ── Update Price ──
  async function handleUpdatePrice() {
    if (!wallet) return;
    if (updatingPrice) return;
    if (!newPrice || isNaN(Number(newPrice))) {
      setUpdatePriceError("Please enter a valid price");
      return;
    }

    setUpdatingPrice(true);
    setUpdatePriceError("");
    try {
      const prepRes = await Finalization.prepareUpdate(songId, Number(newPrice));
      const txBase64 = prepRes.data?.transactionBase64;

      if (!txBase64) {
        setUpdatePriceError("No transaction returned from server.");
        return;
      }

      const solanaWallet: any =
        wallets.find(
          (w: any) => w.address?.toLowerCase() === wallet?.toLowerCase()
        ) ||
        wallets.find((w: any) => w.chainType?.toLowerCase() === "solana") ||
        wallets[0];

      if (!solanaWallet) {
        setUpdatePriceError("No Solana wallet connected.");
        return;
      }

      const txBytes = base64ToTxBytes(txBase64);

      const txResult: any = await signAndSendTransaction({
        transaction: txBytes,
        wallet: solanaWallet,
      });

      const signature = extractSignature(txResult);
      console.log("Update tx signature:", signature);

      await Finalization.confirmUpdate(songId, signature);

      alert("Price updated successfully!");
      setShowUpdatePrice(false);
      setNewPrice("");
      await loadSong();
    } catch (e: any) {
      console.error("Update price error:", e);
      setUpdatePriceError(e.message ?? "Update failed");
    } finally {
      setUpdatingPrice(false);
    }
  }

  // ── Render ──

  if (songLoading) {
    return (
      <>
        <Navbar />
        <main style={{ paddingTop: 100, minHeight: "100vh" }}>
          <div className="container" style={{ maxWidth: 860 }}>
            <div
              className="skeleton"
              style={{ height: 60, borderRadius: 12, marginBottom: 24 }}
            />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 20,
              }}
            >
              <div
                className="skeleton"
                style={{ height: 240, borderRadius: 20 }}
              />
              <div
                className="skeleton"
                style={{ height: 240, borderRadius: 20 }}
              />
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
        <main
          style={{ paddingTop: 120, textAlign: "center", minHeight: "100vh" }}
        >
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "2rem" }}>
            Song not found
          </h1>
        </main>
      </>
    );
  }

  const statusStyle = STATUS_COLORS[song.status] ?? STATUS_COLORS.DRAFT;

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

  // ── Delete Song ──
  async function handleDelete() {
    if (!wallet) return;
    if (!confirm("Are you sure you want to delete this song? This action cannot be undone.")) return;

    setDeleting(true);
    setDeleteError("");
    try {
      if (song.status === "DRAFT") {
        await Songs.delete(songId);
        alert("Draft deleted successfully.");
        router.push("/dashboard");
      } else if (song.status === "FINALIZED") {
        const prepRes = await Finalization.prepareDelete(songId);
        const txBase64 = prepRes.data?.transactionBase64;

        if (!txBase64) {
          throw new Error("No transaction returned from server.");
        }

        const solanaWallet: any =
          wallets.find(
            (w: any) => w.address?.toLowerCase() === wallet?.toLowerCase()
          ) ||
          wallets.find((w: any) => w.chainType?.toLowerCase() === "solana") ||
          wallets[0];

        if (!solanaWallet) {
          throw new Error("No Solana wallet connected.");
        }

        const txBytes = base64ToTxBytes(txBase64);
        const txResult: any = await signAndSendTransaction({
          transaction: txBytes,
          wallet: solanaWallet,
        });
        const signature = extractSignature(txResult);
        await Finalization.confirmDelete(songId, signature);

        alert("Song deleted successfully from blockchain.");
        router.push("/dashboard");
      } else {
        throw new Error("Cannot delete a song that is pending finalization.");
      }
    } catch (e: any) {
      console.error("Delete error:", e);
      setDeleteError(e.message ?? "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: 100, minHeight: "100vh", paddingBottom: 80 }}>
        <div className="container" style={{ maxWidth: 860 }}>
          {/* Header */}
          <div style={{ marginBottom: 32 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                marginBottom: 10,
                flexWrap: "wrap",
              }}
            >
              <h1
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(1.8rem,4vw,2.8rem)",
                  fontWeight: 800,
                }}
              >
                {song.title}
              </h1>
              <span
                style={{
                  ...statusStyle,
                  padding: "4px 12px",
                  borderRadius: 100,
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                {song.status.replace("_", " ")}
              </span>
              {song.price != null && (
                <span
                  style={{
                    background: "rgba(16,185,129,0.15)",
                    color: "#10b981",
                    padding: "4px 12px",
                    borderRadius: 100,
                    fontSize: "0.85rem",
                    fontWeight: 700,
                  }}
                >
                  {song.price} SOL
                </span>
              )}
            </div>

            {/* Owner Details Block */}
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20 }}>
              <Link
                href={`/profile/${song.owner?.walletAddress || song.ownerId}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  textDecoration: "none",
                  cursor: "pointer",
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: `linear-gradient(135deg, hsl(${(song.ownerId?.charCodeAt(0) ?? 0) % 360
                      },70%,55%), hsl(${((song.ownerId?.charCodeAt(0) ?? 0) + 40) % 360
                      },80%,65%))`,
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {ownerProfile?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ownerProfile.imageUrl}
                      alt={song.owner?.username || "Owner"}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : null}
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span
                    style={{
                      fontSize: "1.05rem",
                      fontWeight: 600,
                      color: "var(--text)",
                    }}
                  >
                    {song.owner?.username ||
                      (song.ownerId
                        ? `${song.ownerId.slice(0, 4)}…${song.ownerId.slice(-4)}`
                        : "Unknown")}
                  </span>
                  {ownerProfile?.username && (
                    <TapestryBadge username={ownerProfile.username} size="sm" />
                  )}
                </div>
              </Link>
              {!isOwner && ownerProfile && (
                <button
                  onClick={handleToggleFollow}
                  disabled={followLoading}
                  style={{
                    background: isFollowingOwner ? "rgba(255,255,255,0.1)" : "#ec4899",
                    color: isFollowingOwner ? "var(--text)" : "#fff",
                    border: "none",
                    padding: "6px 14px",
                    borderRadius: 100,
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    cursor: followLoading ? "not-allowed" : "pointer",
                    opacity: followLoading ? 0.7 : 1,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    marginLeft: 8,
                    transition: "all 0.2s",
                  }}
                >
                  {isFollowingOwner ? (
                    <>
                      <UserMinus size={14} /> Unfollow
                    </>
                  ) : (
                    <>
                      <UserPlus size={14} /> Follow
                    </>
                  )}
                </button>
              )}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
                marginBottom: 20,
              }}
            >
              {song.status === "FINALIZED" && !isOwner && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    marginLeft: 10,
                  }}
                >
                  {song.purchases?.some(
                    (p: any) =>
                      p.user?.walletAddress?.toLowerCase() === wallet?.toLowerCase()
                  ) ? (
                    <span
                      style={{
                        background: "rgba(139,92,246,0.15)",
                        color: "#8b5cf6",
                        border: "1px solid rgba(139,92,246,0.3)",
                        padding: "8px 24px",
                        borderRadius: 100,
                        fontWeight: 700,
                        fontSize: "0.95rem",
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Zap size={16} /> Owner
                    </span>
                  ) : (
                    <>
                      <button
                        onClick={handleBuy}
                        disabled={buying}
                        style={{
                          background: "linear-gradient(135deg, #10b981, #34d399)",
                          color: "#fff",
                          border: "none",
                          padding: "8px 24px",
                          borderRadius: 100,
                          fontWeight: 700,
                          fontSize: "0.95rem",
                          cursor: buying ? "not-allowed" : "pointer",
                          opacity: buying ? 0.7 : 1,
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        {buying ? "Processing..." : "Buy Song"}
                      </button>
                      {buyError && (
                        <span
                          style={{
                            color: "#f87171",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                          }}
                        >
                          {buyError}
                        </span>
                      )}
                    </>
                  )}
                </div>
              )}
              {song.status === "FINALIZED" && isOwner && (
                <div style={{ marginLeft: 10 }}>
                  <button
                    onClick={() => setShowUpdatePrice(!showUpdatePrice)}
                    style={{
                      background: "rgba(139,92,246,0.15)",
                      color: "#8b5cf6",
                      border: "1px solid rgba(139,92,246,0.3)",
                      padding: "8px 24px",
                      borderRadius: 100,
                      fontWeight: 700,
                      fontSize: "0.95rem",
                      cursor: "pointer",
                    }}
                  >
                    Update Price
                  </button>
                </div>
              )}
              {isOwner && song.status !== "FINALIZATION_PENDING" && (
                <div style={{ marginLeft: 10 }}>
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    style={{
                      background: "rgba(239,68,68,0.15)",
                      color: "#ef4444",
                      border: "1px solid rgba(239,68,68,0.3)",
                      padding: "8px 24px",
                      borderRadius: 100,
                      fontWeight: 700,
                      fontSize: "0.95rem",
                      cursor: deleting ? "not-allowed" : "pointer",
                      opacity: deleting ? 0.7 : 1,
                    }}
                  >
                    {deleting ? "Deleting..." : "Delete Song"}
                  </button>
                  {deleteError && (
                    <div style={{ color: "#f87171", fontSize: "0.75rem", marginTop: 4, position: "absolute" }}>
                      {deleteError}
                    </div>
                  )}
                </div>
              )}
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
                  background: liked
                    ? "rgba(236,72,153,0.12)"
                    : "var(--surface)",
                  color: liked ? "#ec4899" : "var(--muted)",
                  cursor: myProfile ? "pointer" : "not-allowed",
                  fontSize: "0.9rem",
                  fontWeight: 600,
                  transition: "all 0.2s",
                }}
              >
                {liked ? (
                  <Heart size={16} fill="#ec4899" />
                ) : (
                  <Heart size={16} />
                )}{" "}
                {likeCount}
              </button>
            </div>
            {song.description && (
              <p style={{ color: "var(--muted)", lineHeight: 1.6 }}>
                {song.description}
              </p>
            )}
          </div>

          {/* Top two columns: Splits + On-Chain */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 20,
              marginBottom: 28,
            }}
          >
            {/* Splits */}
            <div className="glass" style={{ padding: 28 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 18,
                }}
              >
                <h2 style={sectionTitle}>Royalty Splits</h2>
              </div>
              {song.splits?.length > 0 ? (
                <SharesBar splits={song.splits} />
              ) : (
                <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                  No splits defined yet. Accept contributions to set up splits.
                </p>
              )}
            </div>

            {/* On-chain record */}
            <div className="glass" style={{ padding: 28 }}>
              <h2 style={sectionTitle}>On-Chain Record</h2>
              {song.onChainTxId ? (
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 12 }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "0.7rem",
                        color: "var(--muted)",
                        marginBottom: 4,
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                      }}
                    >
                      TX Signature
                    </div>
                    <span
                      style={{
                        fontFamily: "monospace",
                        fontSize: "0.72rem",
                        color: "#4ade80",
                        wordBreak: "break-all",
                      }}
                    >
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
                  <p
                    style={{
                      color: "var(--muted)",
                      fontSize: "0.85rem",
                      marginBottom: 16,
                    }}
                  >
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
                        {finalizing ? (
                          "Finalizing…"
                        ) : (
                          <>
                            <Zap size={16} /> Finalize On-Chain
                          </>
                        )}
                      </button>
                      {finalizeError && (
                        <p
                          style={{
                            color: "#f87171",
                            fontSize: "0.82rem",
                            marginTop: 10,
                          }}
                        >
                          {finalizeError}
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Revisions & Contributions side-by-side */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 20,
              marginBottom: 28,
            }}
          >
            {/* Revisions */}
            <div className="glass" style={{ padding: 28 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 18,
                }}
              >
                <h2 style={sectionTitle}>Revisions</h2>
                {isOwner && (
                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: "0.78rem", padding: "5px 14px" }}
                    onClick={() => setShowRevisionForm((v) => !v)}
                  >
                    {showRevisionForm ? "Cancel" : "+ Add"}
                  </button>
                )}
              </div>

              {showRevisionForm && (
                <form
                  onSubmit={handleAddRevision}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                    marginBottom: 18,
                    paddingBottom: 18,
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div>
                    <label style={labelStyle}>Version Name *</label>
                    <input
                      type="text"
                      value={revVersionName}
                      onChange={(e) => setRevVersionName(e.target.value)}
                      placeholder="e.g. v1.0-demo"
                      required
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Lyrics</label>
                    <textarea
                      value={revLyrics}
                      onChange={(e) => setRevLyrics(e.target.value)}
                      placeholder="Paste lyrics here…"
                      rows={4}
                      style={{ ...inputStyle, resize: "vertical" }}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Audio URL (IPFS, etc.)</label>
                    <input
                      type="url"
                      value={revAudioUrl}
                      onChange={(e) => setRevAudioUrl(e.target.value)}
                      placeholder="https://..."
                      style={inputStyle}
                    />
                  </div>
                  {revError && (
                    <p style={{ color: "#f87171", fontSize: "0.82rem" }}>
                      {revError}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ alignSelf: "flex-end" }}
                    disabled={revSaving}
                  >
                    {revSaving ? "Saving…" : "Add Revision"}
                  </button>
                </form>
              )}

              {song.revisions?.length > 0 ? (
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 12 }}
                >
                  {song.revisions.map((r: any, i: number) => (
                    <div
                      key={r.id ?? i}
                      style={{
                        padding: "14px 16px",
                        background: "var(--surface-hover)",
                        borderRadius: 12,
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 6,
                        }}
                      >
                        <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>
                          {r.versionName}
                        </span>
                        <span
                          style={{ fontSize: "0.72rem", color: "var(--muted)" }}
                        >
                          {r.createdAt
                            ? new Date(r.createdAt).toLocaleDateString()
                            : ""}
                        </span>
                      </div>
                      {r.lyrics && (
                        <p
                          style={{
                            fontSize: "0.82rem",
                            color: "var(--muted)",
                            whiteSpace: "pre-wrap",
                            maxHeight: 80,
                            overflow: "hidden",
                          }}
                        >
                          {r.lyrics.slice(0, 200)}
                          {r.lyrics.length > 200 ? "…" : ""}
                        </p>
                      )}
                      {r.audioUrl && (
                        <a
                          href={r.audioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: "0.8rem",
                            color: "#7c3aed",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                          }}
                        >
                          <Headphones size={14} /> Audio link ↗
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                  No revisions yet.
                </p>
              )}
            </div>

            {/* Contributions */}
            {(song.status === "DRAFT" || song.status === "FINALIZED") && (
              <div className="glass" style={{ padding: 28, marginTop: 40 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 18,
                  }}
                >
                  <h2 style={sectionTitle}>Contributors</h2>
                  {!isOwner && (
                    <button
                      className="btn btn-ghost"
                      style={{ fontSize: "0.78rem", padding: "5px 14px" }}
                      onClick={() => setShowContribForm((v) => !v)}
                    >
                      {showContribForm ? "Cancel" : "+ Contribute"}
                    </button>
                  )}
                </div>

                {showContribForm && (
                  <form
                    onSubmit={handleAddContribution}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                      marginBottom: 18,
                      paddingBottom: 18,
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <label style={labelStyle}>Role *</label>
                      <select
                        value={contribRole}
                        onChange={(e) =>
                          setContribRole(e.target.value as (typeof ROLES)[number])
                        }
                        style={{ ...inputStyle, cursor: "pointer" }}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Notes</label>
                      <input
                        type="text"
                        value={contribContent}
                        onChange={(e) => setContribContent(e.target.value)}
                        placeholder="What did they work on?"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>
                        Requested Cut (SOL, Optional)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={contribCut}
                        onChange={(e) => setContribCut(e.target.value)}
                        placeholder="e.g. 0.5"
                        style={inputStyle}
                      />
                    </div>
                    {contribError && (
                      <p style={{ color: "#f87171", fontSize: "0.82rem" }}>
                        {contribError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="btn btn-primary"
                      style={{ alignSelf: "flex-end" }}
                      disabled={contribSaving}
                    >
                      {contribSaving ? "Saving…" : "Add Contributor"}
                    </button>
                  </form>
                )}

                {song.contributions?.length > 0 ? (
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 10 }}
                  >
                    {song.contributions.map((c: any, i: number) => (
                      <div
                        key={c.id ?? i}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 12,
                          padding: "12px 14px",
                          background: "var(--surface-hover)",
                          borderRadius: 10,
                          border: "1px solid var(--border)",
                        }}
                      >
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            marginTop: 4,
                            borderRadius: "50%",
                            background: `linear-gradient(135deg, hsl(${c.contributorId.charCodeAt(0) % 360
                              },70%,40%), hsl(${(c.contributorId.charCodeAt(0) + 80) % 360
                              },80%,60%))`,
                            flexShrink: 0,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "0.85rem",
                          }}
                        >
                          <Music size={18} strokeWidth={1.5} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: "0.85rem",
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              flexWrap: "wrap",
                            }}
                          >
                            {c.contributorId.slice(0, 6)}…
                            {c.contributorId.slice(-4)}
                            {c.requestedCut != null && (
                              <span
                                style={{
                                  color: "#a855f7",
                                  fontSize: "0.75rem",
                                  fontWeight: 700,
                                }}
                              >
                                {c.requestedCut} SOL
                              </span>
                            )}
                            <span
                              style={{
                                fontSize: "0.65rem",
                                padding: "2px 6px",
                                borderRadius: 4,
                                background: "rgba(255,255,255,0.1)",
                                textTransform: "uppercase",
                              }}
                            >
                              {c.status}
                            </span>
                          </div>
                          <div
                            style={{ fontSize: "0.75rem", color: "var(--muted)" }}
                          >
                            {c.role}
                            {c.content ? ` • ${c.content}` : ""}
                          </div>
                        </div>
                        {isOwner && c.status === "PENDING" && (
                          <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewContribution(c.id, "ACCEPTED")
                              }
                              style={{
                                background: "#22c55e",
                                color: "white",
                                padding: "4px 8px",
                                borderRadius: 6,
                                border: "none",
                                fontSize: "0.7rem",
                                cursor: "pointer",
                                fontWeight: "bold",
                              }}
                            >
                              ✓
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewContribution(c.id, "REJECTED")
                              }
                              style={{
                                background: "#ef4444",
                                color: "white",
                                padding: "4px 8px",
                                borderRadius: 6,
                                border: "none",
                                fontSize: "0.7rem",
                                cursor: "pointer",
                                fontWeight: "bold",
                              }}
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                    No contributors yet.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ── Comments Section (from Tapestry) ─── */}
          <div className="glass" style={{ padding: 32, marginTop: 40 }}>
            <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.2rem", marginBottom: 20 }}>
              Join the discussion
            </h3>

            {/* Post comment input */}
            {myProfile ? (
              <form onSubmit={postComment} style={{ marginBottom: 32, display: "flex", gap: 16 }}>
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
                  disabled={posting}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={posting || !commentText.trim()}
                  style={{ borderRadius: 100, padding: "0 24px" }}
                >
                  {posting ? "..." : "Post"}
                </button>
              </form>
            ) : wallet ? (
              <div style={{ marginBottom: 32, padding: "20px", background: "var(--surface)", border: "1px solid #3b82f640", borderRadius: 12 }}>
                <h4 style={{ fontSize: "0.95rem", fontWeight: 600, marginBottom: 8, color: "var(--text)" }}>Create a Profile to Comment</h4>
                <p style={{ fontSize: "0.85rem", color: "var(--muted)", marginBottom: 16 }}>
                  You need a username linked to your wallet before you can join the discussion.
                </p>
                <form onSubmit={handleCreateProfile} style={{ display: "flex", gap: 12 }}>
                  <input
                    type="text"
                    value={createUsername}
                    onChange={(e) => setCreateUsername(e.target.value)}
                    placeholder="Choose a username..."
                    disabled={creatingProfile}
                    style={{
                      flex: 1,
                      background: "rgba(0,0,0,0.2)",
                      border: "1px solid var(--border)",
                      padding: "10px 16px",
                      borderRadius: 8,
                      fontSize: "0.9rem",
                      color: "var(--text)",
                      outline: "none",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={creatingProfile || !createUsername.trim()}
                    className="btn btn-primary"
                    style={{ padding: "0 20px", borderRadius: 8, fontSize: "0.9rem" }}
                  >
                    {creatingProfile ? "Creating..." : "Create"}
                  </button>
                </form>
              </div>
            ) : (
              <p
                style={{
                  color: "var(--muted)",
                  fontSize: "0.85rem",
                  marginBottom: 32,
                }}
              >
                Connect your wallet to leave a comment.
              </p>
            )}

            {/* Comments list */}
            {commentsLoading ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="skeleton"
                    style={{ height: 80, borderRadius: 16 }}
                  />
                ))}
              </div>
            ) : comments.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "40px 0",
                  color: "var(--muted)",
                }}
              >
                <MessageSquare size={32} style={{ marginBottom: 12, opacity: 0.5 }} />
                <p>No comments yet. Be the first!</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                {comments.map((c) => (
                  <div
                    key={c.comment.id}
                    style={{
                      display: "flex",
                      gap: 16,
                    }}
                  >
                    {/* Avatar */}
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
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: "100%",
                            height: "100%",
                            background: `linear-gradient(135deg, hsl(${c.author.id.charCodeAt(0) % 360
                              },70%,40%), hsl(${(c.author.id.charCodeAt(0) + 80) % 360
                              },80%,60%))`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "0.9rem",
                            color: "rgba(255,255,255,0.8)",
                          }}
                        >
                          <Music size={18} strokeWidth={1.5} />
                        </div>
                      )}
                    </div>

                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: "0.95rem" }}>
                          @{c.author.username}
                        </span>
                        <TapestryBadge
                          username={c.author.username}
                          size="sm"
                          showLabel={false}
                        />
                        <span
                          style={{ fontSize: "0.8rem", color: "var(--muted)" }}
                        >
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
                              padding: 4,
                              opacity: 0.8,
                            }}
                            title="Delete comment"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                      <p
                        style={{
                          fontSize: "0.95rem",
                          lineHeight: 1.5,
                          color: "var(--text)",
                        }}
                      >
                        {c.comment.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Transaction History ── */}
          {song.purchases && song.purchases.length > 0 && (
            <div className="glass" style={{ padding: "28px 32px", marginTop: 40 }}>
              <h2
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "1.1rem",
                  marginBottom: 24,
                  color: "var(--muted)",
                }}
              >
                Transaction History
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {song.purchases.map((p: any) => (
                  <div
                    key={p.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "16px",
                      background: "var(--surface)",
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: "0.95rem",
                          marginBottom: 4,
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        {p.user?.walletAddress?.slice(0, 6)}...
                        {p.user?.walletAddress?.slice(-4)}
                        <span
                          style={{
                            fontSize: "0.7rem",
                            background: "rgba(16,185,129,0.15)",
                            color: "#10b981",
                            padding: "2px 8px",
                            borderRadius: 100,
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                          }}
                        >
                          Purchased
                        </span>
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                        {new Date(p.purchasedAt).toLocaleString()}
                      </div>
                    </div>
                    {p.txSignature && (
                      <a
                        href={`https://explorer.solana.com/tx/${p.txSignature}?cluster=devnet`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          color: "#8b5cf6",
                          fontSize: "0.85rem",
                          fontWeight: 600,
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        View Tx ↗
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </main>
    </>
  );
}