import { z } from "zod";

export const syncUserSchema = z.object({
    body: z.object({
        walletAddress: z.string().min(32, "Invalid Solana wallet address length").max(44),
        email: z.string().email("Invalid email format").optional(),
        avatarUrl: z.string().url("Invalid URL").optional(),
        name: z.string().min(2).optional(),
    }),
});
