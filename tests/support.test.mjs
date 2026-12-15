// js/support.js: the VietQR payload (EMVCo fields, CRC) built for the Support page's QR code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../site/js/support.js', import.meta.url), 'utf8'), ctx);
const { vietqr, crc16 } = ctx;
const BANK = { bin: '970407', account: '19077917879013', mcc: '6011', name: 'TCB', city: 'Hanoi' };

// Read EMVCo ID-length-value fields back into an object (nested where given).
const fields = s => { const out = []; for (let i = 0; i < s.length;) { const n = +s.slice(i + 2, i + 4); out.push([s.slice(i, i + 2), s.slice(i + 4, i + 4 + n)]); i += 4 + n; } return out; };
const parse = s => Object.fromEntries(fields(s));

test('with no amount, the code is the bank app\'s own static VietQR', () => {
  const bank = '00020101021138580010A000000727012800069704070114190779178790130208QRIBFTTA5204601153037045802VN5903TCB6005Hanoi6304c285';
  assert.equal(vietqr(BANK), bank.slice(0, -4) + bank.slice(-4).toUpperCase());
  assert.equal(crc16('123456789'), '29B1'); // CRC-16/CCITT-FALSE check value
});

test('an amount and a note stay a static code (amount editable in the app), with fields 54 and 62/08', () => {
  const s = vietqr({ ...BANK, amount: 50000, note: 'Ung ho MakerLens' });
  const f = parse(s);
  assert.equal(f['01'], '11');
  assert.equal(f['54'], '50000');
  assert.equal(parse(f['62'])['08'], 'Ung ho MakerLens');
  assert.equal(parse(parse(f['38'])['01'])['01'], BANK.account);
  assert.equal(f['63'], crc16(s.slice(0, -4)));
  assert.deepEqual(fields(s).map(x => x[0]), ['00', '01', '38', '52', '53', '54', '58', '59', '60', '62', '63']);
});
