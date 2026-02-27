import { Router } from "express";
import { songController } from "../controllers/song.controller";
import { validate } from "../middlewares/validateRequest";
import {
    createSongSchema,
    addRevisionSchema,
    addContributionSchema,
    reviewContributionSchema,
} from "../schemas/song.schema";

const router = Router();

// GET /api/v1/songs?ownerId=...&status=...
router.get("/", songController.listSongs);

// POST /api/v1/songs
router.post("/", validate(createSongSchema), songController.createSong);

// GET /api/v1/songs/:songId
router.get("/:songId", songController.getSong);

// DELETE /api/v1/songs/:songId
router.delete("/:songId", songController.deleteSong);

// POST /api/v1/songs/:songId/revisions
router.post(
    "/:songId/revisions",
    validate(addRevisionSchema),
    songController.addRevision
);

// POST /api/v1/songs/:songId/contributions
router.post(
    "/:songId/contributions",
    validate(addContributionSchema),
    songController.addContribution
);

// PUT /api/v1/songs/:songId/contributions/:contributionId/status
router.put(
    "/:songId/contributions/:contributionId/status",
    validate(reviewContributionSchema),
    songController.reviewContribution
);

export default router;
