'use server';

import { z } from 'zod';
import { ddbDocClient } from '@/lib/dynamodb';
import { PutCommand, GetCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';

const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || 'droppurity-orders';

const ProfileUpdateSchema = z.object({
  phone: z.string().regex(/^[6-9]\d{9}$/, { message: 'Invalid phone format.' }),
  fullName: z.string().min(2, { message: 'Name must be at least 2 characters.' }),
  email: z.string().email({ message: 'Invalid email.' }).optional().or(z.literal('')),
  address: z.string().min(6, { message: 'Address must be at least 6 characters.' }),
  locationLink: z.string().url().optional().or(z.literal('')),
});

/**
 * Retrieves the profile of a registered user based on their phone number.
 */
export async function getUserProfile(phone: string) {
  try {
    const userKey = `USER#${phone}`;
    const res = await ddbDocClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { orderId: userKey },
      })
    );

    if (res.Item) {
      return { success: true, user: res.Item };
    }
    return { success: false, message: 'User profile not found.' };
  } catch (error: any) {
    console.error('Error fetching user profile:', error);
    return { success: false, message: 'Failed to retrieve profile data.' };
  }
}

/**
 * Updates user profile details inside DynamoDB.
 */
export async function updateUserProfile(data: z.infer<typeof ProfileUpdateSchema>) {
  try {
    const validation = ProfileUpdateSchema.safeParse(data);
    if (!validation.success) {
      const firstError = Object.values(validation.error.flatten().fieldErrors).flat()[0] || 'Invalid profile data.';
      return { success: false, message: firstError };
    }

    const { phone, fullName, email, address, locationLink } = validation.data;
    const userKey = `USER#${phone}`;

    // 1. Fetch current profile to retain original timestamps
    const currentRes = await ddbDocClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { orderId: userKey },
      })
    );

    const updatedProfile = {
      ...currentRes.Item,
      orderId: userKey,
      phone,
      fullName,
      email: email || undefined,
      address,
      locationLink: locationLink || undefined,
      role: 'customer',
      updatedAt: new Date().toISOString(),
      createdAt: currentRes.Item?.createdAt || new Date().toISOString(),
    };

    await ddbDocClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: updatedProfile,
      })
    );

    console.log(`[PROFILE UPDATE SUCCESS] User details updated for: ${phone}`);

    return { 
      success: true, 
      message: 'Profile updated successfully!', 
      user: {
        phone,
        fullName,
        email,
        address,
        locationLink
      }
    };
  } catch (error: any) {
    console.error('Error updating user profile:', error);
    return { success: false, message: 'Failed to save profile changes.' };
  }
}

/**
 * Retrieves the order history for a specific customer.
 * Uses Scan Command with FilterExpression mapping the customer's phone.
 */
export async function getUserOrders(phone: string) {
  try {
    if (!phone) {
      return { success: false, message: 'Phone number parameter required.' };
    }

    console.log(`Scanning orders for customer phone: ${phone}`);

    const res = await ddbDocClient.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: 'phone = :phone',
        ExpressionAttributeValues: {
          ':phone': phone,
        },
      })
    );

    const orders = (res.Items || []).map(item => {
      // Establish simulated tracking states for high fidelity design presentation
      let trackingStatus = 'confirmed';
      let trackingMilestones = [
        { label: 'Order Placed', time: item.createdAt, done: true },
        { label: 'Quality Verification', time: null, done: false },
        { label: 'Dispatched', time: null, done: false },
        { label: 'Out for Installation', time: null, done: false },
        { label: 'Completed', time: null, done: false },
      ];

      const status = item.paymentStatus || 'PENDING';
      const createdDate = new Date(item.createdAt);

      if (status === 'PAID' || status === 'PARTIAL_PAID' || status === 'COD_CONFIRMED') {
        trackingStatus = 'processing';
        trackingMilestones[0].done = true;
        trackingMilestones[1].done = true;
        // set simulated timestamps
        const midTime = new Date(createdDate.getTime() + 4 * 60 * 60 * 1000); // +4hrs
        trackingMilestones[1].time = midTime.toISOString();
      }

      // Check dates to transition to shipped / completed
      const ageInDays = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
      if (ageInDays > 1 && (status === 'PAID' || status === 'COD_CONFIRMED')) {
        trackingStatus = 'shipped';
        trackingMilestones[2].done = true;
        trackingMilestones[2].time = new Date(createdDate.getTime() + 18 * 60 * 60 * 1000).toISOString();
      }
      
      if (ageInDays > 2 && (status === 'PAID' || status === 'COD_CONFIRMED')) {
        trackingStatus = 'delivered';
        trackingMilestones[3].done = true;
        trackingMilestones[3].time = new Date(createdDate.getTime() + 32 * 60 * 60 * 1000).toISOString();
        trackingMilestones[4].done = true;
        trackingMilestones[4].time = new Date(createdDate.getTime() + 36 * 60 * 60 * 1000).toISOString();
      }

      return {
        ...item,
        trackingStatus,
        trackingMilestones,
      };
    }) as any[];

    // Sort newest orders first
    orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return { success: true, orders };
  } catch (error: any) {
    console.error('Error scanning user orders:', error);
    return { success: false, message: 'Failed to retrieve order history.' };
  }
}

/**
 * Retrieves the details of a single order by its ID.
 */
export async function getOrderDetails(orderId: string) {
  try {
    if (!orderId) {
      return { success: false, message: 'Order ID parameter required.' };
    }

    const res = await ddbDocClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { orderId },
      })
    );

    if (res.Item) {
      return { success: true, order: res.Item };
    }
    return { success: false, message: 'Order not found.' };
  } catch (error: any) {
    console.error('Error fetching order details:', error);
    return { success: false, message: 'Failed to retrieve order details.' };
  }
}

