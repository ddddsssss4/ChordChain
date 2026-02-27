import { Request, Response } from "express";
import { finalizationService } from "../services/finalization.service";

export class FinalizationController {
    /**
     * POST /api/v1/songs/:songId/finalize
     *
     * Builds the unsigned finalize_song Solana transaction and returns it
     * as base64 for the frontend (Privy) to sign and broadcast.
     */
    async prepareFinalization(req: Request, res: Response) {
        const { songId } = req.params;

        try {
            const payload = await finalizationService.prepareFinalizePayload(songId as string);
            return res.status(200).json({
                status: "success",
                message: "Transaction built. Sign and broadcast with your wallet.",
                data: payload,
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    /**
     * POST /api/v1/songs/:songId/confirm-finalization
     *
     * Records the on-chain TX signature after the client has signed
     * and broadcast the transaction. Marks the song as FINALIZED.
     */
    async confirmFinalization(req: Request, res: Response) {
        const { songId } = req.params;
        const { txSignature } = req.body;

        try {
            const song = await finalizationService.confirmFinalization(songId as string, txSignature);
            return res.status(200).json({
                status: "success",
                message: "Song finalized on-chain successfully.",
                data: {
                    songId: song.id,
                    status: song.status,
                    onChainTxId: song.onChainTxId,
                    metadataHash: song.metadataHash,
                },
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    /**
     * POST /api/v1/songs/:songId/buy
     * 
     * Builds unsigned Buy TX with fixed cuts and returns as base64 for frontend to sign.
     */
    async prepareBuy(req: Request, res: Response) {
        const { songId } = req.params;
        const { buyerWallet } = req.body;

        try {
            const payload = await finalizationService.prepareBuyPayload(songId as string, buyerWallet);
            return res.status(200).json({
                status: "success",
                message: "Buy transaction built. Sign and broadcast with your wallet.",
                data: payload,
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    /**
     * POST /api/v1/songs/:songId/confirm-buy
     *
     * Records the on-chain TX signature after the client has signed
     * and broadcast the buy transaction. Creates a Purchase record.
     */
    async confirmBuy(req: Request, res: Response) {
        const { songId } = req.params;
        const { txSignature, buyerWallet } = req.body;

        try {
            const purchase = await finalizationService.confirmBuy(
                songId as string,
                buyerWallet,
                txSignature
            );
            return res.status(200).json({
                status: "success",
                message: "Purchase confirmed.",
                data: purchase,
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    /**
     * POST /api/v1/songs/:songId/update-song
     *
     * Builds the unsigned update_song Solana transaction and returns it
     * as base64 for the frontend (Privy) to sign and broadcast.
     */
    async prepareUpdate(req: Request, res: Response) {
        const { songId } = req.params;
        const { price } = req.body;

        try {
            const payload = await finalizationService.prepareUpdatePayload(songId as string, price);
            return res.status(200).json({
                status: "success",
                message: "Update transaction built. Sign and broadcast with your wallet.",
                data: payload,
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    /**
     * POST /api/v1/songs/:songId/confirm-update
     *
     * Records the on-chain TX signature after the client has signed
     * and broadcast the update transaction. Updates the song model.
     */
    async confirmUpdate(req: Request, res: Response) {
        const { songId } = req.params;
        const { txSignature } = req.body;

        try {
            const song = await finalizationService.confirmUpdate(songId as string, txSignature);
            return res.status(200).json({
                status: "success",
                message: "Song updated on-chain successfully.",
                data: {
                    songId: song.id,
                    status: song.status,
                    onChainTxId: song.onChainTxId, // might want to store the latest tx ID
                    metadataHash: song.metadataHash,
                },
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    async prepareDelete(req: Request, res: Response) {
        const { songId } = req.params;
        try {
            const payload = await finalizationService.prepareDeletePayload(songId as string);
            return res.status(200).json({ status: "success", data: payload });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    async confirmDelete(req: Request, res: Response) {
        const { songId } = req.params;
        const { txSignature } = req.body;
        try {
            await finalizationService.confirmDelete(songId as string, txSignature);
            return res.status(200).json({ status: "success", message: "Song deleted on-chain and off-chain" });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    async prepareInitPlatform(req: Request, res: Response) {
        const { adminWallet } = req.body;
        if (!adminWallet) {
            return res.status(400).json({ status: "error", message: "adminWallet is required" });
        }
        try {
            const payload = await finalizationService.prepareInitPlatform(adminWallet);
            return res.status(200).json({ status: "success", data: payload });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }
}

export const finalizationController = new FinalizationController();
