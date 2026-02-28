import { Router } from "express";
import {
    upsertProfile,
    getProfile,
    getProfileByUsername,
    updateProfile,
    follow,
    unfollow,
    getFollowers,
    getFollowing,
    likeSong,
    unlikeSong,
    getLikes,
    addSongComment,
    getSongComments,
    deleteComment,
    addProfileComment,
    getProfileComments,
} from "../controllers/tapestry.controller";

const router = Router();

// Profiles
router.post("/profiles/upsert", upsertProfile);
router.get("/profiles", getProfile);                               // ?walletAddress=
router.get("/profiles/u/:username", getProfileByUsername);
router.put("/profiles/:profileId", updateProfile);

// Followers
router.post("/followers/add", follow);
router.post("/followers/remove", unfollow);
router.get("/profiles/:profileId/followers", getFollowers);
router.get("/profiles/:profileId/following", getFollowing);

// Song Likes
router.post("/songs/:songId/likes", likeSong);
router.delete("/songs/:songId/likes", unlikeSong);
router.get("/songs/:songId/likes", getLikes);

// Song Comments
router.post("/songs/:songId/comments", addSongComment);
router.get("/songs/:songId/comments", getSongComments);
router.delete("/comments/:commentId", deleteComment);

// Profile Comments
router.post("/profiles/:wallet/comments", addProfileComment);
router.get("/profiles/:wallet/comments", getProfileComments);

export default router;
