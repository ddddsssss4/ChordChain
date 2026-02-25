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

// ─── Songs ─────────────────────────────────────────────────────────────────

export const Songs = {
    list: (params?: { ownerId?: string; status?: string }) => {
        const qs = new URLSearchParams(params as any).toString();
        return request<{ status: string; data: any[] }>(`/songs${qs ? `?${qs}` : ""}`);
    },
    get: (songId: string) =>
        request<{ status: string; data: any }>(`/songs/${songId}`),
    create: (body: { title: string; description?: string; ownerId: string }) =>
        request<{ status: string; data: any }>("/songs", {
            method: "POST",
            body: JSON.stringify(body),
        }),
};

// ─── Tapestry Profiles ─────────────────────────────────────────────────────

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
};

// ─── Tapestry Social ───────────────────────────────────────────────────────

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

// ─── Tapestry Likes ────────────────────────────────────────────────────────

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

// ─── Tapestry Comments ─────────────────────────────────────────────────────

export const TapestryComments = {
    add: (songId: string, profileId: string, text: string) =>
        request<{ data: any }>(`/tapestry/songs/${songId}/comments`, {
            method: "POST",
            body: JSON.stringify({ profileId, text }),
        }),
    getBySong: (songId: string) =>
        request<{ data: any }>(`/tapestry/songs/${songId}/comments`),
    delete: (commentId: string) =>
        request<{ data: any }>(`/tapestry/comments/${commentId}`, {
            method: "DELETE",
        }),
};
