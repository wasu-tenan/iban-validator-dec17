# iban-validator-dec17

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/wasu-tenan/iban-validator-dec17/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/wasu-tenan/iban-validator-dec17/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Fastest bulk IBAN checksum validator in Node, entered on
[make.fun](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9).

`main.ts` (plain JavaScript, run as `node main.ts` on Node 22) reads the
single `<id>.in` file from `/input` (or `$MAKEFUN_INPUT_DIR`) and writes
one `<CC> VALID` / `<CC> INVALID` line per input line to
`/output/<id>.out` (or `$MAKEFUN_OUTPUT_DIR`). Spaces are stripped and
case is folded per line; a line is valid when it is 15–34 characters,
matches `^[A-Z]{2}\d{2}[A-Z0-9]+$`, and the ISO 13616 mod-97 checksum
of the rearranged number is 1. Lines with fewer than two leading ASCII
letters answer `XX INVALID`.

## How it is fast

- One pass over the input bytes; no line is built as a string.
- Case folding with `byte | 32`: only `A-Z`/`a-z` land in `a-z` after
  setting that bit, so one range check recognises and folds a letter.
- The first four characters are kept as the six-digit number they
  expand to; the rearranged checksum is `body * 27 + head (mod 97)`,
  since `10^6 mod 97 = 27`.
- A letter step in the body is `3r + v` instead of `100r + v`
  (`100 ≡ 3 (mod 97)`), so the running value stays small and the
  mod-97 reduction runs only every few characters. No BigInt.
- Phased per-line loops: a letter-letter-digit-digit fast path, a short
  head loop for spaced or malformed lines, then a tight body loop.
  Lines already known invalid are skipped with a native search for the
  next line feed.
- Answers are written byte by byte into one preallocated buffer and
  written out in a single write.

## License

MIT, see `LICENSE`.
