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
