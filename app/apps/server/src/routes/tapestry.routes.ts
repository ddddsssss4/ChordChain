import { Router } from "express";
import { tapestryController } from "../controllers/tapestry.controller";

const router = Router();

// POST /api/v1/tapestry/profiles — find or create profile after wallet connect
router.post("/profiles", tapestryController.findOrCreateProfile);

// GET /api/v1/tapestry/profiles/:wallet — read profile by wallet
router.get("/profiles/:wallet", tapestryController.getProfile);

// POST /api/v1/tapestry/follow
router.post("/follow", tapestryController.follow);

// POST /api/v1/tapestry/unfollow
router.post("/unfollow", tapestryController.unfollow);

export default router;
