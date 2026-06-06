/**
 * AWS Lambda Function - Droppurity Buy Order & Payment Verification
 * Brand: Drop Technologies Private Limited
 * 
 * This file is completely standalone and uses standard pre-installed Node.js 18+ runtime libraries
 * including standard Node modules (https, crypto) and the AWS SDK v3 (@aws-sdk/client-dynamodb 
 * and @aws-sdk/lib-dynamodb) to achieve zero external zip dependency weight, fast execution 
 * times, and instant setup under AWS Lambda.
 * 
 * Environment Variables required on AWS Lambda:
 * - AWS_REGION: "ap-south-1" (optional, default: ap-south-1)
 * - DYNAMODB_TABLE_NAME: "droppurity-orders"
 * - RAZORPAY_KEY_ID: "rzp_..."
 * - RAZORPAY_KEY_SECRET: "..."
 * - CASHFREE_APP_ID: "..."
 * - CASHFREE_SECRET_KEY: "..."
 * - CASHFREE_ENV: "sandbox" or "production"
 */

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, GetCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");
const https = require('https');
const crypto = require('crypto');

// DynamoDB Cached Document Client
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

// Native promise helper for HTTPS POST/GET calls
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

const DEFAULT_PURIFIERS = [
  {
    id: 'droppurity-ro-plus',
    name: 'Droppurity RO+',
    shortDescription: 'Advanced 7-stage filtration with UV-LED tech.',
    tagline: 'Best Value',
    image: '/5.png',
    basePrice: 6999,
    mrp: 15999,
    accentColor: 'blue',
    keyFeatures: [
      { name: '7-Stage Advanced RO+UV+UF Filtration' },
      { name: '2-Year No-Questions-Asked Warranty' },
      { name: 'Same-Day Service Guarantee' },
      { name: '10 Litre Anti-bacterial Food-Grade Storage' },
      { name: 'Real-Time TDS & pH Smart App Tracking' },
      { name: 'Auto-Flushing Membrane Extension' }
    ],
  },
  {
    id: 'droppurity-copper',
    name: 'Droppurity Copper',
    shortDescription: 'Enriched with natural copper minerals for immunity.',
    tagline: 'Bestseller',
    image: '/1.png',
    basePrice: 8999,
    mrp: 18999,
    accentColor: 'copper',
    keyFeatures: [
      { name: '7-Stage Filtration + Active Copper Enrichment' },
      { name: '2-Year No-Questions-Asked Warranty' },
      { name: 'Same-Day Service Guarantee' },
      { name: 'Bio-Copper & Zinc Mineralizer Cartridge' },
      { name: 'Real-Time TDS & pH Smart App Tracking' },
      { name: 'Auto-Flushing Membrane Extension' }
    ],
  },
  {
    id: 'droppurity-alkaline',
    name: 'Droppurity Alkaline',
    shortDescription: 'Restores essential minerals and provides upto 8.5 pH balance.',
    tagline: 'Popular Choice',
    image: '/9.png',
    basePrice: 9999,
    mrp: 19999,
    accentColor: 'teal',
    keyFeatures: [
      { name: '7-Stage Filtration + Alkaline pH Balancer' },
      { name: '2-Year No-Questions-Asked Warranty' },
      { name: 'Same-Day Service Guarantee' },
      { name: 'Boosts pH Levels Up to 8.5' },
      { name: 'Real-Time TDS & pH Smart App Tracking' },
      { name: 'Auto-Flushing Membrane Extension' }
    ],
  },
];

const DEFAULT_COLORS = [
  { id: 'midnight-black', name: 'Midnight Black', premium: 0, previewClass: 'bg-neutral-900 border-neutral-700' },
  { id: 'arctic-white', name: 'Arctic White', premium: 0, previewClass: 'bg-neutral-100 border-neutral-300' },
  { id: 'champagne-gold', name: 'Champagne Gold', premium: 999, previewClass: 'bg-gradient-to-br from-[#d4af37] to-[#f3e5ab] border-[#b8860b]' },
];

const DEFAULT_WARRANTIES = [
  { id: '2y', displayName: '2 Years Care', price: 0, description: '2 Yrs No-Questions-Asked Warranty — Included FREE' },
  { id: '3y', displayName: '3 Years Care', price: 1499, description: '3 Yrs Comprehensive Protection (+₹1,499)' },
  { id: '5y', displayName: '5 Years Care', price: 2999, description: '5 Yrs Ultimate Peace of Mind (+₹2,999)' },
];

exports.handler = async (event) => {
  // CORS configuration
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
    'Access-Control-Allow-Methods': 'OPTIONS,POST',
    'Content-Type': 'application/json',
  };

  // Handle preflight checks
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Preflight options verified' }),
    };
  }

  try {
    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
    const { action } = body; // 'create-order' | 'verify-payment'

    if (!action) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ success: false, error: 'Missing mandatory action param' }),
      };
    }

    const tableName = process.env.DYNAMODB_TABLE_NAME || 'droppurity-orders';

    // ACTION: Retrieve Pricing Catalog (GET equivalent)
    if (action === 'get-catalog') {
      const getResult = await ddbDocClient.send(
        new GetCommand({
          TableName: tableName,
          Key: { orderId: 'global-catalog' },
        })
      );

      if (!getResult.Item) {
        const initialCatalog = {
          orderId: 'global-catalog',
          purifiers: DEFAULT_PURIFIERS,
          colors: DEFAULT_COLORS,
          warranties: DEFAULT_WARRANTIES,
          updatedAt: new Date().toISOString(),
        };

        await ddbDocClient.send(
          new PutCommand({
            TableName: tableName,
            Item: initialCatalog,
          })
        );

        return {
          statusCode: 200,
          headers,
          body: JSON.stringify(initialCatalog),
        };
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify(getResult.Item),
      };
    }

    // ACTION: Update Pricing Catalog (POST equivalent)
    if (action === 'update-catalog') {
      const { purifiers, colors, warranties } = body;
      if (!purifiers || !colors || !warranties) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing mandatory catalog array lists' }),
        };
      }

      const updatedCatalog = {
        orderId: 'global-catalog',
        purifiers,
        colors,
        warranties,
        updatedAt: new Date().toISOString(),
      };

      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: updatedCatalog,
        })
      );

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: true, catalog: updatedCatalog }),
      };
    }

    // ACTION: Create Secure Order
    if (action === 'create-order') {
      const {
        name, email, phone, address, city, pincode,
        purifierId, purifierName, colorId, colorName,
        warrantyId, warrantyName, totalAmount, paymentGateway, originUrl
      } = body;

      if (!name || !email || !phone || !address || !city || !pincode || !purifierId || !totalAmount || !paymentGateway) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing mandatory billing attributes' }),
        };
      }

      const orderId = `ORD_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
      const amount = Number(totalAmount);
      let gatewayOrderId = '';
      let paymentSessionId = '';

      if (paymentGateway === 'razorpay') {
        const keyId = process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

        const rzpResponse = await makeRequest(
          'https://api.razorpay.com/v1/orders',
          'POST',
          {
            'Content-Type': 'application/json',
            'Authorization': `Basic ${auth}`,
          },
          {
            amount: amount * 100,
            currency: 'INR',
            receipt: orderId,
          }
        );

        if (rzpResponse.statusCode === 200 && rzpResponse.data.id) {
          gatewayOrderId = rzpResponse.data.id;
        } else {
          return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ success: false, error: 'Razorpay order creation crashed', details: rzpResponse.data }),
          };
        }

      } else if (paymentGateway === 'cashfree') {
        const appId = process.env.CASHFREE_APP_ID;
        const secretKey = process.env.CASHFREE_SECRET_KEY;
        const cfEnv = process.env.CASHFREE_ENV || 'sandbox';
        const cfUrl = cfEnv === 'production' 
          ? 'https://api.cashfree.com/pg/orders' 
          : 'https://sandbox.cashfree.com/pg/orders';

        const cfResponse = await makeRequest(
          cfUrl,
          'POST',
          {
            'Content-Type': 'application/json',
            'x-client-id': appId,
            'x-client-secret': secretKey,
            'x-api-version': '2023-08-01',
          },
          {
            order_id: orderId,
            order_amount: amount,
            order_currency: 'INR',
            customer_details: {
              customer_id: `CUST_${phone}`,
              customer_name: name,
              customer_email: email,
              customer_phone: phone,
            },
            order_meta: {
              return_url: `${originUrl || 'https://droppurity.in'}/thank-you?order_id=${orderId}`,
            },
          }
        );

        if (cfResponse.data.payment_session_id) {
          paymentSessionId = cfResponse.data.payment_session_id;
          gatewayOrderId = cfResponse.data.cf_order_id || cfResponse.data.order_id;
        } else {
          return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ success: false, error: 'Cashfree order creation crashed', details: cfResponse.data }),
          };
        }
      }

      const orderData = {
        orderId, name, email, phone, address, city, pincode,
        purifierId, purifierName, colorId, colorName,
        warrantyId, warrantyName, totalAmount: amount,
        paymentGateway, gatewayOrderId, paymentSessionId,
        paymentStatus: paymentGateway === 'cod' ? 'COD_CONFIRMED' : 'PENDING',
        createdAt: new Date().toISOString(),
      };

      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: orderData,
        })
      );

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          orderId,
          gatewayOrderId,
          paymentSessionId,
          amount,
          keyId: process.env.RAZORPAY_KEY_ID || '',
        }),
      };
    }

    // ACTION: Verify Payment Status
    if (action === 'verify-payment') {
      const { orderId, paymentGateway, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

      if (!orderId || !paymentGateway) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing payment verification attributes' }),
        };
      }

      if (paymentGateway === 'razorpay') {
        const secret = process.env.RAZORPAY_KEY_SECRET;
        const generatedSignature = crypto
          .createHmac('sha256', secret)
          .update(`${razorpay_order_id}|${razorpay_payment_id}`)
          .digest('hex');

        if (generatedSignature !== razorpay_signature) {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, errorMsg = :err, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'FAILED',
                ':err': 'Signature validation failed',
                ':time': new Date().toISOString(),
              },
            })
          );
          return {
            statusCode: 400,
            headers,
            body: JSON.stringify({ success: false, error: 'Invalid transaction signature' }),
          };
        }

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

        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: true, message: 'Razorpay payment verified successfully' }),
        };
      }

      if (paymentGateway === 'cashfree') {
        const appId = process.env.CASHFREE_APP_ID;
        const secretKey = process.env.CASHFREE_SECRET_KEY;
        const cfEnv = process.env.CASHFREE_ENV || 'sandbox';
        const cfUrl = cfEnv === 'production' 
          ? `https://api.cashfree.com/pg/orders/${orderId}` 
          : `https://sandbox.cashfree.com/pg/orders/${orderId}`;

        const cfDetails = await makeRequest(
          cfUrl,
          'GET',
          {
            'x-client-id': appId,
            'x-client-secret': secretKey,
            'x-api-version': '2023-08-01',
          }
        );

        if (cfDetails.data && cfDetails.data.order_status === 'PAID') {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, cashfreeDetails = :cfDetails, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'PAID',
                ':cfDetails': cfDetails.data,
                ':time': new Date().toISOString(),
              },
            })
          );
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ success: true, message: 'Cashfree payment verified successfully' }),
          };
        } else {
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: { orderId },
              UpdateExpression: 'set paymentStatus = :status, gatewayStatus = :gs, verifiedAt = :time',
              ExpressionAttributeValues: {
                ':status': 'FAILED',
                ':gs': cfDetails.data.order_status,
                ':time': new Date().toISOString(),
              },
            })
          );
          return {
            statusCode: 400,
            headers,
            body: JSON.stringify({ success: false, error: 'Cashfree payment not completed yet' }),
          };
        }
      }
    }

    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ success: false, error: 'Invalid action option requested' }),
    };

  } catch (error) {
    console.error('Lambda crash handler:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, error: error.message || 'AWS Lambda runtime exception' }),
    };
  }
};
