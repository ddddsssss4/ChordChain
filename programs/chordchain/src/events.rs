use anchor_lang::prelude::*;

#[event]
pub struct SongFinalized {
    pub song_id: String,
    pub owner: Pubkey,
    pub contributor_count: u8,
    pub metadata_hash: String,
}

#[event]
pub struct SongPurchased {
    pub song_id: String,
    pub buyer: Pubkey,
    pub price: u64,
    pub fee_amount: u64,
    pub owner_amount: u64,
}
