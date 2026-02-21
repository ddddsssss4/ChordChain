use anchor_lang::prelude::*;

#[error_code]
pub enum ChordChainError {
    #[msg("Fee basis points cannot exceed 10000")]
    FeeTooHigh,

    #[msg("Contributors count must be between 1 and MAX_CONTRIBUTORS")]
    InvalidContributorCount,

    #[msg("Splits must sum to exactly 10000 basis points")]
    InvalidSplits,

    #[msg("Duplicate contributor wallet detected in splits")]
    DuplicateContributor,

    #[msg("Each contributor must have shares greater than 0")]
    ZeroShares,

    #[msg("Payment amount must be greater than 0")]
    InvalidAmount,

    #[msg("You are not a registered contributor on this song")]
    NotAContributor,

    #[msg("No royalties available for withdrawal at this time")]
    NoRoyaltiesAvailable,

    #[msg("Song ID exceeds maximum length of 36 characters")]
    SongIdTooLong,

    #[msg("Metadata hash exceeds maximum length of 64 characters")]
    MetadataHashTooLong,

    #[msg("Metadata hash cannot be empty")]
    EmptyMetadataHash,

    #[msg("Arithmetic overflow occurred")]
    ArithmeticOverflow,

    #[msg("Withdrawal would reduce account below rent-exempt minimum")]
    InsufficientRentExemptBalance,
}
