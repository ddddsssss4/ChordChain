use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

use instructions::*;
use state::SplitInput;

declare_id!("C8iD9mBjRwBEcVuWstfgEShGpt5hVeVWK3yuwNRfzvDV");

#[program]
pub mod chordchain {
    use super::*;

    /// One-time platform initialization. Sets admin, treasury, and fee config.
    pub fn initialize_platform(
        ctx: Context<InitializePlatform>,
        fee_basis_points: u16,
    ) -> Result<()> {
        handle_initialize_platform(ctx, fee_basis_points)
    }

    /// Locks a song's contributor cuts immutably on-chain.
    pub fn finalize_song(
        ctx: Context<FinalizeSong>,
        song_id: String,
        metadata_hash: String,
        price: u64,
        owner_royalty: u16,
        splits: Vec<SplitInput>,
    ) -> Result<()> {
        handle_finalize_song(ctx, song_id, metadata_hash, price, owner_royalty, splits)
    }

    /// Accepts SOL payment for a song, splitting between owner, platform, and contributors.
    pub fn buy_song<'info>(ctx: Context<'_, '_, '_, 'info, BuySong<'info>>) -> Result<()> {
        handle_buy_song(ctx)
    }

    /// Updates the price, royalties, metadata, and contributors of a finalized song.
    pub fn update_song(
        ctx: Context<UpdateSong>,
        new_metadata_hash: String,
        new_price: u64,
        new_contributors: Vec<SplitInput>,
    ) -> Result<()> {
        handle_update_song(ctx, new_metadata_hash, new_price, new_contributors)
    }

    /// Deletes a song from the blockchain.
    pub fn delete_song(ctx: Context<DeleteSong>) -> Result<()> {
        handle_delete_song(ctx)
    }
}
