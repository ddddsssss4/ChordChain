use anchor_lang::prelude::*;

use crate::constants::SONG_SEED;
use crate::state::song::SongState;

#[derive(Accounts)]
pub struct DeleteSong<'info> {
    #[account(
        mut,
        close = owner,
        seeds = [SONG_SEED, song_state.song_id.as_bytes()],
        bump = song_state.bump,
        has_one = owner
    )]
    pub song_state: Account<'info, SongState>,

    #[account(mut)]
    pub owner: Signer<'info>,
}

pub fn handle_delete_song(_ctx: Context<DeleteSong>) -> Result<()> {
    // Account validation and zeroing is handled automatically 
    // by the `close = owner` macro, which transfers lamports to the owner.
    Ok(())
}
