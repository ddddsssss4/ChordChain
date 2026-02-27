import { z } from "zod";

// Schema for POST /api/v1/songs/:songId/finalize
// No body required — songId is in the URL params
export const prepareFinalizeSchema = z.object({
    params: z.object({
        songId: z.string().min(1, "Song ID is required"),
    }),
});

// Schema for POST /api/v1/songs/:songId/confirm-finalization
export const confirmFinalizationSchema = z.object({
    params: z.object({
        songId: z.string().min(1, "Song ID is required"),
    }),
    body: z.object({
        txSignature: z
            .string()
            .min(1, "Transaction signature is required")
            .max(128, "Transaction signature is too long"),
    }),
});

// Schema for POST /api/v1/songs/:songId/buy
export const prepareBuySchema = z.object({
    params: z.object({
        songId: z.string().min(1, "Song ID is required"),
    }),
    body: z.object({
        buyerWallet: z.string().min(32).max(44, "Invalid wallet address"),
    }),
});

// Schema for POST /api/v1/songs/:songId/confirm-buy
export const confirmBuySchema = z.object({
    params: z.object({
        songId: z.string().min(1, "Song ID is required"),
    }),
    body: z.object({
        txSignature: z
            .string()
            .min(1, "Transaction signature is required")
            .max(128, "Transaction signature is too long"),
        buyerWallet: z.string().min(32).max(44, "Invalid wallet address"),
    }),
});

// Schema for POST /api/v1/songs/:songId/update-song
export const prepareUpdateSchema = z.object({
    params: z.object({
        songId: z.string().min(1, "Song ID is required"),
    }),
    body: z.object({
        price: z.number().optional(), // New price in SOL
    }),
});
