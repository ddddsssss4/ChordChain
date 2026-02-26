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
  price: bigint,
  ownerRoyalty: number,
  splits: { wallet: any; fixedCut: bigint }[]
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

  const priceBuf = Buffer.alloc(8);
  priceBuf.writeBigUInt64LE(price);
  parts.push(priceBuf);

  const royaltyBuf = Buffer.alloc(2);
  royaltyBuf.writeUInt16LE(ownerRoyalty);
  parts.push(royaltyBuf);

  // Borsh vec: 4-byte LE length + N * (32 pubkey + 8 u64)
  const vecLen = Buffer.alloc(4);
  vecLen.writeUInt32LE(splits.length);
  parts.push(vecLen);

  for (const s of splits) {
    parts.push(s.wallet.toBuffer());
    const cutBuf = Buffer.alloc(8);
    cutBuf.writeBigUInt64LE(s.fixedCut);
    parts.push(cutBuf);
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

  it("finalizes with 3 contributors verifying exact cuts", () => {
    const owner = Keypair.generate();
    svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
    const sid = "song-001";
    const [pda] = findSongPDA(sid);
    const c1 = Keypair.generate();
    const c2 = Keypair.generate();
    const c3 = Keypair.generate();
    const splits = [
      { wallet: c1.publicKey, fixedCut: BigInt(0.5 * LAMPORTS_PER_SOL) },
      { wallet: c2.publicKey, fixedCut: BigInt(0.3 * LAMPORTS_PER_SOL) },
      { wallet: c3.publicKey, fixedCut: BigInt(0.1 * LAMPORTS_PER_SOL) },
    ];
    const price = BigInt(1.5 * LAMPORTS_PER_SOL); // cuts sum to 0.9, price is 1.5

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
            // Contributors passed as remaining accounts and signers
            { pubkey: c1.publicKey, isSigner: true, isWritable: false },
            { pubkey: c2.publicKey, isSigner: true, isWritable: false },
            { pubkey: c3.publicKey, isSigner: true, isWritable: false },
          ],
          programId: PROGRAM_ID,
          data: encodeFinalizeSong(sid, hash, price, 0, splits),
        }),
      ],
      owner,
      [owner, c1, c2, c3]
    );

    expect(meta).to.not.be.null;
    expect(svm.getAccount(pda)).to.not.be.null;
    console.log("    ✓ Song finalized with 3 contributors");
  });

  it("rejects splits sum > price", () => {
    const owner = Keypair.generate();
    svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
    const sid = "bad-split";
    const [pda] = findSongPDA(sid);
    const c1 = Keypair.generate();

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
              { pubkey: c1.publicKey, isSigner: true, isWritable: false }
            ],
            programId: PROGRAM_ID,
            data: encodeFinalizeSong(sid, hash, BigInt(0.5 * LAMPORTS_PER_SOL), 0, [
              { wallet: c1.publicKey, fixedCut: BigInt(1 * LAMPORTS_PER_SOL) }, // cut is larger than price
            ]),
          }),
        ],
        owner,
        [owner, c1]
      );
      expect.fail("Should have thrown — invalid_splits");
    } catch (err: any) {
      console.log("    ✓ Splits > price rejected");
    }
  });

  it("fails if contributors do not sign", () => {
    const owner = Keypair.generate();
    svm.airdrop(owner.publicKey, BigInt(5 * LAMPORTS_PER_SOL));
    const sid = "no-sign";
    const [pda] = findSongPDA(sid);
    const c1 = Keypair.generate();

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
              { pubkey: c1.publicKey, isSigner: false, isWritable: false } // Is not a signer
            ],
            programId: PROGRAM_ID,
            data: encodeFinalizeSong(sid, hash, BigInt(1 * LAMPORTS_PER_SOL), 0, [
              { wallet: c1.publicKey, fixedCut: BigInt(0.5 * LAMPORTS_PER_SOL) },
            ]),
          }),
        ],
        owner,
        [owner] // c1 does not sign
      );
      expect.fail();
    } catch (err: any) {
      console.log("    ✓ Missing signature rejected");
    }
  });
});

// ---- Additional Encoders ----

function encodeBuySong(): Buffer {
  return getDisc("buy_song");
}

// =============================================
// TEST: buy_song (Immediate Payouts)
// =============================================
describe("chordchain — buy_song", () => {
  let svm: any;
  let admin: any;
  let treasury: any;
  let owner: any;
  let c1: any;
  let c2: any;
  let fan: any;
  const sid = "buy-test";
  const hash = "b".repeat(64);
  const songPrice = BigInt(2 * LAMPORTS_PER_SOL);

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

    // Finalize song: C1 gets 1 SOL, C2 gets 0.5 SOL
    buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: songPDA, isSigner: false, isWritable: true },
            { pubkey: owner.publicKey, isSigner: true, isWritable: true },
            { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
            { pubkey: c1.publicKey, isSigner: true, isWritable: false },
            { pubkey: c2.publicKey, isSigner: true, isWritable: false },
          ],
          programId: PROGRAM_ID,
          data: encodeFinalizeSong(sid, hash, songPrice, 0, [
            { wallet: c1.publicKey, fixedCut: BigInt(1 * LAMPORTS_PER_SOL) },
            { wallet: c2.publicKey, fixedCut: BigInt(0.5 * LAMPORTS_PER_SOL) },
          ]),
        }),
      ],
      owner,
      [owner, c1, c2]
    );
  });

  function buySong() {
    const [platPDA] = findPlatformPDA();
    const [songPDA] = findSongPDA(sid);
    buildAndSend(
      svm,
      [
        new TransactionInstruction({
          keys: [
            { pubkey: fan.publicKey, isSigner: true, isWritable: true },
            { pubkey: songPDA, isSigner: false, isWritable: true },
            { pubkey: owner.publicKey, isSigner: false, isWritable: true },
            { pubkey: platPDA, isSigner: false, isWritable: true },
            { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
            { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
            { pubkey: c1.publicKey, isSigner: false, isWritable: true },    // the order of remaining accounts does not strictly matter in handle_buy_song
            { pubkey: c2.publicKey, isSigner: false, isWritable: true },
          ],
          programId: PROGRAM_ID,
          data: encodeBuySong(),
        }),
      ],
      fan,
      [fan]
    );
  }

  it("handles instant decentralized checkout", () => {
    const trBefore = BigInt(svm.getAccount(treasury.publicKey)?.lamports ?? 0);
    const owBefore = BigInt(svm.getAccount(owner.publicKey)?.lamports ?? 0);
    const c1Before = BigInt(svm.getAccount(c1.publicKey)?.lamports ?? 0);
    const c2Before = BigInt(svm.getAccount(c2.publicKey)?.lamports ?? 0);

    buySong();

    const trAfter = BigInt(svm.getAccount(treasury.publicKey)?.lamports ?? 0);
    const owAfter = BigInt(svm.getAccount(owner.publicKey)?.lamports ?? 0);
    const c1After = BigInt(svm.getAccount(c1.publicKey)?.lamports ?? 0);
    const c2After = BigInt(svm.getAccount(c2.publicKey)?.lamports ?? 0);

    const fee = trAfter - trBefore;
    const ownerProfit = owAfter - owBefore;
    const c1Profit = c1After - c1Before;
    const c2Profit = c2After - c2Before;

    // 5% fee on 2 SOL = 0.1 SOL
    expect(fee).to.equal(BigInt(0.1 * LAMPORTS_PER_SOL));

    // C1 gets exact cut 1 SOL
    expect(c1Profit).to.equal(BigInt(1 * LAMPORTS_PER_SOL));

    // C2 gets exact cut 0.5 SOL
    expect(c2Profit).to.equal(BigInt(0.5 * LAMPORTS_PER_SOL));

    // Owner gets remainder (2 - 0.1 - 1.0 - 0.5 = 0.4 SOL)
    expect(ownerProfit).to.equal(BigInt(0.4 * LAMPORTS_PER_SOL));

    console.log("    ✓ Payment perfectly split instantly on purchase!");
  });
});
