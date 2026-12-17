// Fastest Top-10 Word Frequency Sprint in Node.
// Reads /input/<id>.in -> /output/<id>.out (or stdin -> stdout when
// there are no .in files, as in the public sample). Standard library
// only, one synchronous pass over the raw bytes.
//
// Why it is fast:
//  * No decoding, no split, no regex, and no string is allocated per
//    token. A word is folded while scanning into a base-27 key
//    (letters are digits 1..26 via `byte & 31`, which also folds
//    A-Z onto a-z). For words up to 6 letters that key is unique;
//    letters 7..12 are packed the same way at token end, so words
//    up to 12 letters are identified exactly by two integers.
//    Longer words additionally verify the tail bytes.
//  * Counts live in an open-addressing hash table over typed
//    arrays (linear probing, grows at 70% load), so a repeat token
//    costs one probe and an integer compare instead of a Map
//    lookup on a freshly allocated string.
//  * The top 10 are selected by insertion against the current
//    10th place, never by sorting the whole vocabulary.
// Ordering: count descending, then word lexicographically ascending.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

function topTen(buf) {
  // Small inputs start with a small table (less zeroing); the table
  // doubles at 70% load, so huge streams still probe sparsely.
  let capacity = buf.length < 1048576 ? 4096 : 32768;
  let mask = capacity - 1;
  let distinct = 0;
  let keyA = new Int32Array(capacity); // base-27 pack, letters 1..6 / hash
  let keyB = new Int32Array(capacity); // base-27 pack, letters 7..12
  let offset = new Int32Array(capacity);
  let length = new Int32Array(capacity);
  let count = new Int32Array(capacity);

  const slotOf = (key) => {
    let x = key ^ (key >>> 16);
    x = Math.imul(x, 2246822519);
    return (x ^ (x >>> 13)) & mask;
  };

  const grow = () => {
    const oldA = keyA, oldB = keyB, oldO = offset, oldL = length, oldC = count;
    capacity *= 2;
    mask = capacity - 1;
    keyA = new Int32Array(capacity);
    keyB = new Int32Array(capacity);
    offset = new Int32Array(capacity);
    length = new Int32Array(capacity);
    count = new Int32Array(capacity);
    for (let i = 0; i < oldC.length; i++) {
      if (!oldC[i]) continue;
      let s = slotOf(oldA[i]);
      while (count[s]) s = (s + 1) & mask;
      keyA[s] = oldA[i];
      keyB[s] = oldB[i];
      offset[s] = oldO[i];
      length[s] = oldL[i];
      count[s] = oldC[i];
    }
  };

  const addWord = (begin, end, key) => {
    const len = end - begin;
    let tail = 0;
    if (len > 6) {
      const stop = begin + (len < 12 ? len : 12);
      for (let k = begin + 6; k < stop; k++) tail = tail * 27 + (buf[k] & 31);
    }
    let s = slotOf(key);
    for (;;) {
      if (!count[s]) {
        keyA[s] = key;
        keyB[s] = tail;
        offset[s] = begin;
        length[s] = len;
        count[s] = 1;
        if (++distinct * 10 > capacity * 7) grow();
        return;
      }
      if (keyA[s] === key && length[s] === len && keyB[s] === tail) {
        if (len <= 12) {
          count[s]++;
          return;
        }
        const other = offset[s];
        let same = true;
        for (let k = 12; k < len; k++) {
          if ((buf[other + k] | 32) !== (buf[begin + k] | 32)) {
            same = false;
            break;
          }
        }
        if (same) {
          count[s]++;
          return;
        }
      }
      s = (s + 1) & mask;
    }
  };

  let begin = -1;
  let key = 0;
  const size = buf.length;
  for (let i = 0; i < size; i++) {
    const byte = buf[i];
    if ((((byte | 32) - 97) >>> 0) < 26) {
      if (begin < 0) {
        begin = i;
        key = byte & 31;
      } else {
        key = (Math.imul(key, 27) + (byte & 31)) | 0;
      }
    } else if (begin >= 0) {
      addWord(begin, i, key);
      begin = -1;
    }
  }
  if (begin >= 0) addWord(begin, size, key);

  // Top-10 by insertion: count desc, then word asc (case-folded).
  const topOffset = new Int32Array(10);
  const topLength = new Int32Array(10);
  const topCount = new Int32Array(10);
  let topSize = 0;
  const wordBefore = (o1, l1, o2, l2) => {
    const shared = l1 < l2 ? l1 : l2;
    for (let k = 0; k < shared; k++) {
      const a = buf[o1 + k] | 32;
      const b = buf[o2 + k] | 32;
      if (a !== b) return a < b;
    }
    return l1 < l2;
  };
  for (let i = 0; i < capacity; i++) {
    const c = count[i];
    if (!c) continue;
    const o = offset[i];
    const l = length[i];
    if (topSize === 10) {
      if (c < topCount[9]) continue;
      if (c === topCount[9] && !wordBefore(o, l, topOffset[9], topLength[9])) continue;
    }
    let place = topSize < 10 ? topSize : 9;
    while (place > 0) {
      const above = topCount[place - 1];
      if (above > c) break;
      if (above === c && wordBefore(topOffset[place - 1], topLength[place - 1], o, l)) break;
      if (place < 10) {
        topOffset[place] = topOffset[place - 1];
        topLength[place] = topLength[place - 1];
        topCount[place] = above;
      }
      place--;
    }
    topOffset[place] = o;
    topLength[place] = l;
    topCount[place] = c;
    if (topSize < 10) topSize++;
  }

  let out = '';
  for (let i = 0; i < topSize; i++) {
    const word = buf.toString('latin1', topOffset[i], topOffset[i] + topLength[i]);
    out += word.toLowerCase() + ' ' + topCount[i] + '\n';
  }
  return out;
}

let inputs = [];
try {
  inputs = readdirSync('/input').filter((name) => name.endsWith('.in'));
} catch {
  inputs = [];
}
if (inputs.length) {
  mkdirSync('/output', { recursive: true });
  for (const name of inputs) {
    const result = topTen(readFileSync('/input/' + name));
    writeFileSync('/output/' + name.slice(0, -3) + '.out', result);
  }
} else if (process.argv[2]) {
  const result = topTen(readFileSync(process.argv[2]));
  if (process.argv[3]) writeFileSync(process.argv[3], result);
  else process.stdout.write(result);
} else {
  process.stdout.write(topTen(readFileSync(0)));
}
