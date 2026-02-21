use anchor_lang::prelude::*;

#[account]
pub struct PlatformState {
    /// Admin who initialized the platform and can update config in the future
    pub admin: Pubkey,
    /// Treasury wallet that receives platform fees
    pub treasury: Pubkey,
    /// Platform fee as basis points (e.g. 500 = 5%)
    pub fee_basis_points: u16,
    /// Lifetime total SOL collected as fees
    pub total_revenue_collected: u64,
    /// PDA bump for signer seeds
    pub bump: u8,
}

impl PlatformState {
    /// 8 (discriminator) + 32 (admin) + 32 (treasury) + 2 (fee) + 8 (revenue) + 1 (bump)
    pub const SPACE: usize = 8 + 32 + 32 + 2 + 8 + 1;
}
