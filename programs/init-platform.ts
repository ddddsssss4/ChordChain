import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import * as fs from "fs";
import * as path from "path";

const idlPath = path.resolve(__dirname, "target/idl/chordchain.json");
const idl = JSON.parse(fs.readFileSync(idlPath, "utf8"));
export const PROGRAM_ID = new PublicKey(idl.address);

const connection = new Connection("http://127.0.0.1:8899", "confirmed");

const secret = JSON.parse(fs.readFileSync("/Users/opscode/.config/solana/id.json", "utf-8"));
const payer = Keypair.fromSecretKey(Uint8Array.from(secret));
const wallet = new anchor.Wallet(payer);

const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
// @ts-ignore
const program = new Program(idl, provider);

async function init() {
    const [platformPDA] = PublicKey.findProgramAddressSync([Buffer.from("platform")], PROGRAM_ID);
    console.log("Initializing PlatformPDA:", platformPDA.toBase58());

    try {
        // @ts-ignore
        const tx = await program.methods.initializePlatform(500).accounts({
            admin: payer.publicKey,
            treasury: payer.publicKey,
            platformState: platformPDA,
            systemProgram: anchor.web3.SystemProgram.programId,
        }).rpc();
        console.log("Tx Signature:", tx);
    } catch (e) {
        console.error("Failed:", e);
    }
}

init();
