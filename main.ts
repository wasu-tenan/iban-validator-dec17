// Fastest Bulk IBAN Checksum Validator in Node — mod-97, one byte pass.
//
// One pass over the input bytes; no line is ever built as a string.
// Spaces are skipped as they arrive. Case folding uses byte | 32: the
// only bytes that land in a-z after setting that bit are A-Z and a-z
// themselves ('@' and '`' land on 96, '[' and '{' on 123, every
// non-ASCII byte stays above 122), so one range check both recognises
// a letter and folds it to lower case, worth folded - 87 (A=10..Z=35).
//
// The checksum moves the first four characters to the end. Instead of
// reordering anything, the head (two letters, two check digits) is kept
// as the six-digit number it expands to and the body (from the fifth
// character on) is accumulated separately. The rearranged number is
// body followed by those six digits, i.e. body * 10^6 + head, and
// 10^6 mod 97 is 27.
//
// Inside the body a digit d steps the running value r to 10r + d and a
// letter worth v steps it to 100r + v. Only r mod 97 matters and 100
// is 3 mod 97, so the letter step can be 3r + v instead: the congruence
// is preserved at every step while r grows far more slowly, and the
// mod-97 reduction below runs only every few characters.
//
// Each line is handled in phases: a fast path when the first four bytes
// are already letter-letter-digit-digit, a short head loop otherwise
// (leading spaces, short or malformed lines), then a tight body loop
// with no head checks left in it. Once a line is known invalid (bad
// character, a letter among the check digits, fewer than two leading
// letters, or a 35th character) the rest of it is skipped with a native
// search for the line feed, since nothing later in the line can change
// its answer. Non-ASCII bytes fall outside every ASCII range, so they
// fail wherever they land and force the XX prefix in the first two
// positions, where position < 2 at the line's end also covers a lone
// leading letter.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The input directory holds exactly one test file, <id>.in.
const names = readdirSync(inputDir);
let inputName = names[0];
for (let i = 0; i < names.length; i++) {
  if (names[i].endsWith('.in')) {
    inputName = names[i];
    break;
  }
}
const data = readFileSync(inputDir + '/' + inputName);

// Answers are 9 bytes ("GB VALID\n") or 11 bytes ("GB INVALID\n") and
// are written straight into this buffer. The input length covers the
// usual case; it grows if a test of mostly empty lines needs more.
let output = Buffer.allocUnsafe(data.length + 64);
let outLength = 0;

function run() {
  const length = data.length;
  let i = 0;

  while (i < length) {
    let first = 88; // 'X', until a leading letter replaces it
    let second = 88; // 'X'
    let head = 0; // first four characters as their six-digit expansion
    let body = 0; // running value of the characters from the fifth on
    let position = 0; // non-space characters seen on this line
    let invalid = false;
    let ended = false; // the line feed has been consumed

    // Fast path: the line opens with two letters and two digits and
    // no leading spaces, which is most well-formed lines.
    if (i + 4 <= length) {
      const byte0 = data[i];
      const byte1 = data[i + 1];
      const byte2 = data[i + 2];
      const byte3 = data[i + 3];
      const folded0 = byte0 | 32;
      const folded1 = byte1 | 32;
      if (
        folded0 >= 97 && folded0 <= 122 &&
        folded1 >= 97 && folded1 <= 122 &&
        byte2 >= 48 && byte2 <= 57 &&
        byte3 >= 48 && byte3 <= 57
      ) {
        first = folded0 - 32;
        second = folded1 - 32;
        head =
          ((folded0 - 87) * 100 + (folded1 - 87)) * 100 +
          (byte2 - 48) * 10 + (byte3 - 48);
        position = 4;
        i += 4;
      }
    }

    // Head: two letters then the two check digits, spaces skipped.
    // Lines that end or turn invalid here never reach the body loop.
    while (position < 4 && i < length) {
      const byte = data[i++];
      if (byte === 10) {
        ended = true;
        break;
      }
      if (byte === 32) {
        continue;
      }
      if (position < 2) {
        const folded = byte | 32;
        if (folded >= 97 && folded <= 122) {
          if (position === 0) {
            first = folded - 32;
          } else {
            second = folded - 32;
          }
          head = head * 100 + (folded - 87);
        } else {
          invalid = true;
          break;
        }
      } else if (byte >= 48 && byte <= 57) {
        head = head * 10 + (byte - 48);
      } else {
        invalid = true;
        break;
      }
      position++;
    }

    // Body: digits and letters only, spaces skipped. The 35th
    // character makes the line too long to ever be valid.
    if (!ended && !invalid && position === 4) {
      while (i < length) {
        const byte = data[i++];
        if (byte === 10) {
          ended = true;
          break;
        }
        if (byte === 32) {
          continue;
        }
        if (byte >= 48 && byte <= 57) {
          body = body * 10 + (byte - 48);
        } else {
          const folded = byte | 32;
          if (folded >= 97 && folded <= 122) {
            body = body * 3 + (folded - 87);
          } else {
            invalid = true;
            break;
          }
        }
        if (body > 970000) {
          body %= 97;
        }
        position++;
        if (position === 35) {
          invalid = true;
          break;
        }
      }
    }

    if (!ended) {
      // Invalid, or a final line with no line feed: skip whatever is
      // left of the line. The tests end every line with a line feed,
      // but a final unterminated line is answered, not dropped.
      const lineFeed = data.indexOf(10, i);
      i = lineFeed === -1 ? length : lineFeed + 1;
    }

    if (outLength + 11 > output.length) {
      const bigger = Buffer.allocUnsafe(output.length * 2 + 64);
      bigger.set(output);
      output = bigger;
    }
    if (position < 2) {
      output[outLength] = 88; // X
      output[outLength + 1] = 88; // X
    } else {
      output[outLength] = first;
      output[outLength + 1] = second;
    }
    output[outLength + 2] = 32; // space
    if (
      !invalid &&
      position >= 15 &&
      ((body % 97) * 27 + head) % 97 === 1
    ) {
      output[outLength + 3] = 86; // V
      output[outLength + 4] = 65; // A
      output[outLength + 5] = 76; // L
      output[outLength + 6] = 73; // I
      output[outLength + 7] = 68; // D
      output[outLength + 8] = 10; // line feed
      outLength += 9;
    } else {
      output[outLength + 3] = 73; // I
      output[outLength + 4] = 78; // N
      output[outLength + 5] = 86; // V
      output[outLength + 6] = 65; // A
      output[outLength + 7] = 76; // L
      output[outLength + 8] = 73; // I
      output[outLength + 9] = 68; // D
      output[outLength + 10] = 10; // line feed
      outLength += 11;
    }
  }
}

run();

const outputName = inputName.endsWith('.in')
  ? inputName.slice(0, -3) + '.out'
  : inputName + '.out';
writeFileSync(outputDir + '/' + outputName, output.subarray(0, outLength));
