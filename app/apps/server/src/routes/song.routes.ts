import { Router } from "express";
import { songController } from "../controllers/song.controller";
import { validate } from "../middlewares/validateRequest";
import {
    createSongSchema,
    addRevisionSchema,
    addContributionSchema,
    updateSplitsSchema,
} from "../schemas/song.schema";

const router = Router();

// GET /api/v1/songs?ownerId=...&status=...
router.get("/", songController.listSongs);

// POST /api/v1/songs
router.post("/", validate(createSongSchema), songController.createSong);

// GET /api/v1/songs/:songId
router.get("/:songId", songController.getSong);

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

// POST /api/v1/songs/:songId/splits
router.post(
    "/:songId/splits",
    validate(updateSplitsSchema),
    songController.updateSplits
);

export default router;
