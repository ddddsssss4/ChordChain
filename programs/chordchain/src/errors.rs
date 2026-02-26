use anchor_lang::prelude::*;

#[error_code]
pub enum ChordChainError {
    #[msg("Fee basis points cannot exceed 10000")]
    FeeTooHigh,

    #[msg("Contributors count must be between 0 and MAX_CONTRIBUTORS")]
    InvalidContributorCount,

    #[msg("The sum of fixed cuts exceeds the song price")]
    InvalidSplits,

    #[msg("Duplicate contributor wallet detected in splits")]
    DuplicateContributor,

    #[msg("Payment amount must be greater than 0")]
    InvalidAmount,

    #[msg("Provided owner account does not match song's owner")]
    InvalidOwnerAccount,

    #[msg("Provided treasury account does not match platform's treasury")]
    InvalidTreasuryAccount,

    #[msg("A required contributor account is missing from remaining_accounts")]
    MissingContributorAccount,

    #[msg("A contributor account must be a signer to approve their split")]
    ContributorMustSign,

    #[msg("A contributor signature is missing from the transaction")]
    MissingContributorSignature,

    #[msg("Song ID exceeds maximum length of 36 characters")]
    SongIdTooLong,

    #[msg("Metadata hash exceeds maximum length of 64 characters")]
    MetadataHashTooLong,

    #[msg("Metadata hash cannot be empty")]
    EmptyMetadataHash,

    #[msg("Arithmetic overflow occurred")]
    ArithmeticOverflow,
}
