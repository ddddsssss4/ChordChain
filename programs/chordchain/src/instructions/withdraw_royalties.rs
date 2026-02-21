use anchor_lang::prelude::*;

use crate::constants::{SONG_SEED, TOTAL_BASIS_POINTS};
use crate::errors::ChordChainError;
use crate::events::RoyaltyWithdrawn;
use crate::state::SongState;

#[derive(Accounts)]
pub struct WithdrawRoyalties<'info> {
    #[account(mut)]
    pub contributor: Signer<'info>,

    #[account(
        mut,
        seeds = [SONG_SEED, song_state.song_id.as_bytes()],
        bump = song_state.bump
    )]
    pub song_state: Account<'info, SongState>,
}

/// Allows a registered contributor to withdraw their accrued royalty share.
///
/// # Algorithm:
/// 1. Find the caller in song.contributors[] by Pubkey match
/// 2. total_entitled = song.total_revenue * shares / 10000
/// 3. claimable = total_entitled - claimed_amount
/// 4. Guard: ensure song PDA retains rent-exempt balance after withdrawal
/// 5. Update claimed_amount BEFORE transfer (defense-in-depth)
/// 6. Transfer lamports from PDA → contributor
///
/// # Edge cases handled:
/// - Caller not in contributors → NotAContributor
/// - claimable = 0 → NoRoyaltiesAvailable
/// - Withdrawal would kill PDA rent exemption → InsufficientRentExemptBalance
/// - Integer division rounding: up to 9 lamports dust over lifetime (< $0.000001)
pub fn handle_withdraw_royalties(ctx: Context<WithdrawRoyalties>) -> Result<()> {
    let song = &mut ctx.accounts.song_state;
    let caller = ctx.accounts.contributor.key();

    // --- Find contributor in array ---
    let contributor_index = song
        .contributors
        .iter()
        .position(|c| c.wallet == caller)
        .ok_or(ChordChainError::NotAContributor)?;

    // --- Calculate entitlement ---
    let shares = song.contributors[contributor_index].shares;
    let claimed = song.contributors[contributor_index].claimed_amount;

    let total_entitled = (song.total_revenue as u128)
        .checked_mul(shares as u128)
        .ok_or(ChordChainError::ArithmeticOverflow)?
        .checked_div(TOTAL_BASIS_POINTS as u128)
        .ok_or(ChordChainError::ArithmeticOverflow)? as u64;

    let claimable = total_entitled
        .checked_sub(claimed)
        .ok_or(ChordChainError::ArithmeticOverflow)?;

    require!(claimable > 0, ChordChainError::NoRoyaltiesAvailable);

    // --- Rent-exemption guard ---
    // The song PDA must retain enough lamports to stay rent-exempt,
    // otherwise the runtime would garbage-collect it, destroying all state.
    let rent = Rent::get()?;
    let song_account_info = song.to_account_info();
    let min_balance = rent.minimum_balance(song_account_info.data_len());
    let current_lamports = song_account_info.lamports();

    let max_withdrawable = current_lamports
        .checked_sub(min_balance)
        .unwrap_or(0);

    require!(
        max_withdrawable > 0,
        ChordChainError::InsufficientRentExemptBalance
    );

    // Cap claimable to max_withdrawable to never violate rent exemption
    let actual_withdrawal = claimable.min(max_withdrawable);

    // --- Update state BEFORE transfer (defense-in-depth) ---
    song.contributors[contributor_index].claimed_amount = claimed
        .checked_add(actual_withdrawal)
        .ok_or(ChordChainError::ArithmeticOverflow)?;

    // --- Transfer lamports from PDA to contributor ---
    **song.to_account_info().try_borrow_mut_lamports()? -= actual_withdrawal;
    **ctx
        .accounts
        .contributor
        .to_account_info()
        .try_borrow_mut_lamports()? += actual_withdrawal;

    // --- Emit event ---
    emit!(RoyaltyWithdrawn {
        song_id: song.song_id.clone(),
        contributor: caller,
        amount: actual_withdrawal,
    });

    Ok(())
}
