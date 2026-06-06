'use server';

import { z } from 'zod';
import { saveLeadToLambdaOrDb } from '@/lib/lambda-proxy';

const FreeTrialSchema = z.object({
  name: z.string().min(2, { message: 'Name must be at least 2 characters.' }),
  phone: z.string().regex(/^[6-9]\d{9}$/, { message: 'Please enter a valid 10-digit Indian mobile number.' }),
  location: z.string().url({ message: 'Please auto-fetch a valid location link.' }).optional().or(z.literal('')),
  pinCode: z.string().regex(/^\d{6}$/, { message: 'Please enter a valid 6-digit pin code.' }).optional(),
  address: z.string().min(6, { message: 'Please enter a valid pin code or location.' }),
  purifierName: z.string(),
  planName: z.string(),
  tenure: z.string(),
  city: z.string().optional(),
});

export async function saveFreeTrial(data: z.infer<typeof FreeTrialSchema>) {
  try {
    const validation = FreeTrialSchema.safeParse(data);
    if (!validation.success) {
      console.error('Validation failed:', validation.error.flatten().fieldErrors);
      const firstError = Object.values(validation.error.flatten().fieldErrors).flat()[0] || 'Invalid data provided.';
      return { success: false, message: firstError };
    }

    await saveLeadToLambdaOrDb('trial', validation.data);

    return { success: true, message: 'Free trial booked successfully!' };
  } catch (error) {
    console.error('Failed to save free trial request:', error);
    return { success: false, message: 'An error occurred on the server.' };
  }
}
