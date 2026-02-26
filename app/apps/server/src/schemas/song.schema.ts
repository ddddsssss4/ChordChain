import { z } from "zod";

export const createSongSchema = z.object({
    body: z.object({
        title: z.string().min(1, "Title is required").max(100),
        description: z.string().max(500).optional(),
        price: z.number().min(0, "Price cannot be negative").optional(),
        ownerId: z.string().min(1, "Owner ID is required"), // Intended to be extracted from Auth middleware later
    }),
});

export const addRevisionSchema = z.object({
    body: z.object({
        versionName: z.string().min(1, "Version name is required").max(50),
        lyrics: z.string().optional(),
        audioUrl: z.string().url("Must be a valid URL (e.g. IPFS link)").optional(),
    }).refine(data => data.lyrics || data.audioUrl, {
        message: "A revision must contain either lyrics or an audioUrl",
        path: ["body"],
    }),
    params: z.object({
        songId: z.string(),
    }),
});

export const addContributionSchema = z.object({
    body: z.object({
        contributorId: z.string().min(1, "Contributor ID (wallet) is required"),
        role: z.enum(["PRODUCER", "VOCALIST", "LYRICIST", "ENGINEER", "OTHER"]),
        content: z.string().max(250).optional(),
        requestedShares: z.number().int().min(1).max(10000).optional(),
    }),
    params: z.object({
        songId: z.string(),
    }),
});

export const reviewContributionSchema = z.object({
    body: z.object({
        status: z.enum(["ACCEPTED", "REJECTED"]),
        reviewNotes: z.string().optional(), // In case we want to add a note later
    }),
    params: z.object({
        songId: z.string(),
        contributionId: z.string(),
    }),
});

export const updateSplitsSchema = z.object({
    body: z.object({
        splits: z.array(
            z.object({
                userId: z.string().min(1, "User ID is required"),
                shares: z.number().int().positive("Shares must be a positive integer"),
            })
        ).min(1, "At least one split is required"),
    }).refine((data) => {
        const totalShares = data.splits.reduce((sum, split) => sum + split.shares, 0);
        return totalShares === 10000;
    }, {
        message: "Total split shares must exactly equal 10000 (100% in basis points)",
        path: ["splits"],
    }),
    params: z.object({
        songId: z.string(),
    }),
});
