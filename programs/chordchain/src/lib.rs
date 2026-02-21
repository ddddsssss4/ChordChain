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

    /// Locks a song's contributor splits immutably on-chain.
    pub fn finalize_song(
        ctx: Context<FinalizeSong>,
        song_id: String,
        metadata_hash: String,
        splits: Vec<SplitInput>,
    ) -> Result<()> {
        handle_finalize_song(ctx, song_id, metadata_hash, splits)
    }

    /// Accepts SOL payment for a song, splitting between platform fee and song escrow.
    pub fn pay_for_song(ctx: Context<PayForSong>, amount: u64) -> Result<()> {
        handle_pay_for_song(ctx, amount)
    }

    /// Allows a contributor to withdraw their accrued royalty share.
    pub fn withdraw_royalties(ctx: Context<WithdrawRoyalties>) -> Result<()> {
        handle_withdraw_royalties(ctx)
    }
}
