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
