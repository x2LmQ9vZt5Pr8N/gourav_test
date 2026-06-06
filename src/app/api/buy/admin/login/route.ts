import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  try {
    const { username, password, role } = await req.json();

    // In a production system, verify password against hashed database values.
    // For this deployment, we use a secure environment-based or predefined password.
    const adminPassword = process.env.ADMIN_PASSWORD || 'droppurity-admin-2026';

    if (password !== adminPassword) {
      return NextResponse.json({ success: false, error: 'Invalid admin credentials' }, { status: 401 });
    }

    const jwtSecret = process.env.JWT_SECRET || 'Droppurity_JWT_2026_!9Kx@7PqLm#A81dXzTbThjvad%53';
    const targetRole = role || 'super_admin';

    const header = { alg: 'HS256', typ: 'JWT' };
    const payload = {
      username: username || 'admin',
      role: targetRole,
      exp: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
    };

    const headerBase64 = Buffer.from(JSON.stringify(header))
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    const payloadBase64 = Buffer.from(JSON.stringify(payload))
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    const signature = crypto
      .createHmac('sha256', jwtSecret)
      .update(`${headerBase64}.${payloadBase64}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    const token = `${headerBase64}.${payloadBase64}.${signature}`;

    return NextResponse.json({
      success: true,
      token,
      user: {
        username: payload.username,
        role: payload.role
      }
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
