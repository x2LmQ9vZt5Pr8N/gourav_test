const crypto = require('crypto');

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const secret = '2FSC7TXVNT42JGV5';
const codeToVerify = '715272';

function base32ToHex(base32) {
  const cleanBase32 = base32.replace(/=+$/, '').replace(/\s/g, '').toUpperCase();
  let bits = '';
  let hex = '';
  for (let i = 0; i < cleanBase32.length; i++) {
    const val = BASE32_CHARS.indexOf(cleanBase32.charAt(i));
    if (val === -1) throw new Error('Invalid Base32 character');
    bits += val.toString(2).padStart(5, '0');
  }
  for (let i = 0; i + 4 <= bits.length; i += 4) {
    const chunk = bits.substring(i, i + 4);
    hex += parseInt(chunk, 2).toString(16);
  }
  return hex;
}

function verifyTOTP(token, secret, driftSteps = 5) {
  try {
    const cleanToken = token.trim();
    if (!/^\d{6}$/.test(cleanToken)) return false;

    const keyHex = base32ToHex(secret);
    const key = Buffer.from(keyHex, 'hex');

    const epoch = Math.round(Date.now() / 1000);
    const currentStep = Math.floor(epoch / 30);

    console.log(`Current Time (Epoch): ${epoch}`);
    console.log(`Current Step: ${currentStep}`);
    console.log(`Verifying Code: ${cleanToken} against Secret: ${secret}\n`);

    for (let i = -driftSteps; i <= driftSteps; i++) {
      const step = currentStep + i;
      const buffer = Buffer.alloc(8);
      buffer.writeUInt32BE(0, 0);
      buffer.writeUInt32BE(step, 4);

      const hmac = crypto.createHmac('sha1', key).update(buffer).digest();
      const offset = hmac[hmac.length - 1] & 0xf;
      const code =
        ((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff);

      const computedToken = (code % 1000000).toString().padStart(6, '0');
      const timeDiffSeconds = i * 30;
      console.log(`Step ${step} (Time Offset: ${timeDiffSeconds}s): Generated Code: ${computedToken} -> ${computedToken === cleanToken ? '✅ MATCH!' : '❌'}`);
      if (computedToken === cleanToken) return true;
    }
    return false;
  } catch (error) {
    console.error('Verification Error:', error.message);
    return false;
  }
}

const result = verifyTOTP(codeToVerify, secret);
console.log(`\nFinal Verification Result: ${result ? '✅ SUCCESS' : '❌ FAILED'}`);
