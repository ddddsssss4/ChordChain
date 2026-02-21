use anchor_lang::prelude::*;

#[event]
pub struct SongFinalized {
    pub song_id: String,
    pub owner: Pubkey,
    pub contributor_count: u8,
    pub metadata_hash: String,
}

#[event]
pub struct PaymentReceived {
    pub song_id: String,
    pub payer: Pubkey,
    pub total_amount: u64,
    pub fee_amount: u64,
    pub song_amount: u64,
}

#[event]
pub struct RoyaltyWithdrawn {
    pub song_id: String,
    pub contributor: Pubkey,
    pub amount: u64,
}
