import { SocialFi } from "socialfi";

const TAPESTRY_BASE = "https://api.usetapestry.dev/api/v1";
const API_KEY = (): string => {
    const key = process.env.TAPESTRY_API_KEY;
    if (!key) throw new Error("TAPESTRY_API_KEY env var is not set");
    return key;
};

function client(): SocialFi {
    return new SocialFi({ baseURL: TAPESTRY_BASE + "/", apiKey: API_KEY() });
}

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
        const errorText = await res.text();
        throw new Error(`Tapestry creation failed: ${res.statusText} - ${errorText}`);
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
    const c = client();
    return c.profiles.updateProfile(
        { apiKey: API_KEY(), profileId: params.profileId },
        {
            username: params.username,
            bio: params.bio,
            ...(params.imageUrl
                ? {
                    customProperties: [
                        { key: "profileImage", value: params.imageUrl },
                    ],
                }
                : {}),
        }
    );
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
    const c = client();
    return c.follows.followCreate(
        { apiKey: API_KEY() },
        {
            followerWalletAddress: followerWallet,
            followedWalletAddress: followedWallet,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }
    );
}

/**
 * Unfollow a user.
 */
export async function tapestryUnfollow(followerWallet: string, followedWallet: string) {
    const c = client();
    return c.follows.followDelete(
        { apiKey: API_KEY() },
        {
            followerWalletAddress: followerWallet,
            followedWalletAddress: followedWallet,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }
    );
}

// ─── Likes ────────────────────────────────────────────────────────────────────

/**
 * Like a song (contentId = our song's DB id).
 */
export async function tapestryLikeSong(profileId: string, songId: string) {
    const c = client();
    return c.likes.createLike(
        { apiKey: API_KEY() },
        {
            profileId,
            contentId: `chordchain:song:${songId}`,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }
    );
}

/**
 * Unlike a song.
 */
export async function tapestryUnlikeSong(profileId: string, songId: string) {
    const c = client();
    return c.likes.deleteLike(
        { apiKey: API_KEY() },
        {
            profileId,
            contentId: `chordchain:song:${songId}`,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }
    );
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
    const c = client();
    return c.comments.createComment(
        { apiKey: API_KEY() },
        {
            profileId,
            contentId: `chordchain:song:${songId}`,
            text,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        }
    );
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
    const c = client();
    return c.comments.deleteComment({ apiKey: API_KEY(), commentId });
}
