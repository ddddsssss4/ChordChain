use anchor_lang::prelude::*;

use crate::constants::{PLATFORM_SEED, SONG_SEED, TOTAL_BASIS_POINTS};
use crate::errors::ChordChainError;
use crate::events::PaymentReceived;
use crate::state::{PlatformState, SongState};

#[derive(Accounts)]
pub struct PayForSong<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [SONG_SEED, song_state.song_id.as_bytes()],
        bump = song_state.bump
    )]
    pub song_state: Account<'info, SongState>,

    #[account(
        mut,
        seeds = [PLATFORM_SEED],
        bump = platform_state.bump
    )]
    pub platform_state: Account<'info, PlatformState>,

    /// CHECK: Must match the treasury stored in platform_state.
    /// The address constraint below enforces this — if someone passes
    /// a different treasury, the instruction fails.
    #[account(
        mut,
        address = platform_state.treasury
    )]
    pub treasury: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

/// Accepts a payment for a song, splitting between platform fee and song escrow.
///
/// # Flow:
/// 1. Compute fee = amount * platform.fee_basis_points / 10000
/// 2. Transfer fee to platform treasury via CPI
/// 3. Transfer remainder to Song PDA (acts as escrow vault)
/// 4. Update accounting on both PlatformState and SongState
///
/// # Edge cases handled:
/// - amount = 0 → InvalidAmount
/// - fee_basis_points = 0 → no fee transfer, full amount goes to song
/// - Arithmetic overflow → ArithmeticOverflow via checked math
/// - Insufficient SOL → System Program CPI fails natively
pub fn handle_pay_for_song(ctx: Context<PayForSong>, amount: u64) -> Result<()> {
    require!(amount > 0, ChordChainError::InvalidAmount);

    let platform = &mut ctx.accounts.platform_state;
    let song = &mut ctx.accounts.song_state;

    // --- Fee calculation with checked arithmetic ---
    let fee_amount = (amount as u128)
        .checked_mul(platform.fee_basis_points as u128)
        .ok_or(ChordChainError::ArithmeticOverflow)?
        .checked_div(TOTAL_BASIS_POINTS as u128)
        .ok_or(ChordChainError::ArithmeticOverflow)? as u64;

    let song_amount = amount
        .checked_sub(fee_amount)
        .ok_or(ChordChainError::ArithmeticOverflow)?;

    // --- Transfer fee to treasury ---
    if fee_amount > 0 {
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.payer.to_account_info(),
                    to: ctx.accounts.treasury.to_account_info(),
                },
            ),
            fee_amount,
        )?;

        platform.total_revenue_collected = platform
            .total_revenue_collected
            .checked_add(fee_amount)
            .ok_or(ChordChainError::ArithmeticOverflow)?;
    }

    // --- Transfer remainder to Song PDA (escrow) ---
    if song_amount > 0 {
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.payer.to_account_info(),
                    to: song.to_account_info(),
                },
            ),
            song_amount,
        )?;

        song.total_revenue = song
            .total_revenue
            .checked_add(song_amount)
            .ok_or(ChordChainError::ArithmeticOverflow)?;
    }

    // --- Emit event ---
    emit!(PaymentReceived {
        song_id: song.song_id.clone(),
        payer: ctx.accounts.payer.key(),
        total_amount: amount,
        fee_amount,
        song_amount,
    });

    Ok(())
}
