use anchor_lang::prelude::*;

use crate::constants::{
    MAX_CONTRIBUTORS, MAX_METADATA_HASH_LEN, MAX_SONG_ID_LEN,
    SONG_SEED, TOTAL_BASIS_POINTS,
};
use crate::errors::ChordChainError;
use crate::events::SongFinalized;
use crate::state::{ContributorState, SongState, SplitInput};

#[derive(Accounts)]
#[instruction(song_id: String)]
pub struct FinalizeSong<'info> {
    #[account(
        init,
        payer = owner,
        space = SongState::SPACE,
        seeds = [SONG_SEED, song_id.as_bytes()],
        bump
    )]
    pub song_state: Account<'info, SongState>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Locks a song's contributor splits immutably on-chain.
///
/// This is the "point of no return" — once finalized, splits cannot be changed.
/// The PDA is seeded by song_id, so the same song cannot be finalized twice
/// (init constraint will fail).
///
/// # Validation performed:
/// 1. song_id length <= 36 chars
/// 2. metadata_hash length between 1 and 64 chars
/// 3. Contributors count between 1 and MAX_CONTRIBUTORS
/// 4. No duplicate wallets in splits array
/// 5. Every contributor has shares > 0
/// 6. All shares sum to exactly 10000 basis points
pub fn handle_finalize_song(
    ctx: Context<FinalizeSong>,
    song_id: String,
    metadata_hash: String,
    splits: Vec<SplitInput>,
) -> Result<()> {
    // --- Input length validation ---
    require!(
        song_id.len() <= MAX_SONG_ID_LEN,
        ChordChainError::SongIdTooLong
    );
    require!(
        !metadata_hash.is_empty(),
        ChordChainError::EmptyMetadataHash
    );
    require!(
        metadata_hash.len() <= MAX_METADATA_HASH_LEN,
        ChordChainError::MetadataHashTooLong
    );

    // --- Contributor count validation ---
    require!(
        !splits.is_empty() && splits.len() <= MAX_CONTRIBUTORS,
        ChordChainError::InvalidContributorCount
    );

    // --- Duplicate wallet detection ---
    // O(n²) but n <= 10 so this is trivially fast and avoids allocations
    for i in 0..splits.len() {
        for j in (i + 1)..splits.len() {
            require!(
                splits[i].wallet != splits[j].wallet,
                ChordChainError::DuplicateContributor
            );
        }
    }

    // --- Shares validation ---
    let mut total_shares: u16 = 0;
    for split in &splits {
        require!(split.shares > 0, ChordChainError::ZeroShares);
        total_shares = total_shares
            .checked_add(split.shares)
            .ok_or(ChordChainError::ArithmeticOverflow)?;
    }
    require!(
        total_shares == TOTAL_BASIS_POINTS,
        ChordChainError::InvalidSplits
    );

    // --- Write state ---
    let song = &mut ctx.accounts.song_state;
    song.owner = ctx.accounts.owner.key();
    song.song_id = song_id.clone();
    song.metadata_hash = metadata_hash.clone();
    song.total_revenue = 0;
    song.bump = ctx.bumps.song_state;

    for split in splits.iter() {
        song.contributors.push(ContributorState {
            wallet: split.wallet,
            shares: split.shares,
            claimed_amount: 0,
        });
    }

    // --- Emit event for off-chain listeners ---
    emit!(SongFinalized {
        song_id,
        owner: ctx.accounts.owner.key(),
        contributor_count: song.contributors.len() as u8,
        metadata_hash,
    });

    Ok(())
}
