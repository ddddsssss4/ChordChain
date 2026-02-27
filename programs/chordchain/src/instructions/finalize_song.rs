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

/// Locks a song's contributor cuts immutably on-chain.
///
/// This is the "point of no return" — once finalized, cuts cannot be changed.
/// The PDA is seeded by song_id, so the same song cannot be finalized twice.
///
/// # Validation performed:
/// 1. song_id length <= 36 chars
/// 2. metadata_hash length between 1 and 64 chars
/// 3. Contributors count between 0 and MAX_CONTRIBUTORS
/// 4. No duplicate wallets in splits array
/// 5. Every contributor in splits must be passed as a Signer in remaining_accounts
/// 6. owner_royalty <= 10000 bps
/// 7. Total sum of fixed cuts must be <= song price
pub fn handle_finalize_song(
    ctx: Context<FinalizeSong>,
    song_id: String,
    metadata_hash: String,
    price: u64,
    owner_royalty: u16,
    splits: Vec<SplitInput>,
) -> Result<()> {
    // --- Input validation ---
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
    require!(
        owner_royalty <= TOTAL_BASIS_POINTS,
        ChordChainError::FeeTooHigh
    );

    // --- Contributor count validation ---
    require!(
        splits.len() <= MAX_CONTRIBUTORS,
        ChordChainError::InvalidContributorCount
    );

    // --- Duplicate wallet detection ---
    for i in 0..splits.len() {
        for j in (i + 1)..splits.len() {
            require!(
                splits[i].wallet != splits[j].wallet,
                ChordChainError::DuplicateContributor
            );
        }
    }

    // --- Signature & Price validation ---
    let mut total_cuts: u64 = 0;
    
    for split in &splits {
        total_cuts = total_cuts
            .checked_add(split.fixed_cut)
            .ok_or(ChordChainError::ArithmeticOverflow)?;
            
        // Contributor must have signed the transaction
        let mut found_signer = false;
        for account in ctx.remaining_accounts.iter() {
            if account.key() == split.wallet {
                require!(account.is_signer, ChordChainError::ContributorMustSign);
                found_signer = true;
                break;
            }
        }
        require!(found_signer, ChordChainError::MissingContributorSignature);
    }
    
    // The sum of all contributor fixed cuts must not exceed the price.
    // The remainder of the price will eventually go to the owner (minus platform fee).
    require!(total_cuts <= price, ChordChainError::InvalidSplits);

    // --- Write state ---
    let song = &mut ctx.accounts.song_state;
    song.owner = ctx.accounts.owner.key();
    song.original_owner = ctx.accounts.owner.key();
    song.song_id = song_id.clone();
    song.metadata_hash = metadata_hash.clone();
    song.price = price;
    song.owner_royalty = owner_royalty;
    song.total_sales = 0;
    song.bump = ctx.bumps.song_state;

    for split in splits.iter() {
        song.contributors.push(ContributorState {
            wallet: split.wallet,
            fixed_cut: split.fixed_cut,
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
