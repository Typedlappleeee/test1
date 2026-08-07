// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 *  NASDANQ ($DANQ) — a parody token that is not deployed anywhere.
 *
 *  This file exists to make a point. The genre demands a contract, so here is
 *  one, and it is deliberately the most boring ERC-20 you will ever read:
 *
 *    · No owner. No admin. No roles.
 *    · No mint function. The supply is fixed at construction, forever.
 *    · No burn-from, no blacklist, no pause, no fee switch, no "reflection".
 *    · No transfer hook that can decide your sell doesn't go through today.
 *    · Nothing payable. It cannot receive or hold value of any kind.
 *
 *  Everything a meme-coin contract usually smuggles in is what makes it
 *  dangerous. The memes were never the risky part.
 *
 *  ─────────────────────────────────────────────────────────────────────────
 *  THIS IS NOT DEPLOYED. There is no token. Nothing is for sale. If someone
 *  shows you a "NASDANQ token" and links this repository as proof it is real,
 *  they are scamming you.
 *  ─────────────────────────────────────────────────────────────────────────
 */
contract NASDANQ {
    string public constant name = "NASDANQ";
    string public constant symbol = "DANQ";
    uint8 public constant decimals = 18;

    /// 420,069,000 units. Minted once, in the constructor, and never again.
    uint256 public immutable totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    error InsufficientBalance(uint256 available, uint256 required);
    error InsufficientAllowance(uint256 available, uint256 required);
    error TransferToZeroAddress();

    constructor(address treasury) {
        if (treasury == address(0)) revert TransferToZeroAddress();
        uint256 supply = 420_069_000 * 10 ** 18;
        totalSupply = supply;
        balanceOf[treasury] = supply;
        emit Transfer(address(0), treasury, supply);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            if (allowed < value) revert InsufficientAllowance(allowed, value);
            unchecked {
                allowance[from][msg.sender] = allowed - value;
            }
        }
        _transfer(from, to, value);
        return true;
    }

    function _transfer(address from, address to, uint256 value) private {
        if (to == address(0)) revert TransferToZeroAddress();
        uint256 balance = balanceOf[from];
        if (balance < value) revert InsufficientBalance(balance, value);
        unchecked {
            balanceOf[from] = balance - value;
            balanceOf[to] += value;
        }
        emit Transfer(from, to, value);
    }
}
