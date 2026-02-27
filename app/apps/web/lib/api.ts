const API_BASE =
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

async function request<T>(
    path: string,
    options?: RequestInit
): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
        headers: { "Content-Type": "application/json" },
        ...options,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error ?? json?.message ?? "Request failed");
    return json;
}

// ─── Users ─────────────────────────────────────────────────────────────────────

export const Users = {
    sync: (body: {
        walletAddress: string;
        email?: string;
        name?: string;
        avatarUrl?: string;
    }) =>
        request<{ status: string; data: any }>("/users/sync", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    getProfile: (walletAddress: string) =>
        request<{ status: string; data: any }>(`/users/${walletAddress}`),
};

// ─── Songs ─────────────────────────────────────────────────────────────────────

export const Songs = {
    list: (params?: { ownerId?: string; status?: string }) => {
        const qs = new URLSearchParams(params as any).toString();
        return request<{ status: string; data: any[] }>(`/songs${qs ? `?${qs}` : ""}`);
    },
    get: (songId: string) =>
        request<{ status: string; data: any }>(`/songs/${songId}`),
    create: (body: { title: string; description?: string; price?: number; ownerRoyalty?: number; ownerId: string }) =>
        request<{ status: string; data: any }>("/songs", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    delete: (songId: string) =>
        request<{ status: string; data: any }>(`/songs/${songId}`, {
            method: "DELETE",
        }),
    addRevision: (
        songId: string,
        body: { versionName: string; lyrics?: string; audioUrl?: string }
    ) =>
        request<{ status: string; data: any }>(`/songs/${songId}/revisions`, {
            method: "POST",
            body: JSON.stringify(body),
        }),
    addContribution: (
        songId: string,
        body: {
            contributorId: string;
            role: "PRODUCER" | "VOCALIST" | "LYRICIST" | "ENGINEER" | "OTHER";
            content?: string;
            requestedCut?: number;
        }
    ) =>
        request<{ status: string; data: any }>(`/songs/${songId}/contributions`, {
            method: "POST",
            body: JSON.stringify(body),
        }),
    reviewContribution: (
        songId: string,
        contributionId: string,
        body: { status: "ACCEPTED" | "REJECTED"; reviewNotes?: string }
    ) =>
        request<{ status: string; data: any }>(`/songs/${songId}/contributions/${contributionId}/status`, {
            method: "PUT",
            body: JSON.stringify(body),
        }),
};

// ─── Finalization ──────────────────────────────────────────────────────────────

export const Finalization = {
    /** Build unsigned Anchor TX → returns base64 for Privy to sign */
    prepare: (songId: string) =>
        request<{ status: string; data: any }>(`/songs/${songId}/finalize`, {
            method: "POST",
        }),
    /** Record on-chain TX signature → marks song FINALIZED */
    confirm: (songId: string, txSignature: string) =>
        request<{ status: string; data: any }>(
            `/songs/${songId}/confirm-finalization`,
            {
                method: "POST",
                body: JSON.stringify({ txSignature }),
            }
        ),
    /** Build unsigned Anchor TX for buying a song */
    prepareBuy: (songId: string, buyerWallet: string) =>
        request<{ status: string; data: any }>(`/songs/${songId}/buy`, {
            method: "POST",
            body: JSON.stringify({ buyerWallet }),
        }),
    /** Record purchase in database after completion */
    confirmBuy: (songId: string, buyerWallet: string, txSignature: string) =>
        request<{ status: string; data: any }>(
            `/songs/${songId}/confirm-buy`,
            {
                method: "POST",
                body: JSON.stringify({ buyerWallet, txSignature }),
            }
        ),
    /** Build unsigned Anchor TX for update_song */
    prepareUpdate: (songId: string, price: number) =>
        request<{ status: string; data: any }>(`/songs/${songId}/update-song`, {
            method: "POST",
            body: JSON.stringify({ price }),
        }),
    /** Record update in database after completion */
    confirmUpdate: (songId: string, txSignature: string) =>
        request<{ status: string; data: any }>(
            `/songs/${songId}/confirm-update`,
            {
                method: "POST",
                body: JSON.stringify({ txSignature }),
            }
        ),
    prepareDelete: (songId: string) =>
        request<{ status: string; data: any }>(`/songs/${songId}/prepare-delete`, {
            method: "POST",
        }),
    confirmDelete: (songId: string, txSignature: string) =>
        request<{ status: string; data: any }>(
            `/songs/${songId}/confirm-delete`,
            {
                method: "POST",
                body: JSON.stringify({ txSignature }),
            }
        ),
    initPlatform: (adminWallet: string) =>
        request<{ status: string; data: any }>("/songs/init-platform", {
            method: "POST",
            body: JSON.stringify({ adminWallet }),
        }),
};

// ─── Tapestry Profiles ─────────────────────────────────────────────────────────

export const TapestryProfiles = {
    upsert: (body: {
        walletAddress: string;
        username: string;
        bio?: string;
        imageUrl?: string;
    }) =>
        request<{ data: any }>("/tapestry/profiles", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    getByWallet: (wallet: string) =>
        request<{ data: any }>(`/tapestry/profiles/${wallet}`),
    getByUsername: (username: string) =>
        request<{ data: any }>(`/tapestry/profiles/u/${username}`),
    update: (
        profileId: string,
        body: { username?: string; bio?: string; imageUrl?: string }
    ) =>
        request<{ data: any }>(`/tapestry/profiles/${profileId}`, {
            method: "PATCH",
            body: JSON.stringify(body),
        }),
};

// ─── Tapestry Social ───────────────────────────────────────────────────────────

export const TapestryFollow = {
    follow: (followerWallet: string, followedWallet: string) =>
        request<{ data: any }>("/tapestry/follow", {
            method: "POST",
            body: JSON.stringify({ followerWallet, followedWallet }),
        }),
    unfollow: (followerWallet: string, followedWallet: string) =>
        request<{ data: any }>("/tapestry/unfollow", {
            method: "POST",
            body: JSON.stringify({ followerWallet, followedWallet }),
        }),
    getFollowers: (profileId: string) =>
        request<{ data: any }>(`/tapestry/profiles/${profileId}/followers`),
    getFollowing: (profileId: string) =>
        request<{ data: any }>(`/tapestry/profiles/${profileId}/following`),
};

// ─── Tapestry Likes ────────────────────────────────────────────────────────────

export const TapestryLikes = {
    like: (songId: string, profileId: string) =>
        request<{ data: any }>(`/tapestry/songs/${songId}/likes`, {
            method: "POST",
            body: JSON.stringify({ profileId }),
        }),
    unlike: (songId: string, profileId: string) =>
        request<{ data: any }>(`/tapestry/songs/${songId}/likes`, {
            method: "DELETE",
            body: JSON.stringify({ profileId }),
        }),
    getForSong: (songId: string) =>
        request<{ data: any }>(`/tapestry/songs/${songId}/likes`),
};

// ─── Tapestry Comments ─────────────────────────────────────────────────────────

export const TapestryComments = {
    add: (songId: string, profileId: string, text: string) =>
        request<{ data: any }>(`/tapestry/songs/${songId}/comments`, {
            method: "POST",
            body: JSON.stringify({ profileId, text }),
        }),
    getBySong: (songId: string) =>
        request<{ data: any }>(`/tapestry/songs/${songId}/comments`),
    addProfileComment: (wallet: string, profileId: string, text: string) =>
        request<{ data: any }>(`/tapestry/profiles/${wallet}/comments`, {
            method: "POST",
            body: JSON.stringify({ profileId, text }),
        }),
    getByProfile: (wallet: string) =>
        request<{ data: any }>(`/tapestry/profiles/${wallet}/comments`),
    delete: (commentId: string) =>
        request<{ data: any }>(`/tapestry/comments/${commentId}`, {
            method: "DELETE",
        }),
};
