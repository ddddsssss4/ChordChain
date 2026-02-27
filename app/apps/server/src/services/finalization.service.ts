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

            for (const split of song.splits) {
                if (!split.user.walletAddress) {
                    throw new Error(
                        `Contributor ${split.user.id} does not have a wallet address registered`
                    );
                }
            }

            const totalCut = song.splits.reduce((sum, s) => sum + s.fixedCut, 0);
            if (song.price && totalCut > song.price) {
                throw new Error(
                    `Splits fixed cuts exceed the song price (current cuts: ${totalCut}, price: ${song.price})`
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
                    fixedCut: s.fixedCut,
                })),
                finalizedAt: new Date().toISOString(),
            };

            const metadataHash = createHash("sha256")
                .update(JSON.stringify(metadataSnapshot))
                .digest("hex");

            if (song.price == null) {
                throw new Error("Cannot finalize a song without a price set. Please set the song price first.");
            }

            // --- 5. Build the unsigned Solana transaction ---
            const transactionBase64 = await this.buildFinalizeTx(
                song.id,
                metadataHash,
                song.owner.walletAddress,
                song.price,
                song.ownerRoyalty || 0,
                song.splits.map((s) => ({
                    wallet: s.user.walletAddress!,
                    fixedCut: s.fixedCut,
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
        priceSol: number,
        ownerRoyalty: number,
        splits: { wallet: string; fixedCut: number }[]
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

        // Convert SOL to lamports
        const priceLamports = new BN(Math.floor(priceSol * 1_000_000_000));

        // Build the instruction using the Anchor methods namespace
        const splitInputs = splits.map((s) => ({
            wallet: new PublicKey(s.wallet),
            fixedCut: new BN(Math.floor(s.fixedCut * 1_000_000_000)),
        }));

        const remainingAccounts = splits.map(s => ({
            pubkey: new PublicKey(s.wallet),
            isSigner: true,
            isWritable: false,
        }));

        const tx: Transaction = await (program.methods as any)
            .finalizeSong(songId, metadataHash, priceLamports, ownerRoyalty, splitInputs)
            .accounts({
                songState: songPDA,
                owner: ownerPubkey,
                systemProgram: SystemProgram.programId,
            })
            .remainingAccounts(remainingAccounts)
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

    /**
     * Prepares an unsigned `buy_song` Solana transaction.
     * Uses platform treasury fallback if not provided. Returns base64 string.
     */
    async prepareBuyPayload(songId: string, buyerWallet: string) {
        const song = await prisma.song.findUnique({
            where: { id: songId },
            include: { splits: { include: { user: true } }, owner: true },
        });

        if (!song || song.status !== SongStatus.FINALIZED) {
            throw new Error(`Song is not finalized or not found (current: ${song?.status || 'none'})`);
        }

        const rpcUrl = process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
        const connection = new Connection(rpcUrl, "confirmed");

        const idl = loadIDL();
        const buyerPubkey = new PublicKey(buyerWallet);
        const ownerPubkey = new PublicKey(song.owner.walletAddress!);

        // Dummy provider
        const provider = new AnchorProvider(connection, {
            publicKey: buyerPubkey,
            signTransaction: async (tx) => tx,
            signAllTransactions: async (txs) => txs,
        }, { commitment: "confirmed" });

        const program = new Program(idl, provider);
        const [songPDA] = findSongPDA(songId);
        const [platformPDA] = findPlatformPDA();

        // The platform maintains an admin & treasury. We must fetch the platform account.
        // If it doesn't exist, we fallback to buyerWallet just so it compiles, but on-chain it will fail if platform doesn't exist.
        // To be safe, wait to see if we can read it.
        let treasuryPubkey = buyerPubkey;
        try {
            const platformState: any = await (program.account as any).platformState.fetch(platformPDA);
            treasuryPubkey = platformState.treasury as PublicKey;
        } catch (e) {
            console.warn("Platform state not found, falling back to dummy treasury");
            // use a default known admin or something if available
        }

        const remainingAccounts = song.splits.map(s => ({
            pubkey: new PublicKey(s.user.walletAddress!),
            isSigner: false,
            isWritable: true, // Needs to receive SOL
        }));

        const tx: Transaction = await (program.methods as any)
            .buySong()
            .accounts({
                buyer: buyerPubkey,
                platformState: platformPDA,
                songState: songPDA,
                treasury: treasuryPubkey,
                owner: ownerPubkey,
                systemProgram: SystemProgram.programId,
            })
            .remainingAccounts(remainingAccounts)
            .transaction();

        const { blockhash } = await connection.getLatestBlockhash("confirmed");
        tx.recentBlockhash = blockhash;
        tx.feePayer = buyerPubkey;

        const serialized = tx.serialize({ requireAllSignatures: false, verifySignatures: false });

        return {
            transactionBase64: serialized.toString("base64"),
            songId: song.id,
            price: song.price,
            buyerWallet,
        };
    /**
     * Confirms purchase after client signs and broadcasts buy_song transaction.
     */
    async confirmBuy(songId: string, buyerWallet: string, txSignature: string) {
            const song = await prisma.song.findUnique({ where: { id: songId } });
            if (!song) throw new Error("Song not found");

            const user = await prisma.user.findUnique({ where: { walletAddress: buyerWallet } });
            if (!user) {
                // Alternatively we could create the user, but standard flow assumes they exist if they connected wallet
                throw new Error("Buyer not found in database");
            }

            return prisma.purchase.create({
                data: {
                    songId,
                    userId: user.id,
                    txSignature,
                },
            });
        }
    }

    export const finalizationService = new FinalizationService();
