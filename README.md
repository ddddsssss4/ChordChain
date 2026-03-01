# ChordChain ⛓️🎵

> **On-chain music collaboration. Immutable by design.**

ChordChain is a decentralized platform where musicians collaborate, version their work, and lock contributor agreements permanently on the Solana blockchain — so the record is always trustless and tamper-proof.

---

## The Problem

Music collaboration is fundamentally a coordination problem.

When two artists co-write a track, co-produce a beat, or feature on each other's records — the agreement lives in a DM, a WhatsApp thread, or nowhere at all. When the song does well, who gets credit? Who gets paid? Who owns it?

**ChordChain answers that question on-chain, before it becomes a fight.**

---

## How It Works

```mermaid
flowchart TD
    A([🎤 Artist creates a Song]) --> B[Adds description & lyrics as revisions]
    B --> C[Invites collaborators to contribute]
    C --> D{Owner reviews contributions}
    D -->|Accepts| E[Contributor added to song record]
    D -->|Rejects| C
    E --> F[All parties agree on terms]
    F --> G[🔒 Finalize On-Chain via Anchor]
    G --> H[(Immutable PDA on Solana)]
    H --> I{Song is FINALIZED}
    I -->|Anyone can buy| J[💸 Purchase Transaction]
    J --> K[SOL split atomically to contributors]
    K --> L[Ownership transferred to buyer on-chain]
    I -->|Explore| M[🌐 Social layer via Tapestry]
    M --> N[Follow artists · Like songs · Comment]
```

---

## Architecture

```mermaid
graph TB
    subgraph Frontend["Frontend — Next.js"]
        UI[Song Detail Page]
        Dashboard[Dashboard]
        Profile[Artist Profile]
    end

    subgraph Auth["Auth — Privy"]
        EmailLogin[Email Sign-in]
        EmbeddedWallet[Embedded Solana Wallet]
    end

    subgraph Backend["Backend — Express API"]
        Songs[Songs API]
        Finalization[Finalization API]
        Users[Users API]
    end

    subgraph Blockchain["Blockchain — Solana Devnet"]
        AnchorProgram["Anchor Program\n(chordchain)"]
        PDA["PDAs\n(Song State, Contributors)"]
    end

    subgraph Social["Social Layer — Tapestry"]
        Profiles[Verified Profiles]
        Likes[Likes]
        Comments[Comments]
        Follows[Follows / Graph]
    end

    subgraph DB["Database — PostgreSQL"]
        SongRecords[Song Records + Revisions]
        ContribRecords[Contributions]
        PurchaseRecords[Purchase History]
    end

    Frontend --> Auth
    Frontend --> Backend
    Frontend --> Social
    Backend --> DB
    Backend --> Blockchain
    AnchorProgram --> PDA
```

---

## Smart Contract — Key Instructions

| Instruction | What it does |
|---|---|
| `initialize_platform` | Bootstraps the platform state account |
| `finalize_song` | Locks the song's contributor record permanently on-chain. Unseeable, unseatable. |
| `buy_song` | Atomically splits SOL to all contributors and transfers song ownership to buyer |
| `update_song` | Updates mutable metadata (price) while on-chain record stays immutable |
| `delete_song` | Closes the on-chain PDA and reclaims rent lamports |

> Every finalized song gets a **Program Derived Address (PDA)** seeded by `song_id` — guaranteed unique, non-duplicatable, forever readable by anyone on Solana.

---

## Song Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Artist creates song
    DRAFT --> DRAFT : Add revisions / contributions
    DRAFT --> FINALIZATION_PENDING : Submit finalize tx
    FINALIZATION_PENDING --> FINALIZED : Anchor confirms on-chain
    FINALIZED --> FINALIZED : Buy · Like · Comment
    DRAFT --> [*] : Delete (off-chain)
    FINALIZED --> [*] : Delete (on-chain tx required)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Blockchain** | Solana (Devnet) |
| **Smart Contracts** | Anchor Framework (Rust) |
| **Frontend** | Next.js 14, TypeScript |
| **Backend API** | Express.js, TypeScript |
| **Database** | PostgreSQL + Prisma |
| **Auth** | Privy (email + embedded wallets) |
| **Social Graph** | Tapestry Protocol |
| **Monorepo** | Turborepo + Bun |

---

## Project Structure

```
chordchain/
├── app/
│   ├── apps/
│   │   ├── web/          # Next.js frontend
│   │   └── server/       # Express API
│   └── packages/
│       └── ...           # Shared types & configs
├── programs/
│   └── chordchain/       # Anchor smart contract (Rust)
├── tests/                # Anchor integration tests
└── scripts/              # Deployment & init scripts
```

---

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) — package manager & runtime
- [Solana CLI](https://docs.solana.com/cli/install-solana-cli-tools)
- [Anchor CLI](https://www.anchor-lang.com/docs/installation)
- PostgreSQL

### 1. Install dependencies

```bash
bun install
```

### 2. Start local validator

```bash
solana-test-validator --reset
```

### 3. Build & deploy the program

```bash
anchor build
anchor deploy
```

### 4. Start the backend

```bash
cd app/apps/server
bun run dev
```

### 5. Start the frontend

```bash
cd app/apps/web
bun run dev
```

---

## What Makes It Different

**Most music platforms centralize trust.** A streaming service, a label, or a distributor decides who gets paid, when, and how much.

ChordChain removes that intermediary:

- Contributor agreements are **written to Solana**, not a Terms of Service
- Payments are **atomic** — every contributor receives their share in the same transaction, or no one does
- Artist identities are **portable** via Tapestry — your reputation travels with your wallet
- The song's entire history (revisions, contributions, purchases) is **auditable on-chain**

---

## Roadmap

- [ ] Multi-sig finalization (require co-signs from all contributors)
- [ ] NFT minting for finalized songs (Metaplex)
- [ ] IPFS integration for audio/stem storage
- [ ] Streaming royalty distribution (per-listen micropayments)
- [ ] Mobile wallet support

---

## Built with ❤️ on Solana

> *"The code doesn't lie. The chain doesn't forget."*

[![Solana](https://img.shields.io/badge/Solana-9945FF?style=for-the-badge&logo=solana&logoColor=white)](https://solana.com)
[![Anchor](https://img.shields.io/badge/Anchor-000000?style=for-the-badge)](https://www.anchor-lang.com)
[![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
