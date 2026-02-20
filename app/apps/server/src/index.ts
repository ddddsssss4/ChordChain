import express, { Request, Response } from "express";
import cors from "cors";
import { prisma } from "db/client";

const app = express();
const port = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());

app.get("/health", (req: Request, res: Response) => {
    res.json({ status: "ok" });
});

// ==========================================
// 1. Identity Layer (Users)
// ==========================================

// Sync user identity from Privy / Solana
app.post("/users/sync", async (req: Request, res: Response) => {
    try {
        const { walletAddress, email } = req.body;

        if (!walletAddress) {
            return res.status(400).json({ error: "walletAddress is required" });
        }

        const user = await prisma.user.upsert({
            where: { walletAddress },
            update: { email },
            create: { walletAddress, email },
        });

        res.json(user);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 2. Creative Collaboration Layer (Songs)
// ==========================================

// Create a new song draft
app.post("/songs", async (req: Request, res: Response) => {
    try {
        const { title, ownerId } = req.body;
        const song = await prisma.song.create({
            data: {
                title,
                ownerId,
            },
        });
        res.json(song);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

// Get a song with all its data
app.get("/songs/:id", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const song = await prisma.song.findUnique({
            where: { id },
            include: {
                revisions: true,
                contributions: true,
                splits: true,
                owner: true,
            },
        });

        if (!song) {
            return res.status(404).json({ error: "Song not found" });
        }

        res.json(song);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

// Add a revision (Lyrics / Audio)
app.post("/songs/:id/revisions", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { lyrics, audioUrl } = req.body;

        const revision = await prisma.revision.create({
            data: {
                songId: id,
                lyrics,
                audioUrl,
            },
        });

        res.json(revision);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

// Add a contribution role
app.post("/songs/:id/contributions", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { contributorId, role, content } = req.body;

        const contribution = await prisma.contribution.create({
            data: {
                songId: id,
                contributorId,
                role,
                content,
            },
        });

        res.json(contribution);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

// Set pending splits for a song
app.post("/songs/:id/splits", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { splits } = req.body; // Array of { userId, shares }

        // In a real app, verify total shares == 10000 (100%) and that song is NOT finalized
        const song = await prisma.song.findUnique({ where: { id } });
        if (song?.isFinalized) {
            return res.status(400).json({ error: "Cannot modify splits of a finalized song" });
        }

        // Delete old splits and recreate them entirely (simplified logic)
        await prisma.split.deleteMany({
            where: { songId: id },
        });

        const createdSplits = await prisma.split.createMany({
            data: splits.map((s: any) => ({
                songId: id,
                userId: s.userId,
                shares: s.shares,
            })),
        });

        res.json(createdSplits);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 3. Royalty Finalization Layer (On-chain)
// ==========================================

// Mark song as finalized (after Smart Contract execution)
app.post("/songs/:id/finalize", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { metadataHash } = req.body;

        const song = await prisma.song.update({
            where: { id },
            data: {
                isFinalized: true,
                metadataHash,
            },
        });

        res.json(song);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(port, () => {
    console.log(`Express collaborative music server listening on port ${port}`);
});
