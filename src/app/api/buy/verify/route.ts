import { NextRequest, NextResponse } from 'next/server';
import { ddbDocClient } from '@/lib/dynamodb';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { orderId, paymentGateway, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (!orderId || !paymentGateway) {
      return NextResponse.json({ success: false, error: 'Missing verification metadata' }, { status: 400 });
    }

    // --- AWS Lambda Proxy Mode ---
    // If the LAMBDA_BUY_API_URL environment variable is defined, proxy this request directly to the Lambda function URL.
    const lambdaUrl = process.env.LAMBDA_BUY_API_URL;
    const bypassProxy = process.env.BYPASS_LAMBDA_PROXY === 'true' || process.env.BYPASS_LAMBDA_PROXY === '1';
    if (lambdaUrl && !bypassProxy) {
      console.log('Routing request to payment verification Lambda proxy:', lambdaUrl);
      try {
        const response = await fetch(`${lambdaUrl}/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': process.env.BUY_API_KEY || '',
          },
          body: JSON.stringify({
            action: 'verify-payment',
            ...body,
          }),
        });

        const lambdaResult = await response.json();
        return NextResponse.json(lambdaResult, { status: response.status });
      } catch (err: any) {
        console.error('Lambda Proxy Error:', err);
        return NextResponse.json(
          { success: false, error: `Failed to communicate with payment Lambda backend: ${err.message}` },
          { status: 500 }
        );
      }
    }

    // --- Local / Direct DynamoDB Mode ---
    const tableName = process.env.DYNAMODB_TABLE_NAME || 'droppurity-orders';

    // 1. Handle Razorpay Verification
    if (paymentGateway === 'razorpay') {
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return NextResponse.json({ success: false, error: 'Missing Razorpay properties' }, { status: 400 });
      }

      const secret = process.env.RAZORPAY_KEY_SECRET || '';
      const generatedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      const isSignatureValid = generatedSignature === razorpay_signature;

      if (!isSignatureValid) {
        // Log transaction tamper
        await ddbDocClient.send(
          new UpdateCommand({
            TableName: tableName,
            Key: { orderId },
            UpdateExpression: 'set paymentStatus = :status, errorMsg = :err, verifiedAt = :time',
            ExpressionAttributeValues: {
              ':status': 'FAILED',
              ':err': 'Signature mismatch, potential tamper',
              ':time': new Date().toISOString(),
            },
          })
        );
        return NextResponse.json({ success: false, error: 'Invalid transaction signature' }, { status: 400 });
      }

      // Update to PAID
      await ddbDocClient.send(
        new UpdateCommand({
          TableName: tableName,
          Key: { orderId },
          UpdateExpression: 'set paymentStatus = :status, razorpayPaymentId = :pid, verifiedAt = :time',
          ExpressionAttributeValues: {
            ':status': 'PAID',
            ':pid': razorpay_payment_id,
            ':time': new Date().toISOString(),
          },
        })
      );

      return NextResponse.json({ success: true, message: 'Razorpay order payment verified and saved successfully!' });
    }

    // 2. Handle Cashfree Verification
    if (paymentGateway === 'cashfree') {
      const appId = process.env.NEXT_PUBLIC_CASHFREE_APP_ID || '';
      const secretKey = process.env.CASHFREE_SECRET_KEY || '';
      const env = process.env.CASHFREE_ENV || 'sandbox';

      const cashfreeUrl = env === 'production' 
        ? `https://api.cashfree.com/pg/orders/${orderId}` 
        : `https://sandbox.cashfree.com/pg/orders/${orderId}`;

      try {
        const response = await fetch(cashfreeUrl, {
          method: 'GET',
          headers: {
            'x-client-id': appId,
            'x-client-secret': secretKey,
            'x-api-version': '2023-08-01',
          },
        });

        const orderDetails = await response.json();

        if (orderDetails.order_status === 'PAID') {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, cashfreeDetails = :cfDetails, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'PAID',
                ':cfDetails': orderDetails,
                ':time': new Date().toISOString(),
              },
            })
          );
          return NextResponse.json({ success: true, message: 'Cashfree payment verified successfully!' });
        } else {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, gatewayStatus = :gs, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'FAILED',
                ':gs': orderDetails.order_status,
                ':time': new Date().toISOString(),
              },
            })
          );
          return NextResponse.json({ success: false, error: `Payment not verified, current status: ${orderDetails.order_status}` }, { status: 400 });
        }
      } catch (err) {
        console.error('Cashfree verification check error:', err);
        return NextResponse.json({ success: false, error: 'Failed to verify payment with Cashfree API' }, { status: 500 });
      }
    }

    return NextResponse.json({ success: false, error: 'Unsupported payment gateway option' }, { status: 400 });

  } catch (error: any) {
    console.error('Payment verification error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Server verification crash' }, { status: 500 });
  }
}
