# Rules for agents working in this repo

This repo is public: no private notes, addresses, keys or plans in it. The full rules and the project Plan live in the private repo liifu-ops (its CLAUDE.md and plan/Project Plan.md). Read them first; if they differ from this file, they win.

## Code and merges
- Work on a branch and open a pull request. Never push to `main`.
- `npm run ci` must pass.
- A chat merges a pull request only after a fresh-context, read-only fact-check reports PASS with 0 FAILs on the exact head commit, and required checks are green on that commit. Scheduled runs never merge.
- Scheduled agents change only what their own rulebook allows.

## Pages
- No approved brief naming an original asset, no draft. Templates and scripts do not count as the asset.
- Never write "we tested", "hands-on" or "in our testing". No photos that imply use.
- Every vendor claim carries the source URL, a quote and the date read. Record every plan size the vendor offers that a page's figures can need, and say which sizes are left out.
- Costs are computed by code from `data/`, never typed by hand.
- Affiliate disclosure next to every recommendation. UK readers see an "Ad" label.
- Privacy policy and terms come only from the approved generator. The consent box text in `src/consent/text.mjs` changes only with the owner's approval of the exact new text.
- Publish 2 to 4 pages a week, never a batch.
- Never target answering-service, virtual receptionist or AI phone-answering search terms.
