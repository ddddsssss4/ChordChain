use anchor_lang::prelude::*;

use crate::constants::{MAX_CONTRIBUTORS, MAX_SONG_ID_LEN, MAX_METADATA_HASH_LEN};

/// Represents a single contributor's on-chain share and claim state.
/// Once written during finalize_song, shares are IMMUTABLE.
/// Only claimed_amount mutates (via withdraw_royalties).
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Default)]
pub struct ContributorState {
    /// The Solana wallet that receives royalties
    pub wallet: Pubkey,
    /// Revenue share in basis points (10000 = 100%)
    pub shares: u16,
    /// Running total of lamports already withdrawn (prevents double-claiming)
    pub claimed_amount: u64,
}

impl ContributorState {
    /// 32 (wallet) + 2 (shares) + 8 (claimed_amount)
    pub const SPACE: usize = 32 + 2 + 8;
}

/// Input struct for the finalize_song instruction.
/// Separate from ContributorState because it doesn't carry claimed_amount.
#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct SplitInput {
    pub wallet: Pubkey,
    pub shares: u16,
}

#[account]
pub struct SongState {
    /// The wallet that finalized this song (song owner)
    pub owner: Pubkey,
    /// Matches the off-chain database cuid (max 36 chars)
    pub song_id: String,
    /// IPFS CID or SHA-256 hash of the off-chain metadata snapshot (max 64 chars)
    pub metadata_hash: String,
    /// Lifetime total lamports received as payment for this song
    pub total_revenue: u64,
    /// PDA bump for signer seeds
    pub bump: u8,
    /// Immutable array of contributors and their shares, set during finalization
    pub contributors: Vec<ContributorState>,
}

impl SongState {
    /// Space calculation:
    /// 8 (discriminator)
    /// + 32 (owner pubkey)
    /// + 4 + MAX_SONG_ID_LEN (string: length prefix + max chars)
    /// + 4 + MAX_METADATA_HASH_LEN (string: length prefix + max chars)
    /// + 8 (total_revenue)
    /// + 1 (bump)
    /// + 4 (vec length prefix)
    /// + MAX_CONTRIBUTORS * ContributorState::SPACE
    pub const SPACE: usize = 8
        + 32
        + (4 + MAX_SONG_ID_LEN)
        + (4 + MAX_METADATA_HASH_LEN)
        + 8
        + 1
        + 4
        + (MAX_CONTRIBUTORS * ContributorState::SPACE);
}
