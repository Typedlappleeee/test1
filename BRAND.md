<div align="center">

<img src="brand/wordmark.svg" alt="NASDANQ" width="620">

# Brand kit

**$NASDANQ · the original launchpool**

</div>

---

Take these. Put them on things. That's what they're for — this is a meme, and a
meme that nobody's allowed to reuse is just a logo.

## The marks

| Asset | File | Use it for |
| --- | --- | --- |
| <img src="brand/coin.svg" width="88"> | [`brand/coin.svg`](brand/coin.svg) | Avatars, app icons, stickers, anywhere square |
| <img src="brand/banner.svg" width="240"> | [`brand/banner.svg`](brand/banner.svg) | Banners — profile headers, repo header, site hero |
| <img src="brand/wordmark.svg" width="240"> | [`brand/wordmark.svg`](brand/wordmark.svg) | Headers, docs, slides |
| <img src="brand/og.svg" width="240"> | [`brand/og.svg`](brand/og.svg) | Social cards — 1200×630, the standard OG size |
| — | [`brand/favicon.svg`](brand/favicon.svg) | Browser tab |

Everything is SVG, so it scales to a billboard without asking anyone's
permission. Need a raster version? Open the SVG in a browser and screenshot it,
or `rsvg-convert -w 1200 brand/coin.svg > coin.png`.

## The mark

The gnome, in pixel shades, on a coin, with the green candles of the floor
behind him. He holds up at 32px, which is the only test an avatar has to pass.

## The banner

The floor itself: rows of gnome traders coming apart under a board that reads
`$NASDANQ`, papers in the air, and the one in the pinstripe suit who is having
a wonderful time.

The board carries a rising line and no numbers. That's deliberate — a market
cap or a percentage printed on the official banner of a token reads as a claim,
not a joke, and this project publishes no price data. The line going up says
everything the numbers would have.

## Swapping the artwork

`scripts/build.js` picks the banner and the logo off disk, raster first: commit
`brand/banner.png` and it beats `brand/banner.svg` everywhere it appears, same
for `brand/logo.*` over the coin mark. No code change, no path to update —
drop the file, run `node scripts/build.js`.

## Colours

| Role | Hex | Notes |
| --- | --- | --- |
| Green | `#22c55e` | The primary. Candles, accents, "up". |
| Green light | `#4ade80` | Gradient partner, highlights |
| Cyan | `#22d3ee` | Mid-gradient, links |
| Violet | `#a78bfa` | Gradient end, section markers |
| Floor black | `#05070d` | Background. Everything sits on this. |
| Panel | `#0a0f1a` | Cards, panels |
| Ink | `#e6edf7` | Body text |
| Dim | `#8296b4` | Secondary text |
| Red | `#f43f5e` | Warnings only — never decoration |

The signature gradient, used on the wordmark and every big number:

```css
background: linear-gradient(96deg, #4ade80, #22d3ee 46%, #a78bfa);
```

## Type

Monospace, everywhere, no exceptions:

```css
font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
```

No webfonts, no CDN, no `@font-face`. The stack above is on every machine
already. Headers get wide letter-spacing (3–6px) and uppercase; body text
doesn't.

## Voice

Deadpan. The funniest line in this repo is a factual one in a table where every
other row is also factual. Understatement over exclamation marks, specifics over
hype, and never oversell — the joke stops working the second it starts begging.

## Using it

**Fine, no permission needed:** stickers, avatars, fan art, memes, merch you
made, videos, articles, your own NASDANQ-themed anything.

**Not fine:**

- Presenting yourself as official, or as speaking for the project
- Putting the marks on **any other token**, contract address, or ticker — there
  is one token here, `$NASDANQ`, at `0x51Fb76BE80ab6daAa345D818f4E06441816b4fEa`
- Any page that connects a wallet, requests a signature, or takes payment while
  wearing this identity. That's the exact costume scams wear, and it's the one
  use of these files that is never acceptable.

Assets are MIT licensed like the rest of the repo. That covers the files, not
the right to speak for the project.

---

<div align="center">

*Reminder: verify the contract address independently.*
*Never share a seed phrase or private key with anyone, ever, for any reason.*

</div>
