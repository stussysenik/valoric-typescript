# Served-browser review packet — landing-06

What this packet is: the generated landing-06 order landing, folded through the
staged loop, projected through the real responsive layout seam at 320/768/1440,
served as one deterministic page, and captured in a real browser (headless
Chrome via CDP). This packet is EVIDENCE FOR THE USER. It does not judge itself.

## Verdict

- Mechanical: MECHANICAL PASS (grammar-valid fold, plan evidence 0 refusals, runtime 0 refusals, publish deterministic, reopen folds)
- Visual: NOT PROVEN — the user's act (Face Law §9). This packet never certifies it.

## Evidence

- Surface: `index.html` (5131 bytes, sha256 `fb076d7c695423309b0c4ab6d58a4d83e859f1048b4fd33cc081cd7d70749266`)
- Widths: 320px solves, 768px solves, 1440px solves
- Interaction: a click on btn/order lights shop.ordered through wire:btn/order.pressed->shop.ordered
- Refusals: none

## Screenshots

_none yet — run the browser leg:_ `node --experimental-strip-types apps/model-contract/review-packet.ts --capture`

## How to open it

`node --experimental-strip-types apps/model-contract/review-packet.ts --serve`
then open http://127.0.0.1:4199/index.html — or open `review-packet/index.html`
directly. Resize the window: the page repaints the projection nearest to its
width.

## NOT PROVEN — the user's verdict (Face Law §9)

- visual verdict at 320/768/1440 is the user's (Face Law §9)
- copy quality and human usefulness are the user's
- this packet captures evidence; it never self-certifies visual quality

- [ ] Visual quality at 320px (mobile)
- [ ] Visual quality at 768px (tablet)
- [ ] Visual quality at 1440px (desktop)
- [ ] Copy quality — do the words read like a real product?
- [ ] Human usefulness — would a creator accept this artifact?
