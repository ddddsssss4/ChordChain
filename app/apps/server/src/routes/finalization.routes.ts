import { Router } from "express";
import { finalizationController } from "../controllers/finalization.controller";
import { validate } from "../middlewares/validateRequest";
import {
    prepareFinalizeSchema,
    confirmFinalizationSchema,
    prepareBuySchema,
} from "../schemas/finalization.schema";

const router = Router({ mergeParams: true });

// POST /api/v1/songs/:songId/finalize
// Builds unsigned Anchor TX → returns base64 for Privy to sign
router.post(
    "/:songId/finalize",
    validate(prepareFinalizeSchema),
    finalizationController.prepareFinalization
);

// POST /api/v1/songs/:songId/confirm-finalization
// Records on-chain TX signature → marks song FINALIZED
router.post(
    "/:songId/confirm-finalization",
    validate(confirmFinalizationSchema),
    finalizationController.confirmFinalization
);

// POST /api/v1/songs/:songId/buy
// Builds unsigned Anchor TX for immediate checkout
router.post(
    "/:songId/buy",
    validate(prepareBuySchema),
    finalizationController.prepareBuy
);

export default router;
