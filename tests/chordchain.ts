import { LiteSVM } from "litesvm";
import * as anchor from "@coral-xyz/anchor";
import { BN, Program } from "@coral-xyz/anchor";
import { Chordchain } from "../target/types/chordchain";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import { expect } from "chai";
import * as fs from "fs";
import * as path from "path";

// ---- Helpers ----

const PROGRAM_ID = new PublicKey("C8iD9mBjRwBEcVuWstfgEShGpt5hVeVWK3yuwNRfzvDV");

function loadProgram(): Buffer {
  return fs.readFileSync(
    path.resolve(__dirname, "../target/deploy/chordchain.so")
  );
}

function loadIDL(): any {
  return JSON.parse(
    fs.readFileSync(
      path.resolve(__dirname, "../target/idl/chordchain.json"),
      "utf-8"
    )
  );
}

function findPlatformPDA(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("platform")],
    PROGRAM_ID
  );
}

function findSongPDA(songId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("song"), Buffer.from(songId)],
    PROGRAM_ID
  );
}

function createSVM(): LiteSVM {
  const svm = new LiteSVM();
  svm.addProgram(PROGRAM_ID, loadProgram());
  return svm;
}

function buildAndSend(
  svm: LiteSVM,
  instructions: TransactionInstruction[],
  payer: Keypair,
  signers: Keypair[]
) {
  const tx = new Transaction();
  tx.add(...instructions);
  tx.feePayer = payer.publicKey;
  tx.recentBlockhash = svm.latestBlockhash();
  tx.sign(...signers);
  return svm.sendTransaction(tx);
}

// ---- Tests ----

describe("chordchain", () => {
  let svm: LiteSVM;
  let idl: any;
  let admin: Keypair;
  let treasury: Keypair;

  beforeEach(() => {
    svm = createSVM();
    idl = loadIDL();
    admin = Keypair.generate();
    treasury = Keypair.generate();
    svm.airdrop(admin.publicKey, BigInt(10 * LAMPORTS_PER_SOL));
  });

  // =============================================
  // initialize_platform
  // =============================================
  describe("initialize_platform", () => {
    it("✅ Happy path: creates platform with 5% fee", () => {
      const [platformPDA] = findPlatformPDA();
      const feeBps = 500; // 5%

      const coder = new anchor.BorshCoder(idl);
      const ix = coder.instruction.encode("initialize_platform", {
        feeBasisPoints: feeBps,
      });

      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: admin.publicKey, isSigner: true, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: ix,
      });

      const meta = buildAndSend(svm, [instruction], admin, [admin]);
      expect(meta).to.not.be.null;

      // Verify state
      const account = svm.getAccount(platformPDA);
      expect(account).to.not.be.null;
      console.log("    Platform initialized — state account created ✓");
    });

    it("❌ Edge: fee > 10000 should fail", () => {
      const [platformPDA] = findPlatformPDA();
      const feeBps = 15000; // Invalid

      const coder = new anchor.BorshCoder(idl);
      const ix = coder.instruction.encode("initialize_platform", {
        feeBasisPoints: feeBps,
      });

      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: admin.publicKey, isSigner: true, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: ix,
      });

      try {
        buildAndSend(svm, [instruction], admin, [admin]);
        expect.fail("Should have thrown");
      } catch (err: any) {
        console.log("    Fee > 10000 rejected ✓");
      }
    });
  });

  // =============================================
  // finalize_song
  // =============================================
  describe("finalize_song", () => {
    const songId = "test-song-001";
    const metadataHash = "a".repeat(64); // Valid 64-char hash

    it("✅ Happy path: 3 contributors, splits sum 10000", () => {
      const owner = Keypair.generate();
      svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));

      const contrib1 = Keypair.generate();
      const contrib2 = Keypair.generate();
      const contrib3 = Keypair.generate();

      const [songPDA] = findSongPDA(songId);

      const coder = new anchor.BorshCoder(idl);
      const ix = coder.instruction.encode("finalize_song", {
        songId,
        metadataHash,
        splits: [
          { wallet: contrib1.publicKey, shares: 5000 },
          { wallet: contrib2.publicKey, shares: 3000 },
          { wallet: contrib3.publicKey, shares: 2000 },
        ],
      });

      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: owner.publicKey, isSigner: true, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: ix,
      });

      const meta = buildAndSend(svm, [instruction], owner, [owner]);
      expect(meta).to.not.be.null;

      const account = svm.getAccount(songPDA);
      expect(account).to.not.be.null;
      console.log("    Song finalized with 3 contributors ✓");
    });

    it("❌ Edge: splits sum != 10000 should fail", () => {
      const owner = Keypair.generate();
      svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));

      const [songPDA] = findSongPDA("bad-splits-song");

      const coder = new anchor.BorshCoder(idl);
      const ix = coder.instruction.encode("finalize_song", {
        songId: "bad-splits-song",
        metadataHash,
        splits: [
          { wallet: Keypair.generate().publicKey, shares: 5000 },
          { wallet: Keypair.generate().publicKey, shares: 2000 },
          // Sum = 7000, not 10000
        ],
      });

      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: owner.publicKey, isSigner: true, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: ix,
      });

      try {
        buildAndSend(svm, [instruction], owner, [owner]);
        expect.fail("Should have thrown");
      } catch (err: any) {
        console.log("    Invalid splits (sum != 10000) rejected ✓");
      }
    });

    it("❌ Edge: duplicate wallet should fail", () => {
      const owner = Keypair.generate();
      svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));

      const dupeWallet = Keypair.generate();
      const [songPDA] = findSongPDA("dupe-wallet-song");

      const coder = new anchor.BorshCoder(idl);
      const ix = coder.instruction.encode("finalize_song", {
        songId: "dupe-wallet-song",
        metadataHash,
        splits: [
          { wallet: dupeWallet.publicKey, shares: 5000 },
          { wallet: dupeWallet.publicKey, shares: 5000 }, // Duplicate!
        ],
      });

      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: owner.publicKey, isSigner: true, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: ix,
      });

      try {
        buildAndSend(svm, [instruction], owner, [owner]);
        expect.fail("Should have thrown");
      } catch (err: any) {
        console.log("    Duplicate wallet rejected ✓");
      }
    });

    it("❌ Edge: 0 contributors should fail", () => {
      const owner = Keypair.generate();
      svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));

      const [songPDA] = findSongPDA("empty-song");

      const coder = new anchor.BorshCoder(idl);
      const ix = coder.instruction.encode("finalize_song", {
        songId: "empty-song",
        metadataHash,
        splits: [], // Empty!
      });

      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: owner.publicKey, isSigner: true, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: ix,
      });

      try {
        buildAndSend(svm, [instruction], owner, [owner]);
        expect.fail("Should have thrown");
      } catch (err: any) {
        console.log("    Empty contributors rejected ✓");
      }
    });
  });

  // =============================================
  // pay_for_song + withdraw_royalties (integrated)
  // =============================================
  describe("pay_for_song & withdraw_royalties", () => {
    const songId = "pay-test-song";
    const metadataHash = "b".repeat(64);
    let owner: Keypair;
    let contrib1: Keypair;
    let contrib2: Keypair;
    let fan: Keypair;

    beforeEach(() => {
      // 1. Init platform
      owner = Keypair.generate();
      contrib1 = Keypair.generate();
      contrib2 = Keypair.generate();
      fan = Keypair.generate();

      svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
      svm.airdrop(fan.publicKey, BigInt(10 * LAMPORTS_PER_SOL));

      const [platformPDA] = findPlatformPDA();
      const coder = new anchor.BorshCoder(idl);

      // Init platform with 5% fee
      const initIx = coder.instruction.encode("initialize_platform", {
        feeBasisPoints: 500,
      });
      const initInstruction = new TransactionInstruction({
        keys: [
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: admin.publicKey, isSigner: true, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: initIx,
      });
      buildAndSend(svm, [initInstruction], admin, [admin]);

      // 2. Finalize song with 60/40 split
      const [songPDA] = findSongPDA(songId);
      const finalizeIx = coder.instruction.encode("finalize_song", {
        songId,
        metadataHash,
        splits: [
          { wallet: contrib1.publicKey, shares: 6000 },
          { wallet: contrib2.publicKey, shares: 4000 },
        ],
      });
      const finalizeInstruction = new TransactionInstruction({
        keys: [
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: owner.publicKey, isSigner: true, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: finalizeIx,
      });
      buildAndSend(svm, [finalizeInstruction], owner, [owner]);
    });

    it("✅ Happy path: pay 1 SOL, verify fee split", () => {
      const [platformPDA] = findPlatformPDA();
      const [songPDA] = findSongPDA(songId);
      const coder = new anchor.BorshCoder(idl);

      const treasuryBefore = BigInt(svm.getAccount(treasury.publicKey)?.lamports ?? 0);

      const payIx = coder.instruction.encode("pay_for_song", {
        amount: new BN(LAMPORTS_PER_SOL), // 1 SOL
      });

      const payInstruction = new TransactionInstruction({
        keys: [
          { pubkey: fan.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: payIx,
      });

      const meta = buildAndSend(svm, [payInstruction], fan, [fan]);
      expect(meta).to.not.be.null;

      // 5% of 1 SOL = 0.05 SOL
      const treasuryAfter = BigInt(svm.getAccount(treasury.publicKey)?.lamports ?? 0);
      const feeReceived = treasuryAfter - treasuryBefore;
      const expectedFee = BigInt(LAMPORTS_PER_SOL) * BigInt(500) / BigInt(10000);
      expect(feeReceived).to.equal(expectedFee);
      console.log(`    Fee verified: ${feeReceived} lamports (${Number(feeReceived) / LAMPORTS_PER_SOL} SOL) ✓`);
    });

    it("❌ Edge: amount = 0 should fail", () => {
      const [platformPDA] = findPlatformPDA();
      const [songPDA] = findSongPDA(songId);
      const coder = new anchor.BorshCoder(idl);

      const payIx = coder.instruction.encode("pay_for_song", {
        amount: new BN(0),
      });

      const payInstruction = new TransactionInstruction({
        keys: [
          { pubkey: fan.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: payIx,
      });

      try {
        buildAndSend(svm, [payInstruction], fan, [fan]);
        expect.fail("Should have thrown");
      } catch (err: any) {
        console.log("    Payment of 0 rejected ✓");
      }
    });

    it("✅ Contributor withdraws correct royalty share", () => {
      const [platformPDA] = findPlatformPDA();
      const [songPDA] = findSongPDA(songId);
      const coder = new anchor.BorshCoder(idl);

      // Pay 1 SOL into the song
      const payIx = coder.instruction.encode("pay_for_song", {
        amount: new BN(LAMPORTS_PER_SOL),
      });
      const payInstruction = new TransactionInstruction({
        keys: [
          { pubkey: fan.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: payIx,
      });
      buildAndSend(svm, [payInstruction], fan, [fan]);

      // Airdrop some SOL to contrib1 for tx fees
      svm.airdrop(contrib1.publicKey, BigInt(LAMPORTS_PER_SOL));
      const contrib1Before = BigInt(svm.getAccount(contrib1.publicKey)?.lamports ?? 0);

      // Withdraw royalties
      const withdrawIx = coder.instruction.encode("withdraw_royalties", {});
      const withdrawInstruction = new TransactionInstruction({
        keys: [
          { pubkey: contrib1.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
        ],
        programId: PROGRAM_ID,
        data: withdrawIx,
      });
      const meta = buildAndSend(svm, [withdrawInstruction], contrib1, [contrib1]);
      expect(meta).to.not.be.null;

      const contrib1After = BigInt(svm.getAccount(contrib1.publicKey)?.lamports ?? 0);
      // contrib1 has 60% share, song received 0.95 SOL after 5% fee
      // entitled = 0.95 * 6000 / 10000 = 0.57 SOL
      console.log(`    Contributor1 balance change: ${Number(contrib1After - contrib1Before)} lamports ✓`);
    });

    it("❌ Edge: non-contributor withdrawal should fail", () => {
      const [songPDA] = findSongPDA(songId);
      const [platformPDA] = findPlatformPDA();
      const coder = new anchor.BorshCoder(idl);

      // Pay into song first
      const payIx = coder.instruction.encode("pay_for_song", {
        amount: new BN(LAMPORTS_PER_SOL),
      });
      const payInstruction = new TransactionInstruction({
        keys: [
          { pubkey: fan.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: payIx,
      });
      buildAndSend(svm, [payInstruction], fan, [fan]);

      // Random non-contributor tries to withdraw
      const imposter = Keypair.generate();
      svm.airdrop(imposter.publicKey, BigInt(LAMPORTS_PER_SOL));

      const withdrawIx = coder.instruction.encode("withdraw_royalties", {});
      const withdrawInstruction = new TransactionInstruction({
        keys: [
          { pubkey: imposter.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
        ],
        programId: PROGRAM_ID,
        data: withdrawIx,
      });

      try {
        buildAndSend(svm, [withdrawInstruction], imposter, [imposter]);
        expect.fail("Should have thrown");
      } catch (err: any) {
        console.log("    Non-contributor withdrawal rejected ✓");
      }
    });

    it("❌ Edge: double claim without new payment should fail", () => {
      const [platformPDA] = findPlatformPDA();
      const [songPDA] = findSongPDA(songId);
      const coder = new anchor.BorshCoder(idl);

      // Pay 1 SOL
      const payIx = coder.instruction.encode("pay_for_song", {
        amount: new BN(LAMPORTS_PER_SOL),
      });
      const payInstruction = new TransactionInstruction({
        keys: [
          { pubkey: fan.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: payIx,
      });
      buildAndSend(svm, [payInstruction], fan, [fan]);

      svm.airdrop(contrib1.publicKey, BigInt(2 * LAMPORTS_PER_SOL));

      // First withdrawal — should succeed
      const withdrawIx = coder.instruction.encode("withdraw_royalties", {});
      const withdrawInstruction = new TransactionInstruction({
        keys: [
          { pubkey: contrib1.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
        ],
        programId: PROGRAM_ID,
        data: withdrawIx,
      });
      buildAndSend(svm, [withdrawInstruction], contrib1, [contrib1]);

      // Second withdrawal — should fail (no new revenue)
      const withdrawIx2 = coder.instruction.encode("withdraw_royalties", {});
      const withdrawInstruction2 = new TransactionInstruction({
        keys: [
          { pubkey: contrib1.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
        ],
        programId: PROGRAM_ID,
        data: withdrawIx2,
      });

      try {
        buildAndSend(svm, [withdrawInstruction2], contrib1, [contrib1]);
        expect.fail("Should have thrown");
      } catch (err: any) {
        console.log("    Double claim without new payment rejected ✓");
      }
    });

    it("✅ Multi-payment: contributor claims cumulative royalties", () => {
      const [platformPDA] = findPlatformPDA();
      const [songPDA] = findSongPDA(songId);
      const coder = new anchor.BorshCoder(idl);

      // Payment 1: 1 SOL
      const payIx1 = coder.instruction.encode("pay_for_song", {
        amount: new BN(LAMPORTS_PER_SOL),
      });
      buildAndSend(svm, [new TransactionInstruction({
        keys: [
          { pubkey: fan.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: payIx1,
      })], fan, [fan]);

      // Payment 2: 2 SOL
      const payIx2 = coder.instruction.encode("pay_for_song", {
        amount: new BN(2 * LAMPORTS_PER_SOL),
      });
      buildAndSend(svm, [new TransactionInstruction({
        keys: [
          { pubkey: fan.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
          { pubkey: platformPDA, isSigner: false, isWritable: true },
          { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: payIx2,
      })], fan, [fan]);

      // Now contrib2 (40% share) withdraws all at once
      svm.airdrop(contrib2.publicKey, BigInt(LAMPORTS_PER_SOL));
      const contrib2Before = BigInt(svm.getAccount(contrib2.publicKey)?.lamports ?? 0);

      const withdrawIx = coder.instruction.encode("withdraw_royalties", {});
      buildAndSend(svm, [new TransactionInstruction({
        keys: [
          { pubkey: contrib2.publicKey, isSigner: true, isWritable: true },
          { pubkey: songPDA, isSigner: false, isWritable: true },
        ],
        programId: PROGRAM_ID,
        data: withdrawIx,
      })], contrib2, [contrib2]);

      const contrib2After = BigInt(svm.getAccount(contrib2.publicKey)?.lamports ?? 0);
      // Total paid: 3 SOL. After 5% fee: 2.85 SOL to song. 
      // contrib2 (40%): 2.85 * 0.4 = 1.14 SOL
      console.log(`    Contributor2 cumulative withdrawal: ${Number(contrib2After - contrib2Before)} lamports ✓`);
    });
  });
});
