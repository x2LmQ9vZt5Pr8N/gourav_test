import { NextRequest, NextResponse } from 'next/server';
import { ddbDocClient, DYNAMODB_ANALYTICS_TABLE } from '@/lib/dynamodb';
import { PutCommand } from '@aws-sdk/lib-dynamodb';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { event, variantId, paymentPlan, sessionId, timestamp, regionId, metadata } = body;

    if (!event) {
      return NextResponse.json({ success: false, error: 'Missing event attribute' }, { status: 400 });
    }

    const eventId = `evt_${crypto.randomUUID()}`;
    const eventTimestamp = timestamp || new Date().toISOString();

    const analyticsItem = {
      eventId,
      timestamp: eventTimestamp,
      event,
      variantId: variantId || 'none',
      paymentPlan: paymentPlan || 'none',
      sessionId: sessionId || 'unknown',
      regionId: regionId || 'unknown',
      metadata: metadata || {}
    };

    await ddbDocClient.send(
      new PutCommand({
        TableName: DYNAMODB_ANALYTICS_TABLE,
        Item: analyticsItem
      })
    );

    return NextResponse.json({ success: true, eventId });
  } catch (error: any) {
    console.error('Analytics POST API Crash:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
