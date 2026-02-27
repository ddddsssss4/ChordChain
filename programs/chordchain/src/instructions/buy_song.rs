use anchor_lang::prelude::*;

use crate::constants::{PLATFORM_SEED, SONG_SEED, TOTAL_BASIS_POINTS};
use crate::errors::ChordChainError;
use crate::events::SongPurchased;
use crate::state::{PlatformState, SongState};

#[derive(Accounts)]
pub struct BuySong<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        mut,
        seeds = [SONG_SEED, song_state.song_id.as_bytes()],
        bump = song_state.bump
    )]
    pub song_state: Account<'info, SongState>,

    /// CHECK: Validated against song_state.owner
    #[account(
        mut,
        address = song_state.owner @ ChordChainError::InvalidOwnerAccount
    )]
    pub owner: UncheckedAccount<'info>,

    /// CHECK: Validated against song_state.original_owner
    #[account(
        mut,
        address = song_state.original_owner @ ChordChainError::InvalidOwnerAccount
    )]
    pub original_owner: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [PLATFORM_SEED],
        bump = platform_state.bump
    )]
    pub platform_state: Account<'info, PlatformState>,

    /// CHECK: Must match the treasury stored in platform_state.
    #[account(
        mut,
        address = platform_state.treasury @ ChordChainError::InvalidTreasuryAccount
    )]
    pub treasury: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

/// Purchases a song, splitting the payment immediately among contributors, owner, and platform.
///
/// # Flow:
/// 1. Verifies the buyer passes enough SOL for the price
/// 2. Iterates over remaining_accounts to payout contributors based on fixed_cut
/// 3. Pays platform fee
/// 4. Remainder goes to song owner
pub fn handle_buy_song<'info>(ctx: Context<'_, '_, '_, 'info, BuySong<'info>>) -> Result<()> {
    let platform = &mut ctx.accounts.platform_state;
    let song = &mut ctx.accounts.song_state;
    let price = song.price;

    require!(price > 0, ChordChainError::InvalidAmount);

    // --- Fee calculation with checked arithmetic ---
    let fee_amount = (price as u128)
        .checked_mul(platform.fee_basis_points as u128)
        .ok_or(ChordChainError::ArithmeticOverflow)?
        .checked_div(TOTAL_BASIS_POINTS as u128)
        .ok_or(ChordChainError::ArithmeticOverflow)? as u64;

    let creator_fee_amount = (price as u128)
        .checked_mul(song.owner_royalty as u128)
        .ok_or(ChordChainError::ArithmeticOverflow)?
        .checked_div(TOTAL_BASIS_POINTS as u128)
        .ok_or(ChordChainError::ArithmeticOverflow)? as u64;

    let mut total_contributor_cuts: u64 = 0;

    // --- Payout Contributors ---
    for contributor in &song.contributors {
        let cut = contributor.fixed_cut;
        total_contributor_cuts = total_contributor_cuts
            .checked_add(cut)
            .ok_or(ChordChainError::ArithmeticOverflow)?;

        if cut > 0 {
            let account_info = ctx.remaining_accounts.iter()
                .find(|a| a.key() == contributor.wallet)
                .ok_or(ChordChainError::MissingContributorAccount)?;
            
            anchor_lang::system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.to_account_info(),
                    anchor_lang::system_program::Transfer {
                        from: ctx.accounts.buyer.to_account_info(),
                        to: account_info.clone(),
                    },
                ),
                cut,
            )?;
        }
    }

    let owner_amount = price
        .checked_sub(fee_amount)
        .ok_or(ChordChainError::ArithmeticOverflow)?
        .checked_sub(creator_fee_amount)
        .ok_or(ChordChainError::ArithmeticOverflow)?
        .checked_sub(total_contributor_cuts)
        .ok_or(ChordChainError::ArithmeticOverflow)?;

    // --- Transfer fee to treasury ---
    if fee_amount > 0 {
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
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

    // --- Transfer creator fee to Original Owner ---
    if creator_fee_amount > 0 {
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.original_owner.to_account_info(),
                },
            ),
            creator_fee_amount,
        )?;
    }

    // --- Transfer remainder to Song Owner ---
    if owner_amount > 0 {
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.owner.to_account_info(),
                },
            ),
            owner_amount,
        )?;
    }
    
    song.total_sales = song
        .total_sales
        .checked_add(1)
        .ok_or(ChordChainError::ArithmeticOverflow)?;

    // Output ownership to the buyer
    song.owner = ctx.accounts.buyer.key();

    // --- Emit event ---
    emit!(SongPurchased {
        song_id: song.song_id.clone(),
        buyer: ctx.accounts.buyer.key(),
        price,
        fee_amount,
        owner_amount,
    });

    Ok(())
}
