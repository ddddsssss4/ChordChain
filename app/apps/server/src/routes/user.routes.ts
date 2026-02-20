import { Router } from "express";
import { userController } from "../controllers/user.controller";
import { validate } from "../middlewares/validateRequest";
import { syncUserSchema } from "../schemas/user.schema";

const router = Router();

// POST /api/v1/users/sync
router.post(
    "/sync",
    validate(syncUserSchema),
    userController.syncUserSession
);

// GET /api/v1/users/:walletAddress
router.get("/:walletAddress", userController.getProfile);

export default router;
