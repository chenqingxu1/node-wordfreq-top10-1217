# Fastest Top-10 Word Frequency Sprint in Node

[![bounty](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/chenqingxu1/node-wordfreq-top10-1217/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/chenqingxu1/node-wordfreq-top10-1217/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Bounty: https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636

`main.mjs` (Node.js, standard library only) reads ASCII text from
`/input/<id>.in` and writes the 10 most frequent words to
`/output/<id>.out`, one per line as `<word> <count>`, sorted by
count descending and then word lexicographically ascending. With
no `.in` files it reads stdin and writes stdout, matching the
public sample:

```sh
printf 'beta alpha beta gamma alpha beta delta alpha ' | node main.mjs
# alpha 3
# beta 3
# delta 1
# gamma 1
```

`main.py` emits the identical Node source as `entry.txt` plus a
`dossier.json` (to `MAKEFUN_OUTPUT_DIR/output` when set, and to
`/output`), for harnesses that collect the entry that way.

## Why it is fast

- **No per-token strings.** The input is scanned once as raw
  bytes — no UTF-8 decoding, no `split`, no regex. Each word is
  folded during the scan into a base-27 integer key (letters are
  digits 1–26 via `byte & 31`, which also folds `A-Z` onto
  `a-z`). Up to 6 letters that key is unique; letters 7–12 are
  packed the same way at token end, so words up to 12 letters are
  identified exactly by two integers. Longer words verify their
  tail bytes.
- **Typed-array hash table.** Counts live in an open-addressing
  table over `Int32Array`s (linear probing, doubling at 70%
  load). A repeat token costs one probe and an integer compare,
  instead of allocating a string and hashing it in a `Map`.
  Locally this ran roughly 2–3× less CPU than a `Map`-based
  counter on 2M-token corpora (100 / 5k / 50k distinct words).
- **Top-10 by insertion.** Winners are selected against the
  current 10th place; the whole vocabulary is never sorted.
- **Synchronous I/O**, one read and one write per file.

## Edge cases

- Fewer than 10 distinct words → all of them, same ordering.
- Empty input → empty output; last word needs no trailing newline.
- Ties break by ascending word order.
- Uppercase folds to lowercase; any non-letter separates words.
- Multiple `/input/<id>.in` files are counted independently.

## License

MIT — see [LICENSE](LICENSE).


![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/chenqingxu1/node-wordfreq-top10-1217/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/chenqingxu1/node-wordfreq-top10-1217/reward.svg)
