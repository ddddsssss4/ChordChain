import { Request, Response } from "express";
import { finalizationService } from "../services/finalization.service";

export class FinalizationController {
    async prepareFinalization(req: Request, res: Response) {
        const { songId } = req.params;

        try {
            const result = await finalizationService.prepareFinalizePayload(
                songId as string
            );

            return res.status(200).json({
                status: "success",
                message: "Finalization payload prepared. Sign and submit the on-chain transaction.",
                data: result,
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    async confirmFinalization(req: Request, res: Response) {
        const { songId } = req.params;
        const { onChainTxId } = req.body;

        try {
            const song = await finalizationService.confirmFinalization(
                songId as string,
                onChainTxId
            );

            return res.status(200).json({
                status: "success",
                message: "Song finalized and locked on-chain.",
                data: song,
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }
}

export const finalizationController = new FinalizationController();
