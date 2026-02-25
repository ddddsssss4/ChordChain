import { createHash } from "crypto";
import { prisma } from "db/client";
import { SongStatus } from "db/client";

export class FinalizationService {
    /**
     * Phase 1: Prepare the finalization payload.
     * 
     * This computes the metadata hash from the song's off-chain snapshot
     * and resolves split user IDs to Solana wallet addresses for the
     * on-chain transaction payload.
     * 
     * The server does NOT sign or submit the Solana transaction.
     */
    async prepareFinalizePayload(songId: string) {
        // Fetch full song context inside a transaction for consistency
        return prisma.$transaction(async (tx) => {
            const song = await tx.song.findUnique({
                where: { id: songId },
                include: {
                    owner: true,
                    revisions: { orderBy: { createdAt: "desc" } },
                    contributions: {
                        include: { contributor: true },
                    },
                    splits: {
                        include: { user: true },
                    },
                },
            });

            if (!song) throw new Error("Song not found");
            if (song.status !== SongStatus.DRAFT) {
                throw new Error(`Song is not in DRAFT state (current: ${song.status})`);
            }

            // --- Validate splits integrity ---
            if (song.splits.length === 0) {
                throw new Error("Song has no splits defined. Add splits before finalizing.");
            }

            const totalShares = song.splits.reduce((sum, s) => sum + s.shares, 0);
            if (totalShares !== 10000) {
                throw new Error(
                    `Splits must sum to exactly 10000 basis points (current: ${totalShares})`
                );
            }

            // --- Build metadata snapshot for hashing ---
            const metadataSnapshot = {
                songId: song.id,
                title: song.title,
                description: song.description,
                contributions: song.contributions.map((c) => ({
                    wallet: c.contributor.walletAddress,
                    role: c.role,
                    content: c.content,
                })),
                revisions: song.revisions.map((r) => ({
                    versionName: r.versionName,
                    lyrics: r.lyrics,
                    audioUrl: r.audioUrl,
                    createdAt: r.createdAt.toISOString(),
                })),
                splits: song.splits.map((s) => ({
                    wallet: s.user.walletAddress,
                    shares: s.shares,
                })),
            };

            // SHA-256 hash of the canonical JSON
            const metadataHash = createHash("sha256")
                .update(JSON.stringify(metadataSnapshot))
                .digest("hex");

            // --- Resolve wallet addresses for on-chain payload ---
            const onChainSplits = song.splits.map((s) => ({
                wallet: s.user.walletAddress,
                shares: s.shares,
            }));

            // --- Transition to FINALIZATION_PENDING ---
            await tx.song.update({
                where: { id: songId },
                data: {
                    status: SongStatus.FINALIZATION_PENDING,
                    metadataHash,
                },
            });

            return {
                metadataHash,
                onChainPayload: {
                    songId: song.id,
                    metadataHash,
                    ownerWallet: song.owner.walletAddress,
                    splits: onChainSplits,
                },
            };
        });
    }

    /**
     * Phase 2: Confirm that the on-chain transaction succeeded.
     * 
     * Called by the client after the Privy embedded wallet signs and
     * submits the finalize_song TX to Solana.
     */
    async confirmFinalization(songId: string, onChainTxId: string) {
        return prisma.$transaction(async (tx) => {
            const song = await tx.song.findUnique({ where: { id: songId } });

            if (!song) throw new Error("Song not found");
            if (song.status !== SongStatus.FINALIZATION_PENDING) {
                throw new Error(
                    `Song must be in FINALIZATION_PENDING state to confirm (current: ${song.status})`
                );
            }

            return tx.song.update({
                where: { id: songId },
                data: {
                    status: SongStatus.FINALIZED,
                    onChainTxId,
                },
            });
        });
    }
}

export const finalizationService = new FinalizationService();
