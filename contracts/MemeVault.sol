// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 *  MemeVault — the deposit window, on-chain.
 *
 *  This repository's whole idea in ~120 lines: anyone can deposit a meme and
 *  claim a ticker. First come, first listed. No curator, no allowlist, no
 *  application form, no one to ask.
 *
 *  Deliberate design choices, all of them the same choice:
 *
 *    · Not payable. It cannot receive ETH or tokens. It holds nothing, ever,
 *      so there is nothing to rug and no reason to trust anyone with it.
 *    · No owner, no admin, no delist function. Nobody — including whoever
 *      deploys it — can remove your listing or take your ticker.
 *    · The meme itself is never stored on-chain. You deposit a content hash
 *      plus a URI; the bytes live wherever you put them.
 *
 *  ─────────────────────────────────────────────────────────────────────────
 *  NOT DEPLOYED. This is a parody project. There is no token and nothing is
 *  for sale. Depositing here would cost gas and return you a ticker symbol.
 *  ─────────────────────────────────────────────────────────────────────────
 */
contract MemeVault {
    struct Listing {
        address depositor;   // who deposited it
        bytes32 contentHash; // hash of the image bytes — proves what was listed
        uint64  listedAt;    // block timestamp of the deposit
        string  name;        // "Expanding Brainlet"
        string  uri;         // ipfs://… or https://… — wherever the meme lives
    }

    /// ticker (e.g. "BRNLT") => listing. Claimed once, held forever.
    mapping(string => Listing) private _listings;

    /// Every ticker ever claimed, in listing order. The board.
    string[] public tickers;

    /// How many memes each address has deposited. Purely for bragging.
    mapping(address => uint256) public depositCount;

    event MemeDeposited(
        string indexed tickerIndexed,
        string ticker,
        address indexed depositor,
        bytes32 contentHash,
        string name,
        string uri
    );

    error TickerTaken(string ticker);
    error TickerMalformed(string ticker);
    error TickerReserved(string ticker);
    error EmptyField(string field);
    error NotListed(string ticker);

    /**
     * @notice Deposit a meme and claim its ticker. That is the entire API.
     * @param ticker       3-6 characters, A-Z and 0-9 only. Must be unclaimed.
     * @param name         Human-readable name of the meme.
     * @param uri          Where the image lives (ipfs://, ar://, https://…).
     * @param contentHash  keccak256 of the image bytes.
     */
    function deposit(
        string calldata ticker,
        string calldata name,
        string calldata uri,
        bytes32 contentHash
    ) external {
        _requireWellFormed(ticker);
        if (_listings[ticker].depositor != address(0)) revert TickerTaken(ticker);
        if (bytes(name).length == 0) revert EmptyField("name");
        if (bytes(uri).length == 0) revert EmptyField("uri");
        if (contentHash == bytes32(0)) revert EmptyField("contentHash");

        _listings[ticker] = Listing({
            depositor: msg.sender,
            contentHash: contentHash,
            listedAt: uint64(block.timestamp),
            name: name,
            uri: uri
        });

        tickers.push(ticker);
        unchecked {
            depositCount[msg.sender]++;
        }

        emit MemeDeposited(ticker, ticker, msg.sender, contentHash, name, uri);
    }

    /// @notice Look up a listing. Reverts if the ticker was never claimed.
    function listingOf(string calldata ticker) external view returns (Listing memory) {
        Listing memory listing = _listings[ticker];
        if (listing.depositor == address(0)) revert NotListed(ticker);
        return listing;
    }

    /// @notice True if the ticker is still available.
    function isAvailable(string calldata ticker) external view returns (bool) {
        return _listings[ticker].depositor == address(0);
    }

    /// @notice Total memes listed on the exchange.
    function totalListed() external view returns (uint256) {
        return tickers.length;
    }

    /// @notice Page through the board without blowing up an RPC call.
    function page(uint256 offset, uint256 limit) external view returns (string[] memory slice) {
        uint256 total = tickers.length;
        if (offset >= total) return new string[](0);
        uint256 end = offset + limit;
        if (end > total) end = total;
        slice = new string[](end - offset);
        for (uint256 i = offset; i < end; ++i) {
            slice[i - offset] = tickers[i];
        }
    }

    /// Ticker rules, identical to the ones scripts/validate.js enforces off-chain.
    function _requireWellFormed(string calldata ticker) private pure {
        bytes calldata raw = bytes(ticker);
        if (raw.length < 3 || raw.length > 6) revert TickerMalformed(ticker);

        for (uint256 i; i < raw.length; ++i) {
            bytes1 c = raw[i];
            bool isUpper = c >= 0x41 && c <= 0x5A; // A-Z
            bool isDigit = c >= 0x30 && c <= 0x39; // 0-9
            if (!isUpper && !isDigit) revert TickerMalformed(ticker);
        }

        bytes32 h = keccak256(raw);
        if (
            h == keccak256("DANQ") ||  // the coin itself
            h == keccak256("NULL") ||
            h == keccak256("TEST") ||
            h == keccak256("ADMIN")
        ) revert TickerReserved(ticker);
    }
}
