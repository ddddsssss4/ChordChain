import { Router } from "express";
import { finalizationController } from "../controllers/finalization.controller";
import { validate } from "../middlewares/validateRequest";
import {
    prepareFinalizeSchema,
    confirmFinalizationSchema,
} from "../schemas/finalization.schema";

const router = Router();

// POST /api/v1/songs/:songId/finalize
// Prepares metadata hash + on-chain payload, marks FINALIZATION_PENDING
router.post(
    "/:songId/finalize",
    validate(prepareFinalizeSchema),
    finalizationController.prepareFinalization
);

// POST /api/v1/songs/:songId/confirm-finalization
// Records on-chain TX sig after client submission, marks FINALIZED
router.post(
    "/:songId/confirm-finalization",
    validate(confirmFinalizationSchema),
    finalizationController.confirmFinalization
);

export default router;
