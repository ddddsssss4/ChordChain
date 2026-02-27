const TAPESTRY_BASE = "https://api.usetapestry.dev/api/v1";
const API_KEY = (): string => {
    const key = process.env.TAPESTRY_API_KEY;
    if (!key) throw new Error("TAPESTRY_API_KEY env var is not set");
    return key;
};

// ─── Profile ──────────────────────────────────────────────────────────────────

/**
 * Find or create a Tapestry profile tied to a Solana wallet.
 * Call this immediately after a user connects their wallet.
 */
export async function tapestryUpsertProfile(params: {
    walletAddress: string;
    username: string;
    bio?: string;
    imageUrl?: string;
}) {
    const res = await fetch(`${TAPESTRY_BASE}/profiles/findOrCreate?apiKey=${API_KEY()}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            walletAddress: params.walletAddress,
            username: params.username,
            bio: params.bio,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
            customProperties: [
                ...(params.imageUrl
                    ? [{ key: "profileImage", value: params.imageUrl }]
                    : []),
                { key: "app", value: "chordchain" },
            ],
        }),
    });

    if (!res.ok) {
        let errorText = await res.text();
        try {
            const parsed = JSON.parse(errorText);
            if (parsed.error === "Profile already exists with different id") {
                errorText = "The username you selected is already in use by someone else. Please choose a different one.";
            } else if (parsed.error) {
                errorText = parsed.error;
            }
        } catch (e) { } // Ignore parse errors
        throw new Error(errorText);
    }

    return res.json();
}

/**
 * Get a profile by wallet address. Returns profile data + socialCounts
 * (followers, following, posts, likes) — all real Tapestry numbers.
 */
export async function tapestryGetProfile(walletAddress: string) {
    const res = await fetch(
        `${TAPESTRY_BASE}/profiles?walletAddress=${walletAddress}&apiKey=${API_KEY()}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data ?? null;
}

/**
 * Get a profile by username.
 */
export async function tapestryGetProfileByUsername(username: string) {
    const res = await fetch(
        `${TAPESTRY_BASE}/profiles/${username}?apiKey=${API_KEY()}`
    );
    if (!res.ok) return null;
    return res.json();
}

/**
 * Update username, bio, or profile image on Tapestry.
 */
export async function tapestryUpdateProfile(params: {
    profileId: string;
    username?: string;
    bio?: string;
    imageUrl?: string;
}) {
    const res = await fetch(
        `${TAPESTRY_BASE}/profiles/${params.profileId}?apiKey=${API_KEY()}`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                username: params.username,
                bio: params.bio,
                ...(params.imageUrl
                    ? {
                        customProperties: [
                            { key: "profileImage", value: params.imageUrl },
                        ],
                    }
                    : {}),
            }),
        }
    );
    if (!res.ok) {
        let errorText = await res.text();
        try {
            const parsed = JSON.parse(errorText);
            if (parsed.error === "Profile already exists with different id") {
                errorText = "The username you selected is already in use by someone else. Please choose a different one.";
            } else if (parsed.error) {
                errorText = parsed.error;
            }
        } catch (e) { } // Ignore parse errors
        throw new Error(errorText);
    }
    return res.json();
}

// ─── Followers / Following ────────────────────────────────────────────────────

/**
 * Get the list of followers for a Tapestry profile.
 */
export async function tapestryGetFollowers(profileId: string, limit = 20, offset = 0) {
    const res = await fetch(
        `${TAPESTRY_BASE}/followers?profileId=${profileId}&limit=${limit}&offset=${offset}&apiKey=${API_KEY()}`
    );
    if (!res.ok) return { followers: [], pagination: null };
    return res.json();
}

/**
 * Get the list of profiles a user is following.
 */
export async function tapestryGetFollowing(profileId: string, limit = 20, offset = 0) {
    const res = await fetch(
        `${TAPESTRY_BASE}/following?profileId=${profileId}&limit=${limit}&offset=${offset}&apiKey=${API_KEY()}`
    );
    if (!res.ok) return { following: [], pagination: null };
    return res.json();
}

/**
 * Follow a user.
 */
export async function tapestryFollow(followerWallet: string, followedWallet: string) {
    const res = await fetch(`${TAPESTRY_BASE}/followers?apiKey=${API_KEY()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            followerWalletAddress: followerWallet,
            followedWalletAddress: followedWallet,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }),
    });
    if (!res.ok) throw new Error("Failed to follow");
    return res.json();
}

/**
 * Unfollow a user.
 */
export async function tapestryUnfollow(followerWallet: string, followedWallet: string) {
    const res = await fetch(`${TAPESTRY_BASE}/followers?apiKey=${API_KEY()}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            followerWalletAddress: followerWallet,
            followedWalletAddress: followedWallet,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }),
    });
    if (!res.ok) throw new Error("Failed to unfollow");
    return res.json();
}

// ─── Likes ────────────────────────────────────────────────────────────────────

/**
 * Like a song (contentId = our song's DB id).
 */
export async function tapestryLikeSong(profileId: string, songId: string) {
    const res = await fetch(`${TAPESTRY_BASE}/likes?apiKey=${API_KEY()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            profileId,
            contentId: `chordchain:song:${songId}`,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }),
    });
    if (!res.ok) throw new Error("Failed to like song");
    return res.json();
}

/**
 * Unlike a song.
 */
export async function tapestryUnlikeSong(profileId: string, songId: string) {
    const res = await fetch(`${TAPESTRY_BASE}/likes?apiKey=${API_KEY()}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            profileId,
            contentId: `chordchain:song:${songId}`,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }),
    });
    if (!res.ok) throw new Error("Failed to unlike song");
    return res.json();
}

/**
 * Get like count + list of likers for a song.
 */
export async function tapestryGetLikes(songId: string, limit = 20, offset = 0) {
    const contentId = encodeURIComponent(`chordchain:song:${songId}`);
    const res = await fetch(
        `${TAPESTRY_BASE}/likes?contentId=${contentId}&limit=${limit}&offset=${offset}&apiKey=${API_KEY()}`
    );
    if (!res.ok) return { likes: [], pagination: null, total: 0 };
    return res.json();
}

// ─── Comments ─────────────────────────────────────────────────────────────────

/**
 * Post a comment on a song.
 * profileId = the Tapestry profile ID of the commenter
 * songId    = our DB song id, used as contentId
 */
export async function tapestryAddComment(profileId: string, songId: string, text: string) {
    const res = await fetch(`${TAPESTRY_BASE}/comments?apiKey=${API_KEY()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            profileId,
            contentId: `chordchain:song:${songId}`,
            text,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }),
    });
    if (!res.ok) throw new Error("Failed to add comment");
    return res.json();
}

/**
 * Fetch all comments for a song, newest first.
 */
export async function tapestryGetComments(songId: string, limit = 30, offset = 0) {
    const contentId = encodeURIComponent(`chordchain:song:${songId}`);
    const res = await fetch(
        `${TAPESTRY_BASE}/comments?contentId=${contentId}&limit=${limit}&offset=${offset}&apiKey=${API_KEY()}`
    );
    if (!res.ok) return { comments: [], pagination: null };
    return res.json();
}

/**
 * Delete a comment by its Tapestry comment ID.
 */
export async function tapestryDeleteComment(commentId: string) {
    const res = await fetch(`${TAPESTRY_BASE}/comments/${commentId}?apiKey=${API_KEY()}`, {
        method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete comment");
    return res.json();
}

/**
 * Post a comment on a profile.
 * profileId = the Tapestry profile ID of the commenter
 * targetWallet = the wallet address of the profile being commented on
 */
export async function tapestryAddProfileComment(profileId: string, targetWallet: string, text: string) {
    const res = await fetch(`${TAPESTRY_BASE}/comments?apiKey=${API_KEY()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            profileId,
            contentId: `chordchain:profile:${targetWallet}`,
            text,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }),
    });
    if (!res.ok) throw new Error("Failed to add profile comment");
    return res.json();
}

/**
 * Fetch all comments for a profile, newest first.
 */
export async function tapestryGetProfileComments(targetWallet: string, limit = 30, offset = 0) {
    const contentId = encodeURIComponent(`chordchain:profile:${targetWallet}`);
    const res = await fetch(
        `${TAPESTRY_BASE}/comments?contentId=${contentId}&limit=${limit}&offset=${offset}&apiKey=${API_KEY()}`
    );
    if (!res.ok) return { comments: [], pagination: null };
    return res.json();
}
