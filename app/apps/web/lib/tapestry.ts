import axios from "axios";

const BASE = "https://api.usetapestry.dev/api/v1";
const apiKey = () => process.env.NEXT_PUBLIC_TAPESTRY_API_KEY ?? "";

// ─── Profiles ────────────────────────────────────────────────────────────────

/**
 * Find or create a Tapestry profile tied to a Solana wallet.
 * Call this immediately after a user connects their wallet.
 */
export async function upsertProfile(params: {
    walletAddress: string;
    username: string;
    bio?: string;
    imageUrl?: string;
}) {
    const { data } = await axios.post(
        `${BASE}/profiles/findOrCreate`,
        {
            walletAddress: params.walletAddress,
            username: params.username,
            bio: params.bio,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
            properties: params.imageUrl
                ? [{ key: "profileImage", value: params.imageUrl }]
                : [],
        },
        { params: { apiKey: apiKey() } }
    );
    return data;
}

/**
 * Get a profile by wallet address.
 * Returns { profile, socialCounts } or null if not found.
 */
export async function getProfileByWallet(walletAddress: string) {
    try {
        const { data } = await axios.get(`${BASE}/profiles/`, {
            params: { walletAddress, apiKey: apiKey() },
        });
        return data ?? null;
    } catch {
        return null;
    }
}

/**
 * Get a profile by username.
 */
export async function getProfileByUsername(username: string) {
    try {
        const { data } = await axios.get(`${BASE}/profiles/${username}`, {
            params: { apiKey: apiKey() },
        });
        return data ?? null;
    } catch {
        return null;
    }
}

/**
 * Update a Tapestry profile (username, bio, image).
 */
export async function updateProfile(params: {
    profileId: string;
    username?: string;
    bio?: string;
    imageUrl?: string;
}) {
    const body: Record<string, any> = {};
    if (params.username) body.username = params.username;
    if (params.bio) body.bio = params.bio;
    if (params.imageUrl)
        body.properties = [{ key: "profileImage", value: params.imageUrl }];

    const { data } = await axios.put(
        `${BASE}/profiles/${params.profileId}`,
        body,
        { params: { apiKey: apiKey() } }
    );
    return data;
}

// ─── Followers / Following ────────────────────────────────────────────────────

/**
 * Follow a user.
 */
export async function follow(followerWallet: string, followedWallet: string) {
    const { data } = await axios.post(
        `${BASE}/followers/add`,
        {
            followerWalletAddress: followerWallet,
            followedWalletAddress: followedWallet,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        },
        { params: { apiKey: apiKey() } }
    );
    return data;
}

/**
 * Unfollow a user.
 */
export async function unfollow(followerWallet: string, followedWallet: string) {
    const { data } = await axios.post(
        `${BASE}/followers/remove`,
        {
            followerWalletAddress: followerWallet,
            followedWalletAddress: followedWallet,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        },
        { params: { apiKey: apiKey() } }
    );
    return data;
}

/**
 * Get followers list for a profile.
 */
export async function getFollowers(profileId: string, limit = 20, offset = 0) {
    try {
        const { data } = await axios.get(`${BASE}/profiles/${profileId}/followers`, {
            params: { limit, offset, apiKey: apiKey() },
        });
        return data ?? { profiles: [] };
    } catch {
        return { profiles: [] };
    }
}

/**
 * Get following list for a profile.
 */
export async function getFollowing(profileId: string, limit = 20, offset = 0) {
    try {
        const { data } = await axios.get(`${BASE}/profiles/${profileId}/following`, {
            params: { limit, offset, apiKey: apiKey() },
        });
        return data ?? { profiles: [] };
    } catch {
        return { profiles: [] };
    }
}

/**
 * Check follow state between two profiles.
 */
export async function getFollowState(
    followerProfileId: string,
    followedProfileId: string
) {
    try {
        const { data } = await axios.get(`${BASE}/followers/state`, {
            params: {
                followerProfileId,
                followedProfileId,
                apiKey: apiKey(),
            },
        });
        return data;
    } catch {
        return { isFollowing: false };
    }
}

// ─── Likes ────────────────────────────────────────────────────────────────────

const songContentId = (songId: string) => `chordchain:song:${songId}`;

/**
 * Like a song.
 */
export async function likeSong(profileId: string, songId: string) {
    const { data } = await axios.post(
        `${BASE}/likes`,
        {
            profileId,
            contentId: songContentId(songId),
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        },
        { params: { apiKey: apiKey() } }
    );
    return data;
}

/**
 * Unlike a song.
 */
export async function unlikeSong(profileId: string, songId: string) {
    const { data } = await axios.delete(`${BASE}/likes`, {
        data: {
            profileId,
            contentId: songContentId(songId),
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        },
        params: { apiKey: apiKey() },
    });
    return data;
}

/**
 * Get likes for a song.
 */
export async function getLikes(songId: string, limit = 20, offset = 0) {
    try {
        const { data } = await axios.get(`${BASE}/likes`, {
            params: {
                contentId: songContentId(songId),
                limit,
                offset,
                apiKey: apiKey(),
            },
        });
        return data ?? { likes: [], pagination: null };
    } catch {
        return { likes: [], pagination: null };
    }
}

// ─── Comments ─────────────────────────────────────────────────────────────────

/**
 * Add a comment on a song.
 */
export async function addSongComment(
    profileId: string,
    songId: string,
    text: string
) {
    const { data } = await axios.post(
        `${BASE}/comments`,
        {
            profileId,
            contentId: songContentId(songId),
            text,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        },
        { params: { apiKey: apiKey() } }
    );
    return data;
}

/**
 * Get comments for a song.
 */
export async function getSongComments(songId: string, limit = 30, offset = 0) {
    try {
        const { data } = await axios.get(`${BASE}/comments`, {
            params: {
                contentId: songContentId(songId),
                limit,
                offset,
                apiKey: apiKey(),
            },
        });
        return data ?? { comments: [] };
    } catch {
        return { comments: [] };
    }
}

/**
 * Add a comment on a profile.
 */
export async function addProfileComment(
    profileId: string,
    targetWallet: string,
    text: string
) {
    const { data } = await axios.post(
        `${BASE}/comments`,
        {
            profileId,
            contentId: `chordchain:profile:${targetWallet}`,
            text,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        },
        { params: { apiKey: apiKey() } }
    );
    return data;
}

/**
 * Get comments for a profile.
 */
export async function getProfileComments(
    targetWallet: string,
    limit = 30,
    offset = 0
) {
    try {
        const { data } = await axios.get(`${BASE}/comments`, {
            params: {
                contentId: `chordchain:profile:${targetWallet}`,
                limit,
                offset,
                apiKey: apiKey(),
            },
        });
        return data ?? { comments: [] };
    } catch {
        return { comments: [] };
    }
}

/**
 * Delete a comment by its Tapestry comment ID.
 */
export async function deleteComment(commentId: string) {
    const { data } = await axios.delete(`${BASE}/comments/${commentId}`, {
        params: { apiKey: apiKey() },
    });
    return data;
}
