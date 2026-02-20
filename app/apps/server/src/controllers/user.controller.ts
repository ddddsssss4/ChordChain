import { Request, Response } from "express";
import { userService } from "../services/user.service";

export class UserController {
    async syncUserSession(req: Request, res: Response) {
        const { walletAddress, email, name, avatarUrl } = req.body;

        const user = await userService.syncUser({
            walletAddress,
            email,
            name,
            avatarUrl,
        });

        return res.status(200).json({
            status: "success",
            data: user,
        });
    }

    async getProfile(req: Request, res: Response) {
        const { walletAddress } = req.params;

        const user = await userService.getUserProfile(walletAddress as string);

        if (!user) {
            return res.status(404).json({
                status: "error",
                message: "User not found",
            });
        }

        return res.status(200).json({
            status: "success",
            data: user,
        });
    }
}

export const userController = new UserController();
