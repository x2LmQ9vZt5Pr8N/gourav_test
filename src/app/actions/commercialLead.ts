'use server';

import { z } from 'zod';
import { saveLeadToLambdaOrDb } from '@/lib/lambda-proxy';

const CommercialLeadSchema = z.object({
  name: z.string().min(2),
  companyName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  requirement: z.string().min(10),
});

export async function saveCommercialLead(data: z.infer<typeof CommercialLeadSchema>) {
  try {
    const validation = CommercialLeadSchema.safeParse(data);
    if (!validation.success) {
      const firstError = Object.values(validation.error.flatten().fieldErrors).flat()[0] || 'Invalid data provided.';
      return { success: false, message: firstError };
    }

    await saveLeadToLambdaOrDb('commercial', {
      ...validation.data,
      status: 'new',
    });

    return { success: true, message: 'Commercial lead saved successfully!' };
  } catch (error) {
    console.error('Failed to save commercial lead:', error);
    return { success: false, message: 'An error occurred on the server.' };
  }
}
