//! Minimal reader for Pyth receiver `PriceUpdateV2` accounts.
//! Pyth's sponsored push accounts update on devnet, so resolution reads them
//! directly: no posting step, and anyone can trigger it.

use anchor_lang::prelude::*;

use crate::errors::MaybeeError;

pub const PYTH_RECEIVER_ID: Pubkey = pubkey!("rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ");

/// Pyth push oracle: its PDAs are the sponsored price accounts that Pyth keeps updating.
pub const PYTH_PUSH_ORACLE_ID: Pubkey = pubkey!("pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT");

/// The sponsored price account of a feed (shard 0). Anyone may post a verified update to an
/// account of their own, so a self-posted account could carry any price from the window, picked
/// after the fact. The sponsored account only ever moves forward.
pub fn sponsored_feed_address(feed_id: &[u8; 32]) -> Pubkey {
    Pubkey::find_program_address(&[&0u16.to_le_bytes(), feed_id], &PYTH_PUSH_ORACLE_ID).0
}

/// sha256("account:PriceUpdateV2")[..8], checked against devnet data.
pub const PRICE_UPDATE_V2_DISCRIMINATOR: [u8; 8] = [34, 241, 35, 99, 157, 126, 244, 205];

const VERIFICATION_FULL: u8 = 1;

pub struct PythPrice {
    pub feed_id: [u8; 32],
    pub price: i64,
    pub expo: i32,
    pub publish_time: i64,
}

fn read<const N: usize>(data: &[u8], offset: usize) -> Result<[u8; N]> {
    data.get(offset..offset + N)
        .and_then(|s| s.try_into().ok())
        .ok_or_else(|| error!(MaybeeError::PythInvalidAccount))
}

pub fn read_price_update(account: &AccountInfo) -> Result<PythPrice> {
    require_keys_eq!(*account.owner, PYTH_RECEIVER_ID, MaybeeError::PythInvalidAccount);
    let data = account.try_borrow_data()?;
    require!(data.get(..8) == Some(&PRICE_UPDATE_V2_DISCRIMINATOR[..]), MaybeeError::PythInvalidAccount);

    // discriminator (8) + write_authority (32), then the verification level enum.
    let mut offset = 8 + 32;
    let level = *data.get(offset).ok_or_else(|| error!(MaybeeError::PythInvalidAccount))?;
    require!(level == VERIFICATION_FULL, MaybeeError::PythNotVerified);
    offset += 1;

    let feed_id = read::<32>(&data, offset)?;
    offset += 32;
    let price = i64::from_le_bytes(read::<8>(&data, offset)?);
    offset += 8 + 8; // price, confidence
    let expo = i32::from_le_bytes(read::<4>(&data, offset)?);
    offset += 4;
    let publish_time = i64::from_le_bytes(read::<8>(&data, offset)?);

    Ok(PythPrice { feed_id, price, expo, publish_time })
}
