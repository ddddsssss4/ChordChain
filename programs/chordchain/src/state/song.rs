use anchor_lang::prelude::*;

use crate::constants::{MAX_CONTRIBUTORS, MAX_SONG_ID_LEN, MAX_METADATA_HASH_LEN};

/// Represents a single contributor's on-chain fixed cut.
/// Once written during finalize_song, cuts are IMMUTABLE.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Default)]
pub struct ContributorState {
    /// The Solana wallet that receives the cut
    pub wallet: Pubkey,
    /// Exact SOL amount (in lamports) this contributor wants per sale
    pub fixed_cut: u64,
}

impl ContributorState {
    /// 32 (wallet) + 8 (fixed_cut)
    pub const SPACE: usize = 32 + 8;
}

/// Input struct for the finalize_song instruction.
#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct SplitInput {
    pub wallet: Pubkey,
    pub fixed_cut: u64,
}

#[account]
pub struct SongState {
    /// The wallet that created this song
    pub owner: Pubkey,
    /// The wallet of the original creator for royalties
    pub original_owner: Pubkey,
    /// Matches the off-chain database cuid (max 36 chars)
    pub song_id: String,
    /// IPFS CID or SHA-256 hash of the off-chain metadata snapshot (max 64 chars)
    pub metadata_hash: String,
    /// Total price of the song in lamports
    pub price: u64,
    /// Owner secondary royalty in basis points (0-10000)
    pub owner_royalty: u16,
    /// Lifetime total sales count
    pub total_sales: u64,
    /// PDA bump for signer seeds
    pub bump: u8,
    /// Immutable array of contributors and their fixed cuts, set during finalization
    pub contributors: Vec<ContributorState>,
}

impl SongState {
    /// Space calculation:
    /// 8 (discriminator)
    /// + 32 (owner pubkey)
    /// + 32 (original_owner pubkey)
    /// + 4 + MAX_SONG_ID_LEN 
    /// + 4 + MAX_METADATA_HASH_LEN 
    /// + 8 (price)
    /// + 2 (owner_royalty)
    /// + 8 (total_sales)
    /// + 1 (bump)
    /// + 4 (vec length)
    /// + MAX_CONTRIBUTORS * ContributorState::SPACE
    pub const SPACE: usize = 8
        + 32
        + 32
        + (4 + MAX_SONG_ID_LEN)
        + (4 + MAX_METADATA_HASH_LEN)
        + 8
        + 2
        + 8
        + 1
        + 4
        + (MAX_CONTRIBUTORS * ContributorState::SPACE);
}
