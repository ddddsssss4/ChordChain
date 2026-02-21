use anchor_lang::prelude::*;

use crate::constants::{PLATFORM_SEED, TOTAL_BASIS_POINTS};
use crate::errors::ChordChainError;
use crate::state::PlatformState;

#[derive(Accounts)]
pub struct InitializePlatform<'info> {
    #[account(
        init,
        payer = admin,
        space = PlatformState::SPACE,
        seeds = [PLATFORM_SEED],
        bump
    )]
    pub platform_state: Account<'info, PlatformState>,

    #[account(mut)]
    pub admin: Signer<'info>,

    /// CHECK: Treasury wallet that will receive platform fees.
    /// Validated by the admin at setup time — intentionally unchecked
    /// because it's just a SOL destination, not a program-owned account.
    pub treasury: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

/// Initializes the singleton platform configuration PDA.
///
/// This can only be called ONCE — the PDA `init` constraint guarantees
/// that re-calling with the same seed will fail.
///
/// # Arguments
/// * `fee_basis_points` - Platform fee percentage in basis points (e.g. 500 = 5%)
pub fn handle_initialize_platform(ctx: Context<InitializePlatform>, fee_basis_points: u16) -> Result<()> {
    require!(
        fee_basis_points <= TOTAL_BASIS_POINTS,
        ChordChainError::FeeTooHigh
    );

    let platform = &mut ctx.accounts.platform_state;
    platform.admin = ctx.accounts.admin.key();
    platform.treasury = ctx.accounts.treasury.key();
    platform.fee_basis_points = fee_basis_points;
    platform.total_revenue_collected = 0;
    platform.bump = ctx.bumps.platform_state;

    msg!(
        "Platform initialized. Admin: {}, Treasury: {}, Fee: {} bps",
        platform.admin,
        platform.treasury,
        platform.fee_basis_points
    );

    Ok(())
}
