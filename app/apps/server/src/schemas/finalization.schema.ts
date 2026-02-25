import { z } from "zod";

export const prepareFinalizeSchema = z.object({
    params: z.object({
        songId: z.string().min(1, "Song ID is required"),
    }),
});

export const confirmFinalizationSchema = z.object({
    params: z.object({
        songId: z.string().min(1, "Song ID is required"),
    }),
    body: z.object({
        onChainTxId: z.string().min(1, "On-chain transaction signature is required"),
    }),
});
