<div align="center">

# NASDANQ

### A Peer-to-Peer Electronic Meme System

**v1.0 · 2026 · The Committee**

*Abstract — We propose a system in which memes, rather than being externalities
of a financial market, are the market. Existing meme coins invert this: they
attach a token to a joke and then take the token seriously. We take the joke
seriously and dispense with the token entirely. The result is an exchange with
zero market capitalization and, we will argue, zero downside.*

</div>

---

## 1. Introduction

Commerce on the internet has come to rely almost exclusively on the belief that
a number going up means something. This works well enough for most cases, but
still suffers from the inherent weakness of being false.

The 2017 NASDANQ project observed that memes already behaved like securities —
they had inception, hype, saturation, revival, and terminal decline — and built
a market to trade them. It was a joke. It was also, structurally, the most
honest financial instrument of that decade, because everyone involved knew
exactly what the underlying asset was worth.

What is needed is an exchange where the asset is the meme itself, deposits are
permissionless, and no participant can lose money because no money is involved.

---

## 2. The deposit

We define a **meme** as a unit of culture nobody owns and everybody moved.

A **deposit** is a pull request. It consists of an image, a ticker of 3 to 6
characters, and one sentence written in the voice of an analyst who has stopped
believing in anything.

There is no listing fee, no application, and no committee vote. A deposit is
accepted if and only if:

1. Its ticker is unclaimed and well-formed;
2. Its image is under 512KB;
3. It is a meme and not an advertisement.

Conditions (1) and (2) are enforced by `scripts/validate.js`. Condition (3) is
enforced by human beings, because no one has yet trained a model that can tell
the difference and we suspect the attempt would be unwise.

---

## 3. Price discovery

Let *T* be a ticker string. We define the quote **Q(T)** as:

> **Q(T) = (FNV-1a(T) mod 90000) / 100 + 1.37**

The additive constant 1.37 is arbitrary. So is the multiplicative one. So, we
would gently observe, is most of the input to any pricing model you have ever
been shown in a deck.

This function has three properties that recommend it over conventional market
mechanics:

| Property | NASDANQ | Conventional exchange |
| --- | :---: | :---: |
| Deterministic | ✅ | ❌ |
| Auditable in 6 lines | ✅ | ❌ |
| Openly admits it's made up | ✅ | ❌ |

The terminal ticker (`scripts/ticker.js`) applies a random walk to Q(T) with
drift −0.02, which is to say: **it goes down slightly on average**. This is the
single most realistic feature of the entire project.

---

## 4. Consensus

Ticker assignment is first-come, first-served, resolved by the only Byzantine
fault-tolerant mechanism with a thirty-year production track record: **git
merge order**.

Double-spend of a ticker is prevented by a uniqueness check in the validator. In
the event of a genuine dispute between two depositors over `$COPE`, the protocol
specifies escalation to the following procedure:

```
1. Both parties state their case in the PR thread.
2. Whoever's meme is funnier wins.
3. There is no step 3.
```

The on-chain variant (`contracts/MemeVault.sol`) uses block ordering instead of
merge ordering, and is otherwise identical in every respect that matters,
including not being deployed.

---

## 5. Tokenomics

The total supply of $DANQ is fixed at **420,069,000**, of which **0** exist.

```
40%  Liquidity ─── locked in a physical safe, key thrown into a lake
25%  Depositors ── the people who actually bring the memes
15%  Treasury ──── a shoebox
10%  Meme R&D ──── three posters, full-time, no oversight
 9%  Marketing ─── one guy, one megaphone
 1%  Team ──────── vested over 400 years
```

Note that 40% + 25% + 15% + 10% + 9% + 1% = 100%, which is more than can be said
for several allocation tables published by projects with nine-figure valuations.

The contract has no mint function. This is not a promise, a commitment, or a
governance decision that could later be reversed — it is an absence in the
bytecode. The difference is the only thing in this document worth internalizing.

---

## 6. Security model

The system's security derives from having nothing to steal.

| Attack | Feasibility | Consequence |
| --- | --- | --- |
| Rug pull | High | The rugger receives 0 of 0 tokens |
| Flash loan | High | Attacker pays gas, gains nothing, learns something |
| 51% attack | Trivial | Fork it, it's MIT |
| Front-running | Possible | You claim `$COPE` before someone else. Enjoy. |
| Social engineering | **The real one** | See §7 |

---

## 7. The threat model that is actually real

There is exactly one way to lose something to NASDANQ, and it is this:

**Someone shows you a "NASDANQ token" and links this repository as evidence that
it is legitimate.**

That person is stealing from you. There is no token. There is no presale,
whitelist, allocation, airdrop, staking program, or official support account.
Nobody associated with this project will ever ask you for a wallet address, a
seed phrase, a signature, or money, under any circumstance, in any channel, for
any reason.

This section is the reason the disclaimer appears on every page of this
repository, at the top, in the largest text the format allows. A joke about
financial nonsense that could itself be used as financial nonsense would be a
failed joke.

---

## 8. Roadmap

**Phase I — Deposits.** Open the window. Let anyone list anything that is a meme.

**Phase II — Liquidity.** There is no Phase II. Phase II is where projects like
this one start asking for money. We have removed it from the document
structurally so that it cannot be added quietly later.

**Phase III — Mars.** Unchanged from the original plan. Details forthcoming.

---

## 9. Conclusion

We have proposed a meme exchange that does not require trust, because it does
not require anything. Deposits are permissionless, quotes are a published hash
function, the supply of the token is zero, and the supply of the token will
remain zero.

The memes were always the asset. Everything else was overhead.

---

<div align="center">

**References**

[1] Nakamoto, S. *Bitcoin: A Peer-to-Peer Electronic Cash System.* 2008.
[2] r/MemeEconomy. *Everything, 2016–2019.*
[3] Kevin (my cousin). *"yeah it looks fine to me."* Personal communication, 2026.
[4] The chart. *It went up.* Unpublished, unverifiable.

---

*NASDANQ is a parody. No token exists. Nothing is for sale. Not financial advice,
not legal advice, not advice. Past performance of imaginary assets is not
indicative of future results of imaginary assets.*

</div>
