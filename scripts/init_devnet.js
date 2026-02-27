const { Connection, Keypair, PublicKey, Transaction, TransactionInstruction, SystemProgram } = require("@solana/web3.js");
const fs = require("fs");
const path = require("path");

const PROGRAM_ID = new PublicKey("C8iD9mBjRwBEcVuWstfgEShGpt5hVeVWK3yuwNRfzvDV");

function loadIDL() {
    return JSON.parse(
        fs.readFileSync(
            path.resolve(__dirname, "../target/idl/chordchain.json"),
            "utf-8"
        )
    );
}

function getDisc(name) {
    const idl = loadIDL();
    const ix = idl.instructions.find((i) => i.name === name);
    return Buffer.from(ix.discriminator);
}

function encodeInitPlatform(feeBps) {
    const disc = getDisc("initialize_platform");
    const data = Buffer.alloc(2);
    data.writeUInt16LE(feeBps, 0);
    return Buffer.concat([disc, data]);
}

async function main() {
    console.log("Initializing ChordChain Platform on Devnet...");

    const connection = new Connection("https://api.devnet.solana.com", "confirmed");

    const keypairFile = "/Users/opscode/.config/solana/id.json";
    if (!fs.existsSync(keypairFile)) {
        console.error("No solana keypair found at", keypairFile);
        return;
    }
    const secretKey = Uint8Array.from(JSON.parse(fs.readFileSync(keypairFile, "utf-8")));
    const adminWallet = Keypair.fromSecretKey(secretKey);
    const treasuryWallet = adminWallet;

    console.log("Admin Wallet:", adminWallet.publicKey.toBase58());

    const [platformPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("platform")],
        PROGRAM_ID
    );
    console.log("Platform PDA:", platformPDA.toBase58());

    const accountInfo = await connection.getAccountInfo(platformPDA);
    if (accountInfo) {
        console.log("Platform is already initialized!");
        return;
    }

    const ix = new TransactionInstruction({
        keys: [
            { pubkey: platformPDA, isSigner: false, isWritable: true },
            { pubkey: adminWallet.publicKey, isSigner: true, isWritable: true },
            { pubkey: treasuryWallet.publicKey, isSigner: false, isWritable: false },
            { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: encodeInitPlatform(500), 
    });

    const tx = new Transaction().add(ix);
    const { blockhash } = await connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    tx.feePayer = adminWallet.publicKey;

    tx.sign(adminWallet);

    console.log("Sending transaction...");
    const sig = await connection.sendRawTransaction(tx.serialize());
    console.log("Transaction sent! Signature:", sig);

    await connection.confirmTransaction(sig, "confirmed");
    console.log("Platform initialized successfully on Devnet.");
}

main().catch(console.error);
