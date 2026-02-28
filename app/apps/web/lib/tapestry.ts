import axios from "axios";

// All Tapestry calls go through our backend proxy to avoid CORS issues.
// The backend forwards them to api.usetapestry.dev with the API key server-side.
const BASE =
    (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1") +
    "/tapestry";

// ─── Profiles ────────────────────────────────────────────────────────────────

export async function upsertProfile(params: {
    walletAddress: string;
    username: string;
    bio?: string;
    imageUrl?: string;
}) {
    const { data } = await axios.post(`${BASE}/profiles/upsert`, params);
    return data;
}

export async function getProfileByWallet(walletAddress: string) {
    const { data } = await axios.get(`${BASE}/profiles`, {
        params: { walletAddress },
    });
    return data;
}

export async function getProfileByUsername(username: string) {
    const { data } = await axios.get(`${BASE}/profiles/u/${username}`);
    return data;
}

export async function updateProfile(params: {
    profileId: string;
    username?: string;
    bio?: string;
    imageUrl?: string;
}) {
    const { profileId, ...body } = params;
    const { data } = await axios.put(`${BASE}/profiles/${profileId}`, body);
    return data;
}

// ─── Followers ────────────────────────────────────────────────────────────────

export async function follow(followerWallet: string, followedWallet: string) {
    const { data } = await axios.post(`${BASE}/followers/add`, {
        followerWallet,
        followedWallet,
    });
    return data;
}

export async function unfollow(followerWallet: string, followedWallet: string) {
    const { data } = await axios.post(`${BASE}/followers/remove`, {
        followerWallet,
        followedWallet,
    });
    return data;
}

export async function getFollowers(profileId: string) {
    const { data } = await axios.get(
        `${BASE}/profiles/${profileId}/followers`
    );
    return data;
}

export async function getFollowing(profileId: string) {
    const { data } = await axios.get(
        `${BASE}/profiles/${profileId}/following`
    );
    return data;
}

// ─── Likes ────────────────────────────────────────────────────────────────────

export async function likeSong(profileId: string, songId: string) {
    const { data } = await axios.post(`${BASE}/songs/${songId}/likes`, {
        profileId,
    });
    return data;
}

export async function unlikeSong(profileId: string, songId: string) {
    const { data } = await axios.delete(`${BASE}/songs/${songId}/likes`, {
        data: { profileId },
    });
    return data;
}

export async function getLikes(songId: string) {
    const { data } = await axios.get(`${BASE}/songs/${songId}/likes`);
    return data;
}

// ─── Comments ─────────────────────────────────────────────────────────────────

export async function addSongComment(
    profileId: string,
    songId: string,
    text: string
) {
    const { data } = await axios.post(`${BASE}/songs/${songId}/comments`, {
        profileId,
        text,
    });
    return data;
}

export async function getSongComments(songId: string) {
    const { data } = await axios.get(`${BASE}/songs/${songId}/comments`);
    return data;
}

export async function addProfileComment(
    profileId: string,
    targetWallet: string,
    text: string
) {
    const { data } = await axios.post(
        `${BASE}/profiles/${targetWallet}/comments`,
        { profileId, text }
    );
    return data;
}

export async function getProfileComments(targetWallet: string) {
    const { data } = await axios.get(
        `${BASE}/profiles/${targetWallet}/comments`
    );
    return data;
}

export async function deleteComment(commentId: string) {
    const { data } = await axios.delete(`${BASE}/comments/${commentId}`);
    return data;
}
