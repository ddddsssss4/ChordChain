import { createHash } from "crypto";
import { prisma } from "db/client";
import { SongStatus } from "db/client";
import {
    Connection,
    PublicKey,
    Transaction,
    SystemProgram,
} from "@solana/web3.js";
import { AnchorProvider, Program, BN, Idl } from "@coral-xyz/anchor";
import * as fs from "fs";
import * as path from "path";

// ---- Constants ----
const PROGRAM_ID = new PublicKey("C8iD9mBjRwBEcVuWstfgEShGpt5hVeVWK3yuwNRfzvDV");

function loadIDL(): Idl {
    // IDL lives at the root of the monorepo, built by `anchor build`
    const idlPath = path.resolve(__dirname, "../../../../../target/idl/chordchain.json");
    return JSON.parse(fs.readFileSync(idlPath, "utf-8")) as Idl;
}

function findPlatformPDA(): [PublicKey, number] {
    return PublicKey.findProgramAddressSync([Buffer.from("platform")], PROGRAM_ID);
}

function findSongPDA(songId: string): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
        [Buffer.from("song"), Buffer.from(songId)],
        PROGRAM_ID
    );
}

// ---- Service ----

export class FinalizationService {
    /**
     * Prepares the finalization payload.
     *
     * 1. Loads song + splits + wallets from DB
     * 2. Validates splits integrity
     * 3. Computes SHA-256 metadata hash
     * 4. Builds an **unsigned** Anchor finalize_song transaction
     * 5. Updates song status to FINALIZATION_PENDING
     * 6. Returns serialized transaction (base64) for the frontend to sign via Privy
     */
    async prepareFinalizePayload(songId: string) {
        return prisma.$transaction(async (tx) => {
            // --- 1. Load song with full context ---
            const song = await tx.song.findUnique({
                where: { id: songId },
                include: {
                    owner: true,
                    revisions: { orderBy: { createdAt: "desc" } },
                    contributions: { include: { contributor: true } },
                    splits: { include: { user: true } },
                },
            });

            if (!song) throw new Error("Song not found");
            if (song.status !== SongStatus.DRAFT) {
                throw new Error(`Song is not in DRAFT state (current: ${song.status})`);
            }

            // --- 2. Validate owner has a wallet ---
            if (!song.owner.walletAddress) {
                throw new Error("Song owner does not have a wallet address registered");
            }

            // --- 3. Validate splits ---
            if (song.splits.length === 0) {
                throw new Error("Song has no splits defined. Add splits before finalizing.");
            }

            for (const split of song.splits) {
                if (!split.user.walletAddress) {
                    throw new Error(
                        `Contributor ${split.user.id} does not have a wallet address registered`
                    );
                }
            }

            const totalShares = song.splits.reduce((sum, s) => sum + s.shares, 0);
            if (totalShares !== 10000) {
                throw new Error(
                    `Splits must sum to exactly 10000 basis points (current: ${totalShares})`
                );
            }

            // --- 4. Build metadata snapshot and hash ---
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
                finalizedAt: new Date().toISOString(),
            };

            const metadataHash = createHash("sha256")
                .update(JSON.stringify(metadataSnapshot))
                .digest("hex");

            // --- 5. Build the unsigned Solana transaction ---
            const transactionBase64 = await this.buildFinalizeTx(
                song.id,
                metadataHash,
                song.owner.walletAddress,
                song.splits.map((s) => ({
                    wallet: s.user.walletAddress!,
                    shares: s.shares,
                }))
            );

            // --- 6. Update DB: lock to FINALIZATION_PENDING ---
            await tx.song.update({
                where: { id: songId },
                data: {
                    status: SongStatus.FINALIZATION_PENDING,
                    metadataHash,
                },
            });

            return {
                transactionBase64,
                metadataHash,
                songId: song.id,
                ownerWallet: song.owner.walletAddress,
            };
        });
    }

    /**
     * Builds the unsigned `finalize_song` Anchor transaction.
     * Returns it as a base64 string ready for the Privy client to sign and broadcast.
     */
    private async buildFinalizeTx(
        songId: string,
        metadataHash: string,
        ownerWallet: string,
        splits: { wallet: string; shares: number }[]
    ): Promise<string> {
        const rpcUrl = process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
        const connection = new Connection(rpcUrl, "confirmed");

        const idl = loadIDL();
        const ownerPubkey = new PublicKey(ownerWallet);

        // AnchorProvider in read-only mode — no wallet needed to BUILD a tx
        // The wallet field is a dummy; only used if we were submitting server-side
        const provider = new AnchorProvider(connection, {
            publicKey: ownerPubkey,
            signTransaction: async (tx) => tx,
            signAllTransactions: async (txs) => txs,
        }, { commitment: "confirmed" });

        const program = new Program(idl, provider);
        const [songPDA] = findSongPDA(songId);

        // Build the instruction using the Anchor methods namespace
        const splitInputs = splits.map((s) => ({
            wallet: new PublicKey(s.wallet),
            shares: s.shares,
        }));

        const tx: Transaction = await (program.methods as any)
            .finalizeSong(songId, metadataHash, splitInputs)
            .accounts({
                songState: songPDA,
                owner: ownerPubkey,
                systemProgram: SystemProgram.programId,
            })
            .transaction();

        // Attach a recent blockhash (required for serialization)
        const { blockhash } = await connection.getLatestBlockhash("confirmed");
        tx.recentBlockhash = blockhash;
        tx.feePayer = ownerPubkey;

        // Serialize WITHOUT signing — the client signs with Privy
        const serialized = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
        return serialized.toString("base64");
    }

    /**
     * Confirms finalization after the client has signed and broadcast the TX.
     * Marks the song as FINALIZED and stores the on-chain TX signature.
     */
    async confirmFinalization(songId: string, txSignature: string) {
        const song = await prisma.song.findUnique({ where: { id: songId } });

        if (!song) throw new Error("Song not found");
        if (song.status !== SongStatus.FINALIZATION_PENDING) {
            throw new Error(
                `Song is not pending finalization (current: ${song.status})`
            );
        }

        return prisma.song.update({
            where: { id: songId },
            data: {
                status: SongStatus.FINALIZED,
                onChainTxId: txSignature,
            },
        });
    }
}

export const finalizationService = new FinalizationService();
