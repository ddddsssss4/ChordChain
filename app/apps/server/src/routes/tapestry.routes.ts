import { Router } from "express";
import {
    upsertProfile,
    getProfile,
    getProfileByUsername,
    updateProfile,
    getFollowers,
    getFollowing,
    follow,
    unfollow,
    likeSong,
    unlikeSong,
    getLikes,
    addComment,
    getComments,
    deleteComment,
    addProfileComment,
    getProfileComments,
} from "../controllers/tapestry.controller";

const router = Router();

// ── Profiles ────────────────────────────────────────────
// POST   /api/v1/tapestry/profiles           — create or find profile
router.post("/profiles", upsertProfile);
// GET    /api/v1/tapestry/profiles/:wallet   — get by wallet address + socialCounts
router.get("/profiles/:wallet", getProfile);
// GET    /api/v1/tapestry/profiles/u/:username
router.get("/profiles/u/:username", getProfileByUsername);
// PATCH  /api/v1/tapestry/profiles/:profileId
router.patch("/profiles/:profileId", updateProfile);

// ── Followers / Following ───────────────────────────────
// GET    /api/v1/tapestry/profiles/:profileId/followers
router.get("/profiles/:profileId/followers", getFollowers);
// GET    /api/v1/tapestry/profiles/:profileId/following
router.get("/profiles/:profileId/following", getFollowing);
// POST   /api/v1/tapestry/follow
router.post("/follow", follow);
// POST   /api/v1/tapestry/unfollow
router.post("/unfollow", unfollow);

// ── Song Likes (Tapestry) ───────────────────────────────
// POST   /api/v1/tapestry/songs/:songId/likes
router.post("/songs/:songId/likes", likeSong);
// DELETE /api/v1/tapestry/songs/:songId/likes
router.delete("/songs/:songId/likes", unlikeSong);
// GET    /api/v1/tapestry/songs/:songId/likes
router.get("/songs/:songId/likes", getLikes);

// ── Song Comments (Tapestry) ────────────────────────────
// POST   /api/v1/tapestry/songs/:songId/comments
router.post("/songs/:songId/comments", addComment);
// GET    /api/v1/tapestry/songs/:songId/comments
router.get("/songs/:songId/comments", getComments);
// DELETE /api/v1/tapestry/comments/:commentId
router.delete("/comments/:commentId", deleteComment);

// ── Profile Comments (Tapestry) ────────────────────────────
// POST   /api/v1/tapestry/profiles/:wallet/comments
router.post("/profiles/:wallet/comments", addProfileComment);
// GET    /api/v1/tapestry/profiles/:wallet/comments
router.get("/profiles/:wallet/comments", getProfileComments);

export default router;
