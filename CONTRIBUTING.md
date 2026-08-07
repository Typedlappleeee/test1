# Contributing to NASDANQ

Two ways to contribute: **deposit a meme**, or **improve the exchange**. Both
are welcome. The first one is why this repo exists.

---

## 1 · Deposit a meme

The main event. Full guide in **[memes/README.md](memes/README.md)**, short version:

```bash
cp ~/my-best-meme.png memes/assets/brainlet.png
$EDITOR memes/index.json          # add your entry
node scripts/validate.js          # the Listing Committee
node scripts/build.js             # rebuild index.html + README board
git add -A && git commit -m "list \$BRNLT" && git push
```

Then open a PR titled `list $TICKER`. CI runs the same validator you just ran,
so if it passed locally it'll pass there.

**One PR per meme**, unless they're a genuine set (a 4-panel series, a family of
variants). Makes the ticker disputes easier to referee.

---

## 2 · Improve the exchange

Bug fixes, better CSS, funnier copy, new sectors, a real chart — all fair game.
Two hard rules:

### No dependencies. Ever.

`index.html` opens from the filesystem with no build step, no bundler, no
framework, no CDN. `scripts/` runs on stock Node with only built-in modules.
If your change needs `npm install`, the answer is no. This constraint is the
whole aesthetic — work inside it and the ideas get better.

### It has to stay a joke that's honest about being one

The satire only works because nothing here is deceptive. So:

- **Nothing that takes a wallet address, a signature, or money.** No
  wallet-connect, no "verify your assets," no payment links. Not as a bit, not
  as a mock, not "just for the demo."
- **The disclaimer stays.** In the README, on the page, in `memes/README.md`.
  Don't bury it, don't shrink it, don't make it a footnote.
- **Nothing that implies a real token exists.** No contract addresses, no
  "coming to an exchange soon," no fake liquidity numbers presented as real.

A PR that makes this project look more like an actual token sale gets closed
even if the code is good. Especially if the code is good.

---

## Style

- **Copy:** deadpan. The funniest line in the repo is `"deployed at: nowhere"` in
  a table where every other row is real. Understatement over exclamation marks.
- **JS:** plain, modern Node. No transpiling, no TypeScript, no clever tricks.
- **CSS:** custom properties at the top of `index.html`, monospace everywhere,
  respect `prefers-reduced-motion`.
- **Commits:** `list $TICKER` for deposits, plain imperative for everything else.

## Running things

```bash
node scripts/validate.js   # check memes/index.json against the listing rules
node scripts/build.js      # regenerate the board in index.html and README.md
node scripts/ticker.js     # watch fake prices scroll by, feel something
open index.html            # the exchange floor
```

There is no test suite. `validate.js` is the test suite.

## Code of conduct

Be funny, don't be cruel. The line is: are you making fun of a situation, or a
person who didn't sign up for it? Punch at crypto, at markets, at yourself.
Harassment, slurs, and targeting private individuals get you removed with no
appeal and no debate about where exactly the line was.

---

*Reminder for anyone arriving from a link: NASDANQ is a parody. No token exists,
nothing is for sale, and nobody here will ever ask you for a wallet.*
