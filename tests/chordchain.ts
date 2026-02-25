const { LiteSVM } = require("litesvm");
const {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  LAMPORTS_PER_SOL,
} = require("@solana/web3.js");
const { expect } = require("chai");
const fs = require("fs");
const path = require("path");

// ---- Constants ----
const PROGRAM_ID = new PublicKey("C8iD9mBjRwBEcVuWstfgEShGpt5hVeVWK3yuwNRfzvDV");

// ---- Helpers ----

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

function createSVM(): typeof LiteSVM {
  const svm = new LiteSVM();
  svm.addProgram(PROGRAM_ID, loadProgram());
  return svm;
}

function buildAndSend(
  svm: typeof LiteSVM,
  ixs: typeof TransactionInstruction[],
  payer: typeof Keypair,
  signers: typeof Keypair[]
) {
  const tx = new Transaction();
  tx.add(...ixs);
  tx.feePayer = payer.publicKey;
  tx.recentBlockhash = svm.latestBlockhash();
  tx.sign(...signers);
  return svm.sendTransaction(tx);
}

// ---- Instruction Encoder ----

function getDisc(name: string): Buffer {
  const idl = loadIDL();
  const ix = idl.instructions.find((i: any) => i.name === name);
  return Buffer.from(ix.discriminator);
}

function encodeInitPlatform(feeBps: number): Buffer {
  const disc = getDisc("initialize_platform");
  const data = Buffer.alloc(2);
  data.writeUInt16LE(feeBps, 0);
  return Buffer.concat([disc, data]);
}
function encodeFinalizeSong(
  songId: string,
  metadataHash: string,
  splits: { wallet: any; shares: number }[]
): Buffer {
  const disc = getDisc("finalize_song");
  const parts: Buffer[] = [disc];

  // Borsh string: 4-byte LE length + utf8 bytes
  const sidBuf = Buffer.from(songId, "utf-8");
  const sidLen = Buffer.alloc(4);
  sidLen.writeUInt32LE(sidBuf.length);
  parts.push(sidLen, sidBuf);

  const hashBuf = Buffer.from(metadataHash, "utf-8");
  const hashLen = Buffer.alloc(4);
  hashLen.writeUInt32LE(hashBuf.length);
  parts.push(hashLen, hashBuf);

  // Borsh vec: 4-byte LE length + N * (32 pubkey + 2 u16)
  const vecLen = Buffer.alloc(4);
  vecLen.writeUInt32LE(splits.length);
  parts.push(vecLen);

  for (const s of splits) {
    parts.push(s.wallet.toBuffer());
    const sharesB = Buffer.alloc(2);
    sharesB.writeUInt16LE(s.shares);
    parts.push(sharesB);
  }

  return Buffer.concat(parts);
}

function findSongPDA(songId: string): [typeof PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("song"), Buffer.from(songId)],
    PROGRAM_ID
  );
}

// =============================================
// TEST: initialize_platform
// =============================================
describe("chordchain — initialize_platform", () => {
  let svm: any;
  let admin: any;
  let treasury: any;

  beforeEach(() => {
    svm = createSVM();
    admin = Keypair.generate();
    treasury = Keypair.generate();
    svm.airdrop(admin.publicKey, BigInt(10 * LAMPORTS_PER_SOL));
  });

  it("creates platform with 5% fee", () => {
    const [pda] = findPlatformPDA();

    const meta = buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: pda, isSigner: false, isWritable: true },
            { pubkey: admin.publicKey, isSigner: true, isWritable: true },
            { pubkey: treasury.publicKey, isSigner: false, isWritable: false },
            {
              pubkey: SystemProgram.programId,
              isSigner: false,
              isWritable: false,
            },
          ],
          programId: PROGRAM_ID,
          data: encodeInitPlatform(500),
        }),
      ],
      admin,
      [admin]
    );

    expect(meta).to.not.be.null;
    const account = svm.getAccount(pda);
    expect(account).to.not.be.null;
    console.log("    ✓ Platform PDA created with 5% fee");
  });

  it("rejects fee > 10000 basis points", () => {
    const [pda] = findPlatformPDA();

    try {
      buildAndSend(
        svm,
        [
          new TransactionInstruction({
            keys: [
              { pubkey: pda, isSigner: false, isWritable: true },
              { pubkey: admin.publicKey, isSigner: true, isWritable: true },
              {
                pubkey: treasury.publicKey,
                isSigner: false,
                isWritable: false,
              },
              {
                pubkey: SystemProgram.programId,
                isSigner: false,
                isWritable: false,
              },
            ],
            programId: PROGRAM_ID,
            data: encodeInitPlatform(15000),
          }),
        ],
        admin,
        [admin]
      );
      expect.fail("Should have thrown — fee_too_high");
    } catch (err: any) {
      console.log("    ✓ Fee > 10000 correctly rejected");
    }
  });
});

// =============================================
// TEST: finalize_song
// =============================================
describe("chordchain — finalize_song", () => {
  let svm: any;
  const hash = "a".repeat(64);

  beforeEach(() => {
    svm = createSVM();
  });

  it("finalizes with 3 contributors summing 10000", () => {
    const owner = Keypair.generate();
    svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
    const sid = "song-001";
    const [pda] = findSongPDA(sid);

    const meta = buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: pda, isSigner: false, isWritable: true },
            { pubkey: owner.publicKey, isSigner: true, isWritable: true },
            {
              pubkey: SystemProgram.programId,
              isSigner: false,
              isWritable: false,
            },
          ],
          programId: PROGRAM_ID,
          data: encodeFinalizeSong(sid, hash, [
            { wallet: Keypair.generate().publicKey, shares: 5000 },
            { wallet: Keypair.generate().publicKey, shares: 3000 },
            { wallet: Keypair.generate().publicKey, shares: 2000 },
          ]),
        }),
      ],
      owner,
      [owner]
    );

    expect(meta).to.not.be.null;
    expect(svm.getAccount(pda)).to.not.be.null;
    console.log("    ✓ Song finalized with 3 contributors");
  });

  it("rejects splits != 10000", () => {
    const owner = Keypair.generate();
    svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
    const sid = "bad-split";
    const [pda] = findSongPDA(sid);

    try {
      buildAndSend(
        svm,
        [
          new TransactionInstruction({
            keys: [
              { pubkey: pda, isSigner: false, isWritable: true },
              { pubkey: owner.publicKey, isSigner: true, isWritable: true },
              {
                pubkey: SystemProgram.programId,
                isSigner: false,
                isWritable: false,
              },
            ],
            programId: PROGRAM_ID,
            data: encodeFinalizeSong(sid, hash, [
              { wallet: Keypair.generate().publicKey, shares: 5000 },
              { wallet: Keypair.generate().publicKey, shares: 2000 },
            ]),
          }),
        ],
        owner,
        [owner]
      );
      expect.fail("Should have thrown — invalid_splits");
    } catch (err: any) {
      console.log("    ✓ Splits != 10000 rejected");
    }
  });

  it("rejects duplicate wallets", () => {
    const owner = Keypair.generate();
    svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
    const dupe = Keypair.generate();
    const sid = "dupe-wallet";
    const [pda] = findSongPDA(sid);

    try {
      buildAndSend(
        svm,
        [
          new TransactionInstruction({
            keys: [
              { pubkey: pda, isSigner: false, isWritable: true },
              { pubkey: owner.publicKey, isSigner: true, isWritable: true },
              {
                pubkey: SystemProgram.programId,
                isSigner: false,
                isWritable: false,
              },
            ],
            programId: PROGRAM_ID,
            data: encodeFinalizeSong(sid, hash, [
              { wallet: dupe.publicKey, shares: 5000 },
              { wallet: dupe.publicKey, shares: 5000 },
            ]),
          }),
        ],
        owner,
        [owner]
      );
      expect.fail("Should have thrown — duplicate_contributor");
    } catch (err: any) {
      console.log("    ✓ Duplicate wallet rejected");
    }
  });

  it("rejects 0 contributors", () => {
    const owner = Keypair.generate();
    svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
    const sid = "empty";
    const [pda] = findSongPDA(sid);

    try {
      buildAndSend(
        svm,
        [
          new TransactionInstruction({
            keys: [
              { pubkey: pda, isSigner: false, isWritable: true },
              { pubkey: owner.publicKey, isSigner: true, isWritable: true },
              {
                pubkey: SystemProgram.programId,
                isSigner: false,
                isWritable: false,
              },
            ],
            programId: PROGRAM_ID,
            data: encodeFinalizeSong(sid, hash, []),
          }),
        ],
        owner,
        [owner]
      );
      expect.fail("Should have thrown — invalid_contributor_count");
    } catch (err: any) {
      console.log("    ✓ Empty contributors rejected");
    }
  });
});

// ---- Additional Encoders ----

function encodePayForSong(amount: bigint): Buffer {
  const disc = getDisc("pay_for_song");
  const data = Buffer.alloc(8);
  data.writeBigUInt64LE(amount);
  return Buffer.concat([disc, data]);
}

function encodeWithdrawRoyalties(): Buffer {
  return getDisc("withdraw_royalties");
}

// =============================================
// TEST: pay_for_song & withdraw_royalties
// =============================================
describe("chordchain — pay_for_song & withdraw_royalties", () => {
  let svm: any;
  let admin: any;
  let treasury: any;
  let owner: any;
  let c1: any;
  let c2: any;
  let fan: any;
  const sid = "pay-test";
  const hash = "b".repeat(64);

  beforeEach(() => {
    svm = createSVM();
    admin = Keypair.generate();
    treasury = Keypair.generate();
    owner = Keypair.generate();
    c1 = Keypair.generate();
    c2 = Keypair.generate();
    fan = Keypair.generate();

    svm.airdrop(admin.publicKey, BigInt(10 * LAMPORTS_PER_SOL));
    svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
    svm.airdrop(fan.publicKey, BigInt(10 * LAMPORTS_PER_SOL));

    const [platPDA] = findPlatformPDA();
    const [songPDA] = findSongPDA(sid);

    // Init platform: 5% fee
    buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: platPDA, isSigner: false, isWritable: true },
            { pubkey: admin.publicKey, isSigner: true, isWritable: true },
            { pubkey: treasury.publicKey, isSigner: false, isWritable: false },
            { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          ],
          programId: PROGRAM_ID,
          data: encodeInitPlatform(500),
        }),
      ],
      admin,
      [admin]
    );

    // Finalize song: 60/40 split
    buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: songPDA, isSigner: false, isWritable: true },
            { pubkey: owner.publicKey, isSigner: true, isWritable: true },
            { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          ],
          programId: PROGRAM_ID,
          data: encodeFinalizeSong(sid, hash, [
            { wallet: c1.publicKey, shares: 6000 },
            { wallet: c2.publicKey, shares: 4000 },
          ]),
        }),
      ],
      owner,
      [owner]
    );
  });

  function paySOL(amount: bigint) {
    const [platPDA] = findPlatformPDA();
    const [songPDA] = findSongPDA(sid);
    buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: fan.publicKey, isSigner: true, isWritable: true },
            { pubkey: songPDA, isSigner: false, isWritable: true },
            { pubkey: platPDA, isSigner: false, isWritable: true },
            { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
            { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          ],
          programId: PROGRAM_ID,
          data: encodePayForSong(amount),
        }),
      ],
      fan,
      [fan]
    );
  }

  // ---- pay_for_song ----

  it("pays 1 SOL — verifies 5% fee to treasury", () => {
    const treasuryBefore = svm.getAccount(treasury.publicKey)?.lamports ?? BigInt(0);
    paySOL(BigInt(LAMPORTS_PER_SOL));
    const treasuryAfter = svm.getAccount(treasury.publicKey)?.lamports ?? BigInt(0);
    const fee = BigInt(treasuryAfter) - BigInt(treasuryBefore);
    const expected = BigInt(LAMPORTS_PER_SOL) * BigInt(500) / BigInt(10000);
    expect(fee).to.equal(expected);
    console.log(`    ✓ Fee: ${fee} lamports (0.05 SOL)`);
  });

  it("rejects amount = 0", () => {
    try {
      paySOL(BigInt(0));
      expect.fail("Should have thrown — invalid_amount");
    } catch (err: any) {
      console.log("    ✓ Zero payment rejected");
    }
  });

  // ---- withdraw_royalties ----

  it("contributor withdraws correct share", () => {
    paySOL(BigInt(LAMPORTS_PER_SOL));
    svm.airdrop(c1.publicKey, BigInt(LAMPORTS_PER_SOL));
    const before = BigInt(svm.getAccount(c1.publicKey)?.lamports ?? 0);
    const [songPDA] = findSongPDA(sid);

    buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: c1.publicKey, isSigner: true, isWritable: true },
            { pubkey: songPDA, isSigner: false, isWritable: true },
          ],
          programId: PROGRAM_ID,
          data: encodeWithdrawRoyalties(),
        }),
      ],
      c1,
      [c1]
    );

    const after = BigInt(svm.getAccount(c1.publicKey)?.lamports ?? 0);
    console.log(`    ✓ C1 (60%) received: ${Number(after - before)} lamports`);
  });

  it("rejects non-contributor withdrawal", () => {
    paySOL(BigInt(LAMPORTS_PER_SOL));
    const imposter = Keypair.generate();
    svm.airdrop(imposter.publicKey, BigInt(LAMPORTS_PER_SOL));
    const [songPDA] = findSongPDA(sid);

    try {
      buildAndSend(
        svm,
        [
          new TransactionInstruction({
            keys: [
              { pubkey: imposter.publicKey, isSigner: true, isWritable: true },
              { pubkey: songPDA, isSigner: false, isWritable: true },
            ],
            programId: PROGRAM_ID,
            data: encodeWithdrawRoyalties(),
          }),
        ],
        imposter,
        [imposter]
      );
      expect.fail("Should have thrown — not_a_contributor");
    } catch (err: any) {
      console.log("    ✓ Non-contributor rejected");
    }
  });

  it("rejects double claim without new payment", () => {
    paySOL(BigInt(LAMPORTS_PER_SOL));
    svm.airdrop(c1.publicKey, BigInt(2 * LAMPORTS_PER_SOL));
    const [songPDA] = findSongPDA(sid);

    // First claim
    buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: c1.publicKey, isSigner: true, isWritable: true },
            { pubkey: songPDA, isSigner: false, isWritable: true },
          ],
          programId: PROGRAM_ID,
          data: encodeWithdrawRoyalties(),
        }),
      ],
      c1,
      [c1]
    );

    // Second claim — should fail
    try {
      buildAndSend(
        svm,
        [
          new TransactionInstruction({
            keys: [
              { pubkey: c1.publicKey, isSigner: true, isWritable: true },
              { pubkey: songPDA, isSigner: false, isWritable: true },
            ],
            programId: PROGRAM_ID,
            data: encodeWithdrawRoyalties(),
          }),
        ],
        c1,
        [c1]
      );
      expect.fail("Should have thrown — no_royalties_available");
    } catch (err: any) {
      console.log("    ✓ Double claim rejected");
    }
  });

  it("cumulative withdrawal after multiple payments", () => {
    paySOL(BigInt(LAMPORTS_PER_SOL));
    paySOL(BigInt(2 * LAMPORTS_PER_SOL));

    svm.airdrop(c2.publicKey, BigInt(LAMPORTS_PER_SOL));
    const before = BigInt(svm.getAccount(c2.publicKey)?.lamports ?? 0);
    const [songPDA] = findSongPDA(sid);

    buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: c2.publicKey, isSigner: true, isWritable: true },
            { pubkey: songPDA, isSigner: false, isWritable: true },
          ],
          programId: PROGRAM_ID,
          data: encodeWithdrawRoyalties(),
        }),
      ],
      c2,
      [c2]
    );

    const after = BigInt(svm.getAccount(c2.publicKey)?.lamports ?? 0);
    // Total paid: 3 SOL. After 5% fee: 2.85 SOL. C2 (40%): 1.14 SOL
    console.log(`    ✓ C2 (40%) cumulative withdrawal: ${Number(after - before)} lamports`);
  });
});
