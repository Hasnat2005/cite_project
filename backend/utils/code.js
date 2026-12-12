const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous 0/O/1/I

function generateVerificationCode(length = 8) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function maskName(name) {
  if (!name) return '';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  return parts.map(p => p.length <= 1 ? p[0] + '*' : p[0] + '*'.repeat(Math.min(p.length - 1, 4))).join(' ');
}

module.exports = { generateVerificationCode, maskName };
