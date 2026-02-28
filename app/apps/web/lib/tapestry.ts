import axios from "axios";

// All Tapestry calls go through our backend proxy (/api/v1/tapestry/*)
// The backend returns { data: <tapestry_response> } — we unwrap that here
// so api.ts can re-wrap with its own { data } envelope as before.
const BASE =
    (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1") +
    "/tapestry";

/** Unwrap our backend's { data: X } envelope to get the raw Tapestry payload. */
async function get(url: string, params?: Record<string, any>) {
    console.log("[tapestry] GET", url, params ?? "");
    const res = await axios.get(url, { params });
    console.log("[tapestry] GET response", url, res.data);
    return res.data?.data ?? res.data; // unwrap { data: X }
}

async function post(url: string, body: Record<string, any>) {
    console.log("[tapestry] POST", url, body);
    const res = await axios.post(url, body);
    console.log("[tapestry] POST response", url, res.data);
    return res.data?.data ?? res.data;
}

async function put(url: string, body: Record<string, any>) {
    console.log("[tapestry] PUT", url, body);
    const res = await axios.put(url, body);
    console.log("[tapestry] PUT response", url, res.data);
    return res.data?.data ?? res.data;
}

async function del(url: string, body?: Record<string, any>) {
    console.log("[tapestry] DELETE", url, body ?? "");
    const res = await axios.delete(url, { data: body });
    console.log("[tapestry] DELETE response", url, res.data);
    return res.data?.data ?? res.data;
}

// ─── Profiles ────────────────────────────────────────────────────────────────

export async function upsertProfile(params: {
    walletAddress: string;
    username: string;
    bio?: string;
    imageUrl?: string;
}) {
    return post(`${BASE}/profiles/upsert`, params);
}

export async function getProfileByWallet(walletAddress: string) {
    return get(`${BASE}/profiles`, { walletAddress });
}

export async function getProfileByUsername(username: string) {
    return get(`${BASE}/profiles/u/${username}`);
}

export async function updateProfile(params: {
    profileId: string;
    username?: string;
    bio?: string;
    imageUrl?: string;
}) {
    const { profileId, ...body } = params;
    return put(`${BASE}/profiles/${profileId}`, body);
}

// ─── Followers ────────────────────────────────────────────────────────────────

export async function follow(followerWallet: string, followedWallet: string) {
    return post(`${BASE}/followers/add`, { followerWallet, followedWallet });
}

export async function unfollow(followerWallet: string, followedWallet: string) {
    return post(`${BASE}/followers/remove`, { followerWallet, followedWallet });
}

export async function getFollowers(profileId: string) {
    return get(`${BASE}/profiles/${profileId}/followers`);
}

export async function getFollowing(profileId: string) {
    return get(`${BASE}/profiles/${profileId}/following`);
}

// ─── Likes ────────────────────────────────────────────────────────────────────

export async function likeSong(profileId: string, songId: string) {
    return post(`${BASE}/songs/${songId}/likes`, { profileId });
}

export async function unlikeSong(profileId: string, songId: string) {
    return del(`${BASE}/songs/${songId}/likes`, { profileId });
}

export async function getLikes(songId: string) {
    return get(`${BASE}/songs/${songId}/likes`);
}

// ─── Comments ─────────────────────────────────────────────────────────────────

export async function addSongComment(
    profileId: string,
    songId: string,
    text: string
) {
    return post(`${BASE}/songs/${songId}/comments`, { profileId, text });
}

export async function getSongComments(songId: string) {
    return get(`${BASE}/songs/${songId}/comments`);
}

export async function addProfileComment(
    profileId: string,
    targetWallet: string,
    text: string
) {
    return post(`${BASE}/profiles/${targetWallet}/comments`, {
        profileId,
        text,
    });
}

export async function getProfileComments(targetWallet: string) {
    return get(`${BASE}/profiles/${targetWallet}/comments`);
}

export async function deleteComment(commentId: string) {
    return del(`${BASE}/comments/${commentId}`);
}
