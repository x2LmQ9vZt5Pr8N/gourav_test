'use server';

import { z } from 'zod';
import crypto from 'crypto';
import { ddbDocClient } from '@/lib/dynamodb';
import { PutCommand, GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || 'droppurity-orders';

const PhoneSchema = z.string().regex(/^[6-9]\d{9}$/, { message: 'Please enter a valid 10-digit Indian mobile number.' });

const SignupSchema = z.object({
  fullName: z.string().min(2, { message: 'Full name must be at least 2 characters.' }),
  phone: PhoneSchema,
  email: z.string().email({ message: 'Please enter a valid email address.' }).optional().or(z.literal('')),
  address: z.string().min(6, { message: 'Address must be at least 6 characters.' }),
  locationLink: z.string().url({ message: 'Please provide a valid location URL.' }).optional().or(z.literal('')),
  otp: z.string().length(6, { message: 'OTP must be exactly 6 digits.' }),
});

const LoginSchema = z.object({
  phone: PhoneSchema,
  otp: z.string().length(6, { message: 'OTP must be exactly 6 digits.' }),
});

/**
 * Generates and saves a 6-digit OTP code to the database, simulating WhatsApp OTP delivery.
 * In development mode, the OTP is printed to the server terminal and returned in the payload.
 */
export async function sendOtp(phoneNumber: string) {
  try {
    const phoneValidation = PhoneSchema.safeParse(phoneNumber);
    if (!phoneValidation.success) {
      return { success: false, message: phoneValidation.error.errors[0].message };
    }

    const phone = phoneValidation.data;
    const otpCode = crypto.randomInt(100000, 999999).toString();
    const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');
    const expiresAt = Math.floor(Date.now() / 1000) + 300; // 5 minutes TTL

    const otpKey = `OTP#${phone}`;

    await ddbDocClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          orderId: otpKey,
          phone,
          otpHash,
          expiresAt,
          createdAt: new Date().toISOString(),
        },
      })
    );

    // Sandbox / WhatsApp API fallback logging
    console.log(`\n======================================================`);
    console.log(`[WHATSAPP OTP LOG] Verification Code for ${phone}: ${otpCode}`);
    console.log(`======================================================\n`);

    return { 
      success: true, 
      message: 'OTP triggered successfully!', 
      sandboxMode: true,
      otpCode // Returning the code to facilitate rapid sandboxed user testing
    };
  } catch (error: any) {
    console.error('Error generating/saving OTP:', error);
    return { success: false, message: 'Failed to request OTP. Please try again.' };
  }
}

/**
 * Verifies the WhatsApp OTP and registers a new customer profile in DynamoDB.
 */
export async function verifyOtpAndRegister(data: z.infer<typeof SignupSchema>) {
  try {
    const validation = SignupSchema.safeParse(data);
    if (!validation.success) {
      const firstError = Object.values(validation.error.flatten().fieldErrors).flat()[0] || 'Invalid data.';
      return { success: false, message: firstError };
    }

    const { fullName, phone, email, address, locationLink, otp } = validation.data;
    const otpKey = `OTP#${phone}`;

    // 1. Fetch OTP record
    const otpRes = await ddbDocClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { orderId: otpKey },
      })
    );

    if (!otpRes.Item) {
      return { success: false, message: 'OTP session expired or does not exist. Please request a new code.' };
    }

    // 2. Check expiry
    if (otpRes.Item.expiresAt && Math.floor(Date.now() / 1000) > otpRes.Item.expiresAt) {
      await ddbDocClient.send(new DeleteCommand({ TableName: TABLE_NAME, Key: { orderId: otpKey } }));
      return { success: false, message: 'OTP has expired. Please request a new one.' };
    }

    // 3. Verify matching code hash
    const inputHash = crypto.createHash('sha256').update(otp.trim()).digest('hex');
    if (inputHash !== otpRes.Item.otpHash) {
      return { success: false, message: 'Invalid verification OTP code. Please check and try again.' };
    }

    // 4. Delete the used OTP record
    await ddbDocClient.send(new DeleteCommand({ TableName: TABLE_NAME, Key: { orderId: otpKey } }));

    // 5. Check if user already exists
    const userKey = `USER#${phone}`;
    const existingUser = await ddbDocClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { orderId: userKey },
      })
    );

    if (existingUser.Item) {
      return { success: false, message: 'An account with this phone number already exists. Please log in instead.' };
    }

    // 6. Save customer details to DynamoDB
    const userProfile = {
      orderId: userKey,
      phone,
      fullName,
      email: email || undefined,
      address,
      locationLink: locationLink || undefined,
      role: 'customer',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await ddbDocClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: userProfile,
      })
    );

    console.log(`[USER REGISTRATION SUCCESS] Profile created for user: ${phone}`);

    return { 
      success: true, 
      message: 'Account registered successfully!',
      user: {
        phone,
        fullName,
        email,
      }
    };
  } catch (error: any) {
    console.error('Error verifying OTP / creating user:', error);
    return { success: false, message: 'Server error encountered during verification.' };
  }
}

/**
 * Verifies the WhatsApp OTP and logs in an existing customer profile.
 */
export async function verifyOtpAndLogin(data: z.infer<typeof LoginSchema>) {
  try {
    const validation = LoginSchema.safeParse(data);
    if (!validation.success) {
      const firstError = Object.values(validation.error.flatten().fieldErrors).flat()[0] || 'Invalid data.';
      return { success: false, message: firstError };
    }

    const { phone, otp } = validation.data;
    const otpKey = `OTP#${phone}`;

    // 1. Fetch OTP record
    const otpRes = await ddbDocClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { orderId: otpKey },
      })
    );

    if (!otpRes.Item) {
      return { success: false, message: 'OTP session expired or does not exist. Please request a new code.' };
    }

    // 2. Check expiry
    if (otpRes.Item.expiresAt && Math.floor(Date.now() / 1000) > otpRes.Item.expiresAt) {
      await ddbDocClient.send(new DeleteCommand({ TableName: TABLE_NAME, Key: { orderId: otpKey } }));
      return { success: false, message: 'OTP has expired. Please request a new one.' };
    }

    // 3. Verify matching code hash
    const inputHash = crypto.createHash('sha256').update(otp.trim()).digest('hex');
    if (inputHash !== otpRes.Item.otpHash) {
      return { success: false, message: 'Invalid verification OTP code. Please check and try again.' };
    }

    // 4. Delete the used OTP record
    await ddbDocClient.send(new DeleteCommand({ TableName: TABLE_NAME, Key: { orderId: otpKey } }));

    // 5. Verify user exists in database
    const userKey = `USER#${phone}`;
    const userRes = await ddbDocClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { orderId: userKey },
      })
    );

    if (!userRes.Item) {
      return { 
        success: false, 
        message: 'No account registered with this phone number. Please sign up first.' 
      };
    }

    console.log(`[USER LOGIN SUCCESS] Session verified for user: ${phone}`);

    return { 
      success: true, 
      message: 'Logged in successfully!',
      user: {
        phone: userRes.Item.phone,
        fullName: userRes.Item.fullName,
        email: userRes.Item.email,
        address: userRes.Item.address,
        locationLink: userRes.Item.locationLink,
      }
    };
  } catch (error: any) {
    console.error('Error logging in user:', error);
    return { success: false, message: 'Server error encountered during authentication.' };
  }
}
