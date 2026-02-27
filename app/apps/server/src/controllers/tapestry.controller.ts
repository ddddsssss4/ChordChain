import { Request, Response } from "express";
import {
    tapestryUpsertProfile,
    tapestryGetProfile,
    tapestryGetProfileByUsername,
    tapestryUpdateProfile,
    tapestryGetFollowers,
    tapestryGetFollowing,
    tapestryFollow,
    tapestryUnfollow,
    tapestryLikeSong,
    tapestryUnlikeSong,
    tapestryGetLikes,
    tapestryAddComment,
    tapestryGetComments,
    tapestryDeleteComment,
    tapestryAddProfileComment,
    tapestryGetProfileComments,
} from "../services/tapestry.service";

// ─── Profile ──────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/tapestry/profiles
 * Create or retrieve a Tapestry profile after wallet connect.
 */
export async function upsertProfile(req: Request, res: Response) {
    const { walletAddress, username, bio, imageUrl } = req.body;
    if (!walletAddress || !username)
        return res.status(400).json({ error: "walletAddress and username are required" });

    try {
        const data = await tapestryUpsertProfile({ walletAddress, username, bio, imageUrl });
        return res.json({ data });
    } catch (e: any) {
        console.error("Tapestry Error Data:", e.response?.data);
        return res.status(500).json({ error: e.message });
    }
}

/**
 * GET /api/v1/tapestry/profiles/:wallet
 * Fetch profile + socialCounts (followers, following, likes) by wallet.
 */
export async function getProfile(req: Request, res: Response) {
    const profile = await tapestryGetProfile(req.params.wallet as string);
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    return res.json({ data: profile });
}

/**
 * GET /api/v1/tapestry/profiles/username/:username
 */
export async function getProfileByUsername(req: Request, res: Response) {
    const profile = await tapestryGetProfileByUsername(req.params.username as string);
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    return res.json({ data: profile });
}

/**
 * PATCH /api/v1/tapestry/profiles/:profileId
 */
export async function updateProfile(req: Request, res: Response) {
    const { username, bio, imageUrl } = req.body;
    try {
        const data = await tapestryUpdateProfile({
            profileId: req.params.profileId as string,
            username,
            bio,
            imageUrl,
        });
        return res.json({ data });
    } catch (e: any) {
        return res.status(500).json({ error: e.message });
    }
}

// ─── Followers / Following ────────────────────────────────────────────────────

/**
 * GET /api/v1/tapestry/profiles/:profileId/followers
 */
export async function getFollowers(req: Request, res: Response) {
    const data = await tapestryGetFollowers(
        req.params.profileId as string,
        Number(req.query.limit ?? 20),
        Number(req.query.offset ?? 0)
    );
    return res.json({ data });
}

/**
 * GET /api/v1/tapestry/profiles/:profileId/following
 */
export async function getFollowing(req: Request, res: Response) {
    const data = await tapestryGetFollowing(
        req.params.profileId as string,
        Number(req.query.limit ?? 20),
        Number(req.query.offset ?? 0)
    );
    return res.json({ data });
}

/**
 * POST /api/v1/tapestry/follow
 * Body: { followerWallet, followedWallet }
 */
export async function follow(req: Request, res: Response) {
    const { followerWallet, followedWallet } = req.body;
    try {
        const data = await tapestryFollow(followerWallet, followedWallet);
        return res.json({ data });
    } catch (e: any) {
        return res.status(400).json({ error: e.message });
    }
}

/**
 * POST /api/v1/tapestry/unfollow
 * Body: { followerWallet, followedWallet }
 */
export async function unfollow(req: Request, res: Response) {
    const { followerWallet, followedWallet } = req.body;
    try {
        const data = await tapestryUnfollow(followerWallet, followedWallet);
        return res.json({ data });
    } catch (e: any) {
        return res.status(400).json({ error: e.message });
    }
}

// ─── Likes ────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/tapestry/songs/:songId/likes
 * Body: { profileId }
 */
export async function likeSong(req: Request, res: Response) {
    const { profileId } = req.body;
    try {
        const data = await tapestryLikeSong(profileId, req.params.songId as string);
        return res.status(201).json({ data });
    } catch (e: any) {
        return res.status(400).json({ error: e.message });
    }
}

/**
 * DELETE /api/v1/tapestry/songs/:songId/likes
 * Body: { profileId }
 */
export async function unlikeSong(req: Request, res: Response) {
    const { profileId } = req.body;
    try {
        const data = await tapestryUnlikeSong(profileId, req.params.songId as string);
        return res.json({ data });
    } catch (e: any) {
        return res.status(400).json({ error: e.message });
    }
}

/**
 * GET /api/v1/tapestry/songs/:songId/likes
 */
export async function getLikes(req: Request, res: Response) {
    const data = await tapestryGetLikes(
        req.params.songId as string,
        Number(req.query.limit ?? 20),
        Number(req.query.offset ?? 0)
    );
    return res.json({ data });
}

// ─── Comments ─────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/tapestry/songs/:songId/comments
 * Body: { profileId, text }
 */
export async function addComment(req: Request, res: Response) {
    const { profileId, text } = req.body;
    if (!profileId || !text)
        return res.status(400).json({ error: "profileId and text are required" });

    try {
        const data = await tapestryAddComment(profileId, req.params.songId as string, text);
        return res.status(201).json({ data });
    } catch (e: any) {
        return res.status(400).json({ error: e.message });
    }
}

/**
 * GET /api/v1/tapestry/songs/:songId/comments
 */
export async function getComments(req: Request, res: Response) {
    const data = await tapestryGetComments(
        req.params.songId as string,
        Number(req.query.limit ?? 30),
        Number(req.query.offset ?? 0)
    );
    return res.json({ data });
}

/**
 * DELETE /api/v1/tapestry/comments/:commentId
 */
export async function deleteComment(req: Request, res: Response) {
    try {
        const data = await tapestryDeleteComment(req.params.commentId as string);
        return res.json({ data });
    } catch (e: any) {
        return res.status(400).json({ error: e.message });
    }
}

// ─── Profile Comments ─────────────────────────────────────────────────────────

/**
 * POST /api/v1/tapestry/profiles/:wallet/comments
 * Body: { profileId, text }
 */
export async function addProfileComment(req: Request, res: Response) {
    const { profileId, text } = req.body;
    if (!profileId || !text)
        return res.status(400).json({ error: "profileId and text are required" });

    try {
        const data = await tapestryAddProfileComment(profileId, req.params.wallet as string, text);
        return res.status(201).json({ data });
    } catch (e: any) {
        return res.status(400).json({ error: e.message });
    }
}

/**
 * GET /api/v1/tapestry/profiles/:wallet/comments
 */
export async function getProfileComments(req: Request, res: Response) {
    const data = await tapestryGetProfileComments(
        req.params.wallet as string,
        Number(req.query.limit ?? 30),
        Number(req.query.offset ?? 0)
    );
    return res.json({ data });
}
