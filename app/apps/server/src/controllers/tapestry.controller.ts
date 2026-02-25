import { Request, Response } from "express";
import { tapestryService } from "../services/tapestry.service";

export class TapestryController {
    /**
     * POST /api/v1/tapestry/profiles
     * Find or create a Tapestry profile for a wallet address.
     * Called after wallet connect on the frontend.
     */
    async findOrCreateProfile(req: Request, res: Response) {
        const { walletAddress, username, bio, imageUrl } = req.body;

        if (!walletAddress || !username) {
            return res.status(400).json({
                status: "error",
                message: "walletAddress and username are required",
            });
        }

        try {
            const profile = await tapestryService.findOrCreateProfile({
                walletAddress,
                username,
                bio,
                imageUrl,
            });
            return res.status(200).json({ status: "success", data: profile });
        } catch (err: any) {
            return res.status(500).json({ status: "error", message: err.message });
        }
    }

    /**
     * GET /api/v1/tapestry/profiles/:wallet
     * Read a Tapestry profile by wallet address.
     */
    async getProfile(req: Request, res: Response) {
        const wallet = req.params.wallet as string;
        const profile = await tapestryService.getProfile(wallet);

        if (!profile) {
            return res.status(404).json({
                status: "not_found",
                message: "No Tapestry profile found for this wallet",
            });
        }

        return res.status(200).json({ status: "success", data: profile });
    }

    /**
     * POST /api/v1/tapestry/follow
     * Follow another user on Tapestry.
     */
    async follow(req: Request, res: Response) {
        const { followerWallet, followedWallet } = req.body;

        try {
            const result = await tapestryService.followUser({
                followerWallet,
                followedWallet,
            });
            return res.status(200).json({ status: "success", data: result });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    /**
     * POST /api/v1/tapestry/unfollow
     * Unfollow a user on Tapestry.
     */
    async unfollow(req: Request, res: Response) {
        const { followerWallet, followedWallet } = req.body;

        try {
            const result = await tapestryService.unfollowUser({
                followerWallet,
                followedWallet,
            });
            return res.status(200).json({ status: "success", data: result });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }
}

export const tapestryController = new TapestryController();
