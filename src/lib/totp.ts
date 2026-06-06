import crypto from 'crypto';

/**
 * Standard Base32 character set map
 */
const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Convert a Base32 string (Google Authenticator style secret) into a hex string.
 * This is a standalone, pure JS implementation to maintain zero-dependencies.
 */
export function base32ToHex(base32: string): string {
  const cleanBase32 = base32.replace(/=+$/, '').replace(/\s/g, '').toUpperCase();
  let bits = '';
  let hex = '';

  for (let i = 0; i < cleanBase32.length; i++) {
    const val = BASE32_CHARS.indexOf(cleanBase32.charAt(i));
    if (val === -1) {
      throw new Error(`Invalid Base32 character: ${cleanBase32.charAt(i)}`);
    }
    bits += val.toString(2).padStart(5, '0');
  }

  for (let i = 0; i + 4 <= bits.length; i += 4) {
    const chunk = bits.substring(i, i + 4);
    hex += parseInt(chunk, 2).toString(16);
  }

  return hex;
}

/**
 * Validates a Time-based One-time Password (TOTP) token against a base32 encoded secret.
 * Defaults to a 30-second step size and tolerates 1 step of clock drift (backwards/forwards).
 * 
 * @param token The 6-digit TOTP code to verify
 * @param secret The Base32-encoded secret key
 * @param driftSteps Number of 30s steps to allow as clock drift grace window (default: 1)
 */
export function verifyTOTP(token: string, secret: string, driftSteps: number = 1): boolean {
  try {
    const cleanToken = token.trim();
    if (!/^\d{6}$/.test(cleanToken)) {
      return false; // Token must be exactly 6 digits
    }

    const keyHex = base32ToHex(secret);
    const key = Buffer.from(keyHex, 'hex');

    const epoch = Math.round(Date.now() / 1000);
    const currentStep = Math.floor(epoch / 30);

    // Scan the allowed drift window
    for (let i = -driftSteps; i <= driftSteps; i++) {
      const step = currentStep + i;

      // Pack the time step value into an 8-byte buffer
      const buffer = Buffer.alloc(8);
      buffer.writeUInt32BE(0, 0);
      buffer.writeUInt32BE(step, 4);

      // Compute standard HMAC-SHA1
      const hmac = crypto.createHmac('sha1', key).update(buffer).digest();

      // Dynamic Truncation
      const offset = hmac[hmac.length - 1] & 0xf;
      const code =
        ((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff);

      const computedToken = (code % 1000000).toString().padStart(6, '0');

      if (computedToken === cleanToken) {
        return true; // Match found!
      }
    }

    return false;
  } catch (error) {
    console.error('TOTP Validation Exception:', error);
    return false;
  }
}

/**
 * Helper to generate a dynamic setup QR code URL that can be added to Google Authenticator
 * 
 * @param username The identifier for the user (e.g., admin email)
 * @param secret The Base32-encoded secret key
 * @param issuer The brand/company identifier
 */
export function getTOTPAuthUrl(username: string, secret: string, issuer: string = 'Droppurity'): string {
  const cleanSecret = secret.replace(/\s/g, '').toUpperCase();
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(username)}?secret=${cleanSecret}&issuer=${encodeURIComponent(issuer)}`;
}
