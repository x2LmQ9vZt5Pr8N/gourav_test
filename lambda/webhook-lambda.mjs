/**
 * AWS Lambda - Dedicated Webhooks Service (ES Module)
 * Brand: Drop Technologies Private Limited
 * Path: lambda/webhook-lambda.mjs
 * 
 * Standalone, zero external dependency script. Uses AWS SDK v3 to process and verify
 * Razorpay and Cashfree cryptographic webhook signatures, securing order completion status.
 */

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import crypto from 'crypto';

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

export const handler = async (event) => {
  console.log('Webhook event received:', JSON.stringify({
    path: event.path || event.requestContext?.http?.path || '',
    method: event.httpMethod || event.requestContext?.http?.method || '',
    headers: event.headers,
    body: event.body
  }));

  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,x-razorpay-signature,x-cf-signature,x-cf-signature-timestamp,x-webhook-signature,x-webhook-timestamp',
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

    // Parse Body
    let body = null;
    if (event.body) {
      try {
        body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      } catch (e) {
        body = event.body;
      }
    }

    // Case-insensitive header retriever helper
    const getHeader = (name) => {
      if (!event.headers) return undefined;
      const lowerName = name.toLowerCase();
      for (const key of Object.keys(event.headers)) {
        if (key.toLowerCase() === lowerName) {
          return event.headers[key];
        }
      }
      return undefined;
    };

    const razorpaySig = getHeader('x-razorpay-signature');
    
    // Support both V3 (x-cf-signature) and V2 (x-webhook-signature) Cashfree headers
    const cashfreeSig = getHeader('x-cf-signature') || getHeader('x-webhook-signature');
    const cashfreeTimestamp = getHeader('x-cf-signature-timestamp') || getHeader('x-webhook-timestamp') || '';

    if (!razorpaySig && !cashfreeSig) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ success: false, error: 'Access Denied: Missing webhook validation header signatures' }),
      };
    }

    // 1. Process Razorpay Cryptographic Webhook
    if (razorpaySig) {
      const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!webhookSecret) {
        return {
          statusCode: 500,
          headers,
          body: JSON.stringify({ success: false, error: 'Razorpay Webhook secret not configured on cloud serverless environment' }),
        };
      }

      const rawBody = typeof event.body === 'string' ? event.body : JSON.stringify(event.body);
      const generatedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('hex');

      if (generatedSignature !== razorpaySig) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Webhook crypt verification failed: invalid razorpay signature' }),
        };
      }

      // Webhook signature is valid! Process order state updates
      const payload = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      const eventName = payload.event;

      if (eventName === 'payment.captured' || eventName === 'order.paid') {
        const paymentEntity = payload.payload.payment.entity;
        // Look up our internal order ID from custom notes injected at creation
        const orderId = paymentEntity.notes && paymentEntity.notes.orderId;

        if (orderId) {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, webhookVerified = :verified, razorpayPaymentId = :pid, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'PAID',
                ':verified': true,
                ':pid': paymentEntity.id,
                ':time': new Date().toISOString(),
              },
            })
          );
          console.log(`Razorpay Webhook processed successfully for order ${orderId}`);
        }
      } else if (eventName === 'payment.failed') {
        const paymentEntity = payload.payload.payment.entity;
        const orderId = paymentEntity.notes && paymentEntity.notes.orderId;
        const errorDesc = paymentEntity.error_description || 'Payment declined by Razorpay.';

        if (orderId) {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, webhookVerified = :verified, errorMsg = :err, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'FAILED',
                ':verified': true,
                ':err': errorDesc,
                ':time': new Date().toISOString(),
              },
            })
          );
          console.log(`Razorpay Webhook failure event processed successfully for order ${orderId}: ${errorDesc}`);
        }
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: true, message: 'Razorpay webhook processed and payment verified successfully' }),
      };
    }

    // 2. Process Cashfree Cryptographic Webhook
    if (cashfreeSig) {
      const webhookSecret = process.env.CASHFREE_WEBHOOK_SECRET || process.env.CASHFREE_SECRET_KEY;
      if (!webhookSecret) {
        return {
          statusCode: 500,
          headers,
          body: JSON.stringify({ success: false, error: 'Cashfree Webhook secret not configured on cloud serverless environment' }),
        };
      }

      const rawBody = typeof event.body === 'string' ? event.body : JSON.stringify(event.body);
      
      // Cashfree signature is computed on: timestamp + rawBody
      const dataToSign = cashfreeTimestamp ? (cashfreeTimestamp + rawBody) : rawBody;
      const generatedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(dataToSign)
        .digest('base64');

      if (generatedSignature !== cashfreeSig) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Webhook crypt verification failed: invalid cashfree signature' }),
        };
      }

      // Webhook signature is valid! Process order state updates
      const payload = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      const eventType = payload.type || payload.event;
      const orderDetails = payload.data && payload.data.order;

      if ((eventType === 'PAYMENT_SUCCESS' || eventType === 'ORDER_PAID') && orderDetails) {
        const orderId = orderDetails.order_id;
        if (orderId) {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, webhookVerified = :verified, cashfreeDetails = :cfDetails, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'PAID',
                ':verified': true,
                ':cfDetails': payload.data,
                ':time': new Date().toISOString(),
              },
            })
          );
          console.log(`Cashfree Webhook processed successfully for order ${orderId}`);
        }
      } else if ((eventType === 'PAYMENT_FAILED' || eventType === 'PAYMENT_DECLINED' || eventType === 'ORDER_FAILED') && orderDetails) {
        const orderId = orderDetails.order_id;
        const failureReason = payload.data?.payment?.payment_message || 'Payment failed or declined by Cashfree.';
        if (orderId) {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, webhookVerified = :verified, errorMsg = :err, cashfreeDetails = :cfDetails, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'FAILED',
                ':verified': true,
                ':err': failureReason,
                ':cfDetails': payload.data,
                ':time': new Date().toISOString(),
              },
            })
          );
          console.log(`Cashfree Webhook failure event processed for order ${orderId}: ${failureReason}`);
        }
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: true, message: 'Cashfree webhook processed and payment verified successfully' }),
      };
    }

    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ success: false, error: 'Invalid webhook request state' }),
    };

  } catch (error) {
    console.error('Webhook Service Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, error: error.message || 'Webhook Service internal exception' }),
    };
  }
};
