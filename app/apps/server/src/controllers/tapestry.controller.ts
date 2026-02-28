import { Request, Response } from "express";
import axios from "axios";

const BASE = "https://api.usetapestry.dev/api/v1";
const KEY = () => process.env.TAPESTRY_API_KEY ?? "";
const params = () => ({ apiKey: KEY() });

// helper: consistent error response
function tapestryError(res: Response, e: any) {
    const msg =
        e?.response?.data?.error ??
        e?.response?.data?.message ??
        e?.message ??
        "Tapestry request failed";
    const status = e?.response?.status ?? 500;
    return res.status(status).json({ error: msg });
}

// ─── Profiles ─────────────────────────────────────────────────────────────────

/**
 * POST /api/tapestry/profiles/upsert
 * Required: walletAddress
 * Optional: username, bio, imageUrl
 */
export async function upsertProfile(req: Request, res: Response) {
    const { walletAddress, username, bio, imageUrl } = req.body;
    if (!walletAddress)
        return res.status(400).json({ error: "walletAddress is required" });

    try {
        const payload = {
            walletAddress,
            username: username || walletAddress.slice(0, 8),
            bio,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
            ...(imageUrl ? { properties: [{ key: "profileImage", value: imageUrl }] } : {}),
        };
        console.log("[tapestry:upsert] sending:", JSON.stringify(payload));
        const { data } = await axios.post(
            `${BASE}/profiles/findOrCreate`,
            payload,
            { params: params() }
        );
        console.log("[tapestry:upsert] response:", JSON.stringify(data));
        return res.json({ data });
    } catch (e: any) {
        console.error("[tapestry:upsert] error:", e?.response?.data ?? e.message);
        return tapestryError(res, e);
    }
}

/**
 * GET /api/tapestry/profiles?walletAddress=...
 * Tapestry returns a paginated list — we extract the first match and
 * normalize to { profile, socialCounts, wallet } for the frontend.
 */
export async function getProfile(req: Request, res: Response) {
    const { walletAddress } = req.query;
    if (!walletAddress)
        return res.status(400).json({ error: "walletAddress is required" });

    try {
        console.log("[tapestry:getProfile] walletAddress:", walletAddress);
        const { data } = await axios.get(`${BASE}/profiles/`, {
            params: { walletAddress, ...params() },
        });
        console.log("[tapestry:getProfile] profiles[0]:", JSON.stringify(data?.profiles?.[0]));

        // Tapestry returns a paginated list — pick the first result
        const entry = data?.profiles?.[0];
        if (!entry) return res.status(404).json({ data: null });

        // Normalize: { profile, socialCounts, wallet }
        return res.json({
            data: {
                profile: entry.profile,
                socialCounts: entry.socialCounts,
                wallet: entry.wallet,
            },
        });
    } catch (e: any) {
        console.error("[tapestry:getProfile] error:", e?.response?.status, e?.response?.data ?? e.message);
        if (e?.response?.status === 404) return res.status(404).json({ data: null });
        return tapestryError(res, e);
    }
}

/**
 * GET /api/tapestry/profiles/u/:username
 */
export async function getProfileByUsername(req: Request, res: Response) {
    try {
        console.log("[tapestry:getProfileByUsername] username:", req.params.username);
        const { data } = await axios.get(`${BASE}/profiles/${req.params.username}`, {
            params: params(),
        });
        console.log("[tapestry:getProfileByUsername] response:", JSON.stringify(data));
        return res.json({ data });
    } catch (e: any) {
        if (e?.response?.status === 404) return res.status(404).json({ data: null });
        return tapestryError(res, e);
    }
}

/**
 * PUT /api/tapestry/profiles/:profileId
 * Required: profileId (param)
 * Optional: username, bio, imageUrl
 */
export async function updateProfile(req: Request, res: Response) {
    const { username, bio, imageUrl } = req.body;
    try {
        const body: Record<string, any> = {};
        if (username) body.username = username;
        if (bio) body.bio = bio;
        if (imageUrl) body.properties = [{ key: "profileImage", value: imageUrl }];
        console.log("[tapestry:updateProfile] profileId:", req.params.profileId, "body:", JSON.stringify(body));
        const { data } = await axios.put(
            `${BASE}/profiles/${req.params.profileId}`,
            body,
            { params: params() }
        );
        console.log("[tapestry:updateProfile] response:", JSON.stringify(data));
        return res.json({ data });
    } catch (e: any) {
        console.error("[tapestry:updateProfile] error:", e?.response?.data ?? e.message);
        return tapestryError(res, e);
    }
}

// ─── Followers ────────────────────────────────────────────────────────────────

/**
 * POST /api/tapestry/followers/add
 * Tapestry expects: startId (follower profile ID), endId (followed profile ID)
 */
export async function follow(req: Request, res: Response) {
    const { followerProfileId, followedProfileId } = req.body;
    if (!followerProfileId || !followedProfileId)
        return res.status(400).json({ error: "followerProfileId and followedProfileId are required" });

    try {
        const payload = {
            startId: followerProfileId,
            endId: followedProfileId,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        };
        console.log("[tapestry:follow] sending:", JSON.stringify(payload));
        const { data } = await axios.post(`${BASE}/followers/add`, payload, { params: params() });
        console.log("[tapestry:follow] response:", JSON.stringify(data));
        return res.json({ data });
    } catch (e: any) {
        console.error("[tapestry:follow] error:", e?.response?.status, JSON.stringify(e?.response?.data));
        return tapestryError(res, e);
    }
}

/**
 * POST /api/tapestry/followers/remove
 * Tapestry expects: startId (follower profile ID), endId (followed profile ID)
 */
export async function unfollow(req: Request, res: Response) {
    const { followerProfileId, followedProfileId } = req.body;
    if (!followerProfileId || !followedProfileId)
        return res.status(400).json({ error: "followerProfileId and followedProfileId are required" });

    try {
        const payload = {
            startId: followerProfileId,
            endId: followedProfileId,
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        };
        console.log("[tapestry:unfollow] sending:", JSON.stringify(payload));
        const { data } = await axios.post(`${BASE}/followers/remove`, payload, { params: params() });
        console.log("[tapestry:unfollow] response:", JSON.stringify(data));
        return res.json({ data });
    } catch (e: any) {
        console.error("[tapestry:unfollow] error:", e?.response?.status, JSON.stringify(e?.response?.data));
        return tapestryError(res, e);
    }
}

/**
 * GET /api/tapestry/profiles/:profileId/followers
 */
export async function getFollowers(req: Request, res: Response) {
    try {
        const { limit = 20, offset = 0 } = req.query;
        const { data } = await axios.get(`${BASE}/profiles/${req.params.profileId}/followers`, {
            params: { limit, offset, ...params() },
        });
        return res.json({ data });
    } catch (e: any) {
        return res.json({ data: { profiles: [] } });
    }
}

/**
 * GET /api/tapestry/profiles/:profileId/following
 */
export async function getFollowing(req: Request, res: Response) {
    try {
        const { limit = 20, offset = 0 } = req.query;
        const { data } = await axios.get(`${BASE}/profiles/${req.params.profileId}/following`, {
            params: { limit, offset, ...params() },
        });
        return res.json({ data });
    } catch (e: any) {
        return res.json({ data: { profiles: [] } });
    }
}

// ─── Likes ────────────────────────────────────────────────────────────────────

const songContentId = (songId: string) => `chordchain:song:${songId}`;

/**
 * Ensure a song exists as a content node in Tapestry before liking/commenting.
 * Tapestry requires content to be registered before edges (likes, comments) can be created.
 * Required: profileId (the song uploader), songId, songTitle
 */
async function ensureSongContent(
    profileId: string,
    songId: string,
    songTitle: string
): Promise<void> {
    const id = songContentId(songId);
    await axios.post(
        `${BASE}/contents/findOrCreate`,
        {
            id,
            name: songTitle || songId,
            profileId,
            properties: [{ key: "title", value: songTitle || songId }],
            blockchain: "SOLANA",
            execution: "FAST_UNCONFIRMED",
        },
        { params: params() }
    );
    console.log("[tapestry:ensureSongContent] registered:", id);
}

/**
 * POST /api/tapestry/songs/:songId/likes
 * Required: profileId, songTitle (body)
 */
export async function likeSong(req: Request, res: Response) {
    const { profileId, songTitle } = req.body;
    if (!profileId) return res.status(400).json({ error: "profileId is required" });

    try {
        // Ensure the song content node exists in Tapestry first
        await ensureSongContent(profileId, req.params.songId as string, songTitle ?? req.params.songId);

        const { data } = await axios.post(
            `${BASE}/likes`,
            {
                profileId,
                contentId: songContentId(req.params.songId as string),
                blockchain: "SOLANA",
                execution: "FAST_UNCONFIRMED",
            },
            { params: params() }
        );
        return res.status(201).json({ data });
    } catch (e: any) {
        return tapestryError(res, e);
    }
}

/**
 * DELETE /api/tapestry/songs/:songId/likes
 * Required: profileId (body)
 */
export async function unlikeSong(req: Request, res: Response) {
    const { profileId } = req.body;
    if (!profileId) return res.status(400).json({ error: "profileId is required" });

    try {
        const { data } = await axios.delete(`${BASE}/likes`, {
            data: {
                profileId,
                contentId: songContentId(req.params.songId as string),
                blockchain: "SOLANA",
                execution: "FAST_UNCONFIRMED",
            },
            params: params(),
        });
        return res.json({ data });
    } catch (e: any) {
        return tapestryError(res, e);
    }
}

/**
 * GET /api/tapestry/songs/:songId/likes
 */
export async function getLikes(req: Request, res: Response) {
    try {
        const { limit = 20, offset = 0 } = req.query;
        const { data } = await axios.get(`${BASE}/likes`, {
            params: {
                contentId: songContentId(req.params.songId as string),
                limit,
                offset,
                ...params(),
            },
        });
        return res.json({ data });
    } catch (e: any) {
        return res.json({ data: { likes: [], pagination: null } });
    }
}

// ─── Comments ─────────────────────────────────────────────────────────────────

/**
 * POST /api/tapestry/songs/:songId/comments
 * Required: profileId, text (body)
 * Optional: songTitle (body) — used to register the song in Tapestry if needed
 */
export async function addSongComment(req: Request, res: Response) {
    const { profileId, text, songTitle } = req.body;
    if (!profileId || !text)
        return res.status(400).json({ error: "profileId and text are required" });

    try {
        // Ensure the song content node exists in Tapestry first
        await ensureSongContent(profileId, req.params.songId as string, songTitle ?? req.params.songId);

        console.log("[tapestry:addSongComment] songId:", req.params.songId, "profileId:", profileId);
        const { data } = await axios.post(
            `${BASE}/comments`,
            {
                profileId,
                contentId: songContentId(req.params.songId as string),
                text,
                blockchain: "SOLANA",
                execution: "FAST_UNCONFIRMED",
            },
            { params: params() }
        );
        console.log("[tapestry:addSongComment] response:", JSON.stringify(data));
        return res.status(201).json({ data });
    } catch (e: any) {
        console.error("[tapestry:addSongComment] error:", e?.response?.data ?? e.message);
        return tapestryError(res, e);
    }
}

/**
 * GET /api/tapestry/songs/:songId/comments
 */
export async function getSongComments(req: Request, res: Response) {
    try {
        const { limit = 30, offset = 0 } = req.query;
        const { data } = await axios.get(`${BASE}/comments`, {
            params: {
                contentId: songContentId(req.params.songId as string),
                limit,
                offset,
                ...params(),
            },
        });
        return res.json({ data });
    } catch (e: any) {
        return res.json({ data: { comments: [] } });
    }
}

/**
 * POST /api/tapestry/profiles/:wallet/comments
 * Required: profileId, text (body)
 */
export async function addProfileComment(req: Request, res: Response) {
    const { profileId, text } = req.body;
    if (!profileId || !text)
        return res.status(400).json({ error: "profileId and text are required" });

    try {
        const { data } = await axios.post(
            `${BASE}/comments`,
            {
                profileId,
                contentId: `chordchain:profile:${req.params.wallet as string}`,
                text,
                blockchain: "SOLANA",
                execution: "FAST_UNCONFIRMED",
            },
            { params: params() }
        );
        return res.status(201).json({ data });
    } catch (e: any) {
        return tapestryError(res, e);
    }
}

/**
 * GET /api/tapestry/profiles/:wallet/comments
 */
export async function getProfileComments(req: Request, res: Response) {
    try {
        const { limit = 30, offset = 0 } = req.query;
        const { data } = await axios.get(`${BASE}/comments`, {
            params: {
                contentId: `chordchain:profile:${req.params.wallet as string}`,
                limit,
                offset,
                ...params(),
            },
        });
        return res.json({ data });
    } catch (e: any) {
        return res.json({ data: { comments: [] } });
    }
}

/**
 * DELETE /api/tapestry/comments/:commentId
 */
export async function deleteComment(req: Request, res: Response) {
    try {
        const { data } = await axios.delete(
            `${BASE}/comments/${req.params.commentId}`,
            { params: params() }
        );
        return res.json({ data });
    } catch (e: any) {
        return tapestryError(res, e);
    }
}
