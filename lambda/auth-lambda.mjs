/**
 * AWS Lambda - Authentication & Authorization Service (ES Module)
 * Brand: Drop Technologies Private Limited
 * Path: lambda/auth-lambda.mjs
 * 
 * Standalone, zero external dependency script. Uses AWS SDK v3 to manage administrative JWT
 * sessions, customer OTP signups, secure WhatsApp OTP delivery, and Google OAuth handshakes.
 */

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, GetCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";
import crypto from 'crypto';
import https from 'https';

// Cached DynamoDB Clients
const region = process.env.AWS_REGION || 'ap-south-1';
const ddbClient = new DynamoDBClient({ region });
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions: {
    convertEmptyValues: true,
    removeUndefinedValues: true,
    convertClassInstanceToMap: true,
  },
  unmarshallOptions: {
    wrapNumbers: false,
  },
});

// Native promise helper for HTTPS calls
function makeRequest(url, method, headers, postData = null) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || 443,
      path: parsedUrl.pathname + parsedUrl.search,
      method: method,
      headers: headers,
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: JSON.parse(body),
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: body,
          });
        }
      });
    });

    req.on('error', (e) => reject(e));

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

// Shared JWT base64url encoding utility
function base64url(source) {
  let encoded = Buffer.from(source).toString('base64');
  encoded = encoded.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return encoded;
}

// Generate secure HS256 JWT
function signToken(payload, secret) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const headerStr = base64url(JSON.stringify(header));
  const payloadStr = base64url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${headerStr}.${payloadStr}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${headerStr}.${payloadStr}.${signature}`;
}

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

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

function verifyTOTP(token, secret, driftSteps = 1) {
  try {
    const cleanToken = token.trim();
    if (!/^\d{6}$/.test(cleanToken)) return false;

    const keyHex = base32ToHex(secret);
    const key = Buffer.from(keyHex, 'hex');

    const epoch = Math.round(Date.now() / 1000);
    const currentStep = Math.floor(epoch / 30);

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
      if (computedToken === cleanToken) return true;
    }
    return false;
  } catch (error) {
    return false;
  }
}

// Verify JWT structure and signatures
export function verifyToken(token, secret) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerStr, payloadStr, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${headerStr}.${payloadStr}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    if (signature !== expectedSignature) return null;
    
    const payload = JSON.parse(Buffer.from(payloadStr, 'base64').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) {
      return null; // Token has expired
    }
    return payload;
  } catch (err) {
    return null;
  }
}

export const handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Allow-Methods': 'OPTIONS,POST',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Preflight options verified' }),
    };
  }

  try {
    const tableName = process.env.DYNAMODB_ORDERS_TABLE || 'droppurity-orders';
    const jwtSecret = process.env.JWT_SECRET || 'droppurity-jwt-secret-dummy-key';

    // Parse Body
    let body = null;
    if (event.body) {
      try {
        body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      } catch (e) {
        body = event.body;
      }
    }

    const path = event.path || event.requestContext?.http?.path || '';
    let action = (body && typeof body === 'object' && body.action) || null;

    // Resolve action based on route path if missing in body
    if (!action) {
      if (path.includes('/otp/send')) {
        action = 'otp-send';
      } else if (path.includes('/otp/verify')) {
        action = 'otp-verify';
      } else if (path.includes('/google')) {
        action = 'google-login';
      } else if (path.includes('/refresh')) {
        action = 'refresh-token';
      }
    }

    if (!action) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ success: false, error: 'Missing action parameter or path route match' }),
      };
    }



    // ============================================
    // ACTION: Generate and Send WhatsApp OTP
    // ============================================
    if (action === 'otp-send') {
      const { phone } = body || {};
      if (!phone) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Phone number parameter required' }),
        };
      }

      // Generate secure 6-digit numeric code
      const otpCode = crypto.randomInt(100000, 999999).toString();
      const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');
      const expiresAt = Math.floor(Date.now() / 1000) + 300; // 5 mins TTL

      // Save to DynamoDB Single Table under prefix OTP#<phone>
      const otpKey = `OTP#${phone}`;
      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: {
            orderId: otpKey, // Using orderId column as partition key
            phone,
            otpHash,
            expiresAt,
            createdAt: new Date().toISOString()
          }
        })
      );

      // WhatsApp Cloud API Handshake
      let whatsappSent = false;
      const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const systemToken = process.env.WHATSAPP_SYSTEM_USER_ACCESS_TOKEN;

      if (phoneId && systemToken) {
        try {
          const waUrl = `https://graph.facebook.com/v19.0/${phoneId}/messages`;
          const waHeaders = {
            'Authorization': `Bearer ${systemToken}`,
            'Content-Type': 'application/json'
          };
          const waPayload = {
            messaging_product: "whatsapp",
            to: phone,
            type: "template",
            template: {
              name: "droppurity_otp_verification",
              language: { code: "en_US" },
              components: [
                {
                  type: "body",
                  parameters: [
                    { type: "text", text: otpCode }
                  ]
                }
              ]
            }
          };

          const response = await makeRequest(waUrl, 'POST', waHeaders, waPayload);
          if (response.statusCode === 200) {
            whatsappSent = true;
          } else {
            console.error('WhatsApp API response error details:', response.data);
          }
        } catch (e) {
          console.error('WhatsApp API HTTPS call failed:', e);
        }
      } else {
        console.log(`[SANDBOX SMS / SMS OTP LOG]: OTP for ${phone} is: ${otpCode}`);
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          message: 'OTP dispatch triggered successfully',
          sandboxMode: !(phoneId && systemToken),
          // For local client sandbox testing, return OTP in payload if no Whatsapp System Token is present
          otpCode: !(phoneId && systemToken) ? otpCode : undefined
        }),
      };
    }

    // ============================================
    // ACTION: Verify OTP & Issue Tokens
    // ============================================
    if (action === 'otp-verify') {
      const { phone, otp } = body || {};
      if (!phone || !otp) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Phone and OTP credentials required' }),
        };
      }

      const otpKey = `OTP#${phone}`;
      const ddbOtp = await ddbDocClient.send(
        new GetCommand({
          TableName: tableName,
          Key: { orderId: otpKey }
        })
      );

      if (!ddbOtp.Item) {
        return {
          statusCode: 401,
          headers,
          body: JSON.stringify({ success: false, error: 'OTP session expired or does not exist' }),
        };
      }

      // Check Expiration
      if (ddbOtp.Item.expiresAt && Math.floor(Date.now() / 1000) > ddbOtp.Item.expiresAt) {
        await ddbDocClient.send(new DeleteCommand({ TableName: tableName, Key: { orderId: otpKey } }));
        return {
          statusCode: 401,
          headers,
          body: JSON.stringify({ success: false, error: 'OTP code has expired' }),
        };
      }

      const inputHash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
      if (inputHash !== ddbOtp.Item.otpHash) {
        return {
          statusCode: 401,
          headers,
          body: JSON.stringify({ success: false, error: 'Invalid verification OTP code' }),
        };
      }

      // Successful verification! Delete verification code
      await ddbDocClient.send(new DeleteCommand({ TableName: tableName, Key: { orderId: otpKey } }));

      // Create / Update User record inside DynamoDB Single-Table format
      const userKey = `USER#${phone}`;
      const userProfile = {
        orderId: userKey,
        phone,
        role: 'customer',
        updatedAt: new Date().toISOString()
      };

      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: userProfile
        })
      );

      // Generate Access Token (15 mins) & Refresh Token (30 days)
      const accessTokenPayload = {
        sub: phone,
        role: 'customer',
        iss: 'api.droppurity.in',
        exp: Date.now() + 15 * 60 * 1000 // 15 minutes
      };
      const accessToken = signToken(accessTokenPayload, jwtSecret);

      const refreshToken = crypto.randomBytes(40).toString('hex');
      const refreshTokenKey = `REFRESH#${refreshToken}`;
      const refreshExpiry = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days

      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: {
            orderId: refreshTokenKey,
            sub: phone,
            expiresAt: refreshExpiry,
            createdAt: new Date().toISOString()
          }
        })
      );

      // Secure HTTP Cookie Generation Header
      const cookieHeader = `refreshToken=${refreshToken}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${30 * 24 * 60 * 60}`;

      return {
        statusCode: 200,
        headers: {
          ...headers,
          'Set-Cookie': cookieHeader
        },
        body: JSON.stringify({
          success: true,
          accessToken,
          refreshToken, // Injected for mobile flow fallbacks
          expiresAt: accessTokenPayload.exp
        }),
      };
    }

    // ============================================
    // ACTION: Google OAuth Authentication
    // ============================================
    if (action === 'google-login') {
      const { idToken } = body || {};
      if (!idToken) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Google OAuth idToken required' }),
        };
      }

      // Contact Google OAuth verification APIs natively
      const googleUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`;
      const googleResponse = await makeRequest(googleUrl, 'GET', {});

      if (googleResponse.statusCode !== 200 || !googleResponse.data.email) {
        return {
          statusCode: 401,
          headers,
          body: JSON.stringify({ success: false, error: 'Failed to verify Google token integrity', details: googleResponse.data }),
        };
      }

      const { email, name, picture, sub } = googleResponse.data;

      // Create / Update User record inside DynamoDB Single-Table format
      const userKey = `USER#${email}`;
      const userProfile = {
        orderId: userKey,
        email,
        name,
        picture,
        googleSub: sub,
        role: 'customer',
        updatedAt: new Date().toISOString()
      };

      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: userProfile
        })
      );

      // Generate Access Token (15 mins) & Refresh Token (30 days)
      const accessTokenPayload = {
        sub: email,
        name,
        role: 'customer',
        iss: 'api.droppurity.in',
        exp: Date.now() + 15 * 60 * 1000 // 15 mins
      };
      const accessToken = signToken(accessTokenPayload, jwtSecret);

      const refreshToken = crypto.randomBytes(40).toString('hex');
      const refreshTokenKey = `REFRESH#${refreshToken}`;
      const refreshExpiry = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days

      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: {
            orderId: refreshTokenKey,
            sub: email,
            expiresAt: refreshExpiry,
            createdAt: new Date().toISOString()
          }
        })
      );

      const cookieHeader = `refreshToken=${refreshToken}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${30 * 24 * 60 * 60}`;

      return {
        statusCode: 200,
        headers: {
          ...headers,
          'Set-Cookie': cookieHeader
        },
        body: JSON.stringify({
          success: true,
          accessToken,
          refreshToken,
          expiresAt: accessTokenPayload.exp,
          user: { name, email, picture }
        }),
      };
    }

    // ============================================
    // ACTION: Refresh Expired Access Token
    // ============================================
    if (action === 'refresh-token') {
      let refreshToken = body?.refreshToken;

      // Extract from cookies if missing in body
      if (!refreshToken && event.headers) {
        const cookieHeader = event.headers.cookie || event.headers.Cookie || '';
        const match = cookieHeader.match(/refreshToken=([^;]+)/);
        if (match) {
          refreshToken = match[1];
        }
      }

      if (!refreshToken) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'refreshToken parameters are missing' }),
        };
      }

      const refreshTokenKey = `REFRESH#${refreshToken}`;
      const ddbResponse = await ddbDocClient.send(
        new GetCommand({
          TableName: tableName,
          Key: { orderId: refreshTokenKey }
        })
      );

      if (!ddbResponse.Item) {
        return {
          statusCode: 401,
          headers,
          body: JSON.stringify({ success: false, error: 'Invalid or revoked refresh token session' }),
        };
      }

      if (ddbResponse.Item.expiresAt && Date.now() > ddbResponse.Item.expiresAt) {
        await ddbDocClient.send(new DeleteCommand({ TableName: tableName, Key: { orderId: refreshTokenKey } }));
        return {
          statusCode: 401,
          headers,
          body: JSON.stringify({ success: false, error: 'Refresh token session has expired' }),
        };
      }

      // Generate fresh access token (15 mins)
      const accessTokenPayload = {
        sub: ddbResponse.Item.sub,
        role: 'customer',
        iss: 'api.droppurity.in',
        exp: Date.now() + 15 * 60 * 1000 // 15 mins
      };
      const accessToken = signToken(accessTokenPayload, jwtSecret);

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          accessToken,
          expiresAt: accessTokenPayload.exp
        }),
      };
    }

    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ success: false, error: 'Invalid auth request action' }),
    };

  } catch (err) {
    console.error('Auth Lambda Error:', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, error: err.message || 'Auth internal error occurred' }),
    };
  }
};
