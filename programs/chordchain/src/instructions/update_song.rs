use anchor_lang::prelude::*;

use crate::constants::SONG_SEED;
use crate::errors::ChordChainError;
use crate::state::song::{ContributorState, SongState, SplitInput};

#[derive(Accounts)]
pub struct UpdateSong<'info> {
    #[account(
        mut,
        seeds = [SONG_SEED, song_state.song_id.as_bytes()],
        bump = song_state.bump,
    )]
    pub song_state: Account<'info, SongState>,

    /// CHECK: We enforce that the owner signed this
    #[account(
        mut,
        address = song_state.owner @ ChordChainError::InvalidOwnerAccount
    )]
    pub owner: Signer<'info>,
}

pub fn handle_update_song(
    ctx: Context<UpdateSong>,
    new_metadata_hash: String,
    new_price: u64,
    new_owner_royalty: u16,
    new_contributors: Vec<SplitInput>,
) -> Result<()> {
    let song = &mut ctx.accounts.song_state;

    // Optional constraint: if you wanted to check MAX_CONTRIBUTORS, you'd do:
    // require!(new_contributors.len() <= MAX_CONTRIBUTORS, ChordChainError::TooManyContributors);

    song.metadata_hash = new_metadata_hash;
    song.price = new_price;
    song.owner_royalty = new_owner_royalty;

    song.contributors.clear();
    for split in new_contributors {
        song.contributors.push(ContributorState {
            wallet: split.wallet,
            fixed_cut: split.fixed_cut,
        });
    }

    Ok(())
}
