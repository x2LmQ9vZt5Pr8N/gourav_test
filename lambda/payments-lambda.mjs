/**
 * AWS Lambda - Payments & Webhooks Service (ES Module)
 * Brand: Drop Technologies Private Limited
 * Path: lambda/payments-lambda.mjs
 * 
 * Standalone, zero external dependency script. Uses AWS SDK v3 to manage order creation,
 * cryptographic signature verification, CQRS/Event Sourcing, idempotency tokens, and
 * server-side price computation.
 */

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, GetCommand, UpdateCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import https from 'https';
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

export const handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,x-api-key',
    'Access-Control-Allow-Methods': 'OPTIONS,POST',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS' || event.requestContext?.http?.method === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Preflight options verified' }),
    };
  }

  // Secure server-to-server API Key authentication
  const expectedApiKey = process.env.API_KEY || 'droppurity_secure_api_key_2026';
  const incomingHeaders = event.headers || {};
  const incomingApiKey = incomingHeaders['x-api-key'] || incomingHeaders['X-Api-Key'];

  if (!incomingApiKey || incomingApiKey !== expectedApiKey) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ success: false, error: 'Unauthorized: Invalid or missing API Key' }),
    };
  }

  try {
    const ordersTable = process.env.DYNAMODB_ORDERS_TABLE || 'droppurity-purchase-orders';
    const eventStoreTable = 'droppurity-purchase-order-events';
    const catalogTable = process.env.DYNAMODB_CATALOG_TABLE || 'droppurity-purchase-catalog';
    const regionsTable = 'droppurity-purchase-regions';
    const leadsTable = process.env.DYNAMODB_LEADS_TABLE || 'droppurity-purchase-leads';
    const auditTable = process.env.DYNAMODB_AUDIT_TABLE || 'droppurity-purchase-audit';

    // Parse Body
    let body = null;
    if (event.body) {
      try {
        body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      } catch (e) {
        body = event.body;
      }
    }

    // Determine Action from body or request path
    let action = (body && typeof body === 'object' && body.action) || null;
    const path = event.path || event.requestContext?.http?.path || '';

    if (path.includes('/order') && !action) {
      action = 'create-order';
    } else if (path.includes('/verify') && !action) {
      action = 'verify-payment';
    }

    if (!action) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ success: false, error: 'Missing mandatory action parameter or unrecognized endpoint path' }),
      };
    }

    // ACTION: Create Secure Order
    if (action === 'create-order') {
      const {
        name, email, phone, address, city, pincode,
        variantId, paymentPlan, regionId, paymentGateway, originUrl,
        checkoutToken
      } = body;

      if (!name || !email || !phone || !address || !city || !pincode || !variantId || !paymentPlan || !paymentGateway || !checkoutToken) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing mandatory order attributes' }),
        };
      }

      // 1. Idempotency Check: Verify if checkoutToken already has an order created
      const scanCheck = await ddbDocClient.send(new ScanCommand({
        TableName: ordersTable,
        FilterExpression: 'checkoutToken = :token',
        ExpressionAttributeValues: { ':token': checkoutToken }
      }));

      if (scanCheck.Items && scanCheck.Items.length > 0) {
        const existingOrder = scanCheck.Items[0];
        console.log(`Idempotency Hit: Token ${checkoutToken} mapped to existing order ${existingOrder.orderId}`);
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({
            success: true,
            orderId: existingOrder.orderId,
            gatewayOrderId: existingOrder.gatewayOrderId || '',
            paymentSessionId: existingOrder.paymentSessionId || '',
            amount: existingOrder.pricingSummary?.total || 0,
            keyId: process.env.RAZORPAY_KEY_ID || '',
            existing: true
          }),
        };
      }

      // 2. Server-side Validation: Query catalog table to find the variant details and price
      const catalogResult = await ddbDocClient.send(new GetCommand({
        TableName: catalogTable,
        Key: { orderId: 'global-catalog' }
      }));
      if (!catalogResult.Item) {
        return {
          statusCode: 500,
          headers,
          body: JSON.stringify({ success: false, error: 'Global catalog definition missing from database' }),
        };
      }
      const catalog = catalogResult.Item;
      const variant = catalog.variants?.find(v => v.variantId === variantId);
      if (!variant) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: `Invalid SKU variant ID: ${variantId}` }),
        };
      }

      const planPrice = variant.prices[paymentPlan];
      if (!planPrice) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: `Invalid payment plan selection: ${paymentPlan}` }),
        };
      }

      const baseAmount = planPrice.price || planPrice.pricePerMonth;
      let shipping = 0;
      let installation = 0;
      let taxRate = 0.18;

      // 3. Server-side Region Lookup
      if (regionId) {
        try {
          const regionResult = await ddbDocClient.send(new GetCommand({
            TableName: regionsTable,
            Key: { regionId: regionId.trim().toLowerCase() }
          }));
          if (regionResult.Item) {
            shipping = regionResult.Item.deliveryCharge || 0;
            installation = regionResult.Item.installationCharge || 0;
            taxRate = regionResult.Item.localTaxRate || 0.18;
          }
        } catch (err) {
          console.warn('Region lookup failed, using defaults:', err.message);
        }
      }

      // Calculate final pricing safely on server
      const tax = Math.round(baseAmount * taxRate);
      const totalAmount = baseAmount + shipping + installation;
      const amount = totalAmount;

      const orderId = `ORD_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
      let gatewayOrderId = '';
      let paymentSessionId = '';

      // Initialize Payment gateway
      if (paymentGateway === 'razorpay') {
        const keyId = process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (!keyId || !keySecret) {
          return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ success: false, error: 'Razorpay keys not configured on serverless environment' }),
          };
        }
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
            notes: {
              orderId,
              variantId,
              sku: variant.sku
            }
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
        if (!appId || !secretKey) {
          return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ success: false, error: 'Cashfree credentials not configured on serverless environment' }),
          };
        }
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
              customer_id: `CUST_${phone.replace(/[^a-zA-Z0-9]/g, '')}`,
              customer_name: name,
              customer_email: email,
              customer_phone: phone,
            },
            order_meta: {
              return_url: `${originUrl || 'https://droppurity.in'}/thank-you?order_id=${orderId}`,
            },
            order_tags: {
              variantId,
              sku: variant.sku
            }
          }
        );

        if (cfResponse.data && cfResponse.data.payment_session_id) {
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

      // Write Event Store entry: OrderCreated
      const eventTimestamp = new Date().toISOString();
      await ddbDocClient.send(
        new PutCommand({
          TableName: eventStoreTable,
          Item: {
            orderId,
            eventTimestamp,
            eventType: 'OrderCreated',
            checkoutToken,
            payload: {
              name, email, phone, address, city, pincode,
              variantId, paymentPlan, regionId, paymentGateway, gatewayOrderId
            },
            snapshot: {
              variantId,
              price: baseAmount,
              warranty: variant.warrantyId,
              paymentPlan
            }
          }
        })
      );

      // Write Read-Model Projection entry
      const orderProjection = {
        orderId,
        checkoutToken,
        catalogVersion: catalog.catalogVersion || 'unknown',
        customerId: `CUST_${phone.replace(/[^a-zA-Z0-9]/g, '')}`,
        regionId,
        variantId,
        sku: variant.sku,
        currentStatus: 'CREATED',
        lastUpdated: eventTimestamp,
        paymentPlan,
        paymentGateway,
        gatewayOrderId,
        paymentSessionId,
        billingDetails: { name, email, phone, address, city, pincode },
        pricingSummary: {
          subtotal: baseAmount,
          tax,
          delivery: shipping,
          installation,
          total: amount
        }
      };

      await ddbDocClient.send(
        new PutCommand({
          TableName: ordersTable,
          Item: orderProjection
        })
      );

      // Trigger Simulated EventBridge push (for downstream handlers like Email, SMS, CRM sync)
      console.log(`EventBridge: Emitted detail OrderCreated for order: ${orderId}`);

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

      // Query order projection
      const checkOrder = await ddbDocClient.send(
        new GetCommand({
          TableName: ordersTable,
          Key: { orderId }
        })
      );
      if (!checkOrder.Item) {
        return {
          statusCode: 404,
          headers,
          body: JSON.stringify({ success: false, error: 'Order not found' }),
        };
      }

      if (paymentGateway === 'razorpay') {
        const secret = process.env.RAZORPAY_KEY_SECRET;
        const generatedSignature = crypto
          .createHmac('sha256', secret)
          .update(`${razorpay_order_id}|${razorpay_payment_id}`)
          .digest('hex');

        if (generatedSignature !== razorpay_signature) {
          // Log Event: PaymentFailed
          await ddbDocClient.send(
            new PutCommand({
              TableName: eventStoreTable,
              Item: {
                orderId,
                eventTimestamp: new Date().toISOString(),
                eventType: 'PaymentFailed',
                payload: { reason: 'Signature mismatch' }
              }
            })
          );
          
          await ddbDocClient.send(
            new UpdateCommand({
              TableName: ordersTable,
              Key: { orderId },
              UpdateExpression: 'set currentStatus = :status, lastUpdated = :time',
              ExpressionAttributeValues: {
                ':status': 'FAILED',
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

        // Log Event: PaymentReceived
        await ddbDocClient.send(
          new PutCommand({
            TableName: eventStoreTable,
            Item: {
              orderId,
              eventTimestamp: new Date().toISOString(),
              eventType: 'PaymentReceived',
              payload: { razorpayPaymentId: razorpay_payment_id }
            }
          })
        );

        // Update read projection status
        await ddbDocClient.send(
          new UpdateCommand({
            TableName: ordersTable,
            Key: { orderId },
            UpdateExpression: 'set currentStatus = :status, razorpayPaymentId = :pid, lastUpdated = :time',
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
          // Log Event: PaymentReceived
          await ddbDocClient.send(
            new PutCommand({
              TableName: eventStoreTable,
              Item: {
                orderId,
                eventTimestamp: new Date().toISOString(),
                eventType: 'PaymentReceived',
                payload: { cashfreeDetails: cfDetails.data }
              }
            })
          );

          await ddbDocClient.send(
            new UpdateCommand({
              TableName: ordersTable,
              Key: { orderId },
              UpdateExpression: 'set currentStatus = :status, cashfreeDetails = :cfDetails, lastUpdated = :time',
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
          // Log Event: PaymentFailed
          await ddbDocClient.send(
            new PutCommand({
              TableName: eventStoreTable,
              Item: {
                orderId,
                eventTimestamp: new Date().toISOString(),
                eventType: 'PaymentFailed',
                payload: { gatewayStatus: cfDetails.data ? cfDetails.data.order_status : 'UNKNOWN' }
              }
            })
          );

          await ddbDocClient.send(
            new UpdateCommand({
              TableName: ordersTable,
              Key: { orderId },
              UpdateExpression: 'set currentStatus = :status, lastUpdated = :time',
              ExpressionAttributeValues: {
                ':status': 'FAILED',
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

    // ACTION: Submit POD Doorstep Payment
    if (action === 'submit-pod-payment') {
      const {
        orderId,
        paymentMode, // 'cash' or 'upi'
        paidAmount, // number
        utr, // string (12-digit format check for upi)
        deliveryPartnerId, // string
        screenshotUrl // optional string
      } = body;

      if (!orderId || !paymentMode || typeof paidAmount !== 'number' || !deliveryPartnerId) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing required parameters for doorstep payment submission' }),
        };
      }

      // Fetch the order projection
      const checkOrder = await ddbDocClient.send(
        new GetCommand({
          TableName: ordersTable,
          Key: { orderId }
        })
      );

      if (!checkOrder.Item) {
        return {
          statusCode: 404,
          headers,
          body: JSON.stringify({ success: false, error: `Order ${orderId} not found` }),
        };
      }

      const order = checkOrder.Item;
      const expectedAmount = order.pricingSummary?.total || 0;
      let anomalyDetected = false;
      let anomalyReason = '';
      let anomalyMessage = '';

      // Check 1: Amount mismatch
      if (paidAmount !== expectedAmount) {
        anomalyDetected = true;
        anomalyReason = 'AMOUNT_MISMATCH';
        anomalyMessage = `Expected ₹${expectedAmount}, but paid ₹${paidAmount}`;
      }

      // Check 2: Invalid or missing UTR for UPI
      if (paymentMode === 'upi') {
        if (!utr || typeof utr !== 'string' || !/^\d{12}$/.test(utr)) {
          anomalyDetected = true;
          anomalyReason = 'INVALID_UTR';
          anomalyMessage = `Invalid UPI Transaction Reference (UTR). Expected 12-digit numeric code. Received: "${utr || ''}"`;
        } else {
          // Check 3: Duplicate UTR Check
          const duplicateCheck = await ddbDocClient.send(new ScanCommand({
            TableName: ordersTable,
            FilterExpression: 'podPaymentDetails.utr = :utrVal and orderId <> :currentOrderId',
            ExpressionAttributeValues: {
              ':utrVal': utr,
              ':currentOrderId': orderId
            }
          }));

          if (duplicateCheck.Items && duplicateCheck.Items.length > 0) {
            anomalyDetected = true;
            anomalyReason = 'DUPLICATE_UTR';
            anomalyMessage = `Duplicate UPI Transaction Reference (UTR): UTR ${utr} has already been registered on another order.`;
          }
        }
      }

      const podPaymentDetails = {
        method: paymentMode,
        utr: paymentMode === 'upi' ? (utr || '') : 'N/A',
        amountPaid: paidAmount,
        deliveryPartnerId,
        paymentTimestamp: new Date().toISOString(),
        screenshotUrl: screenshotUrl || ''
      };

      const eventTimestamp = new Date().toISOString();

      if (anomalyDetected) {
        const anomalyDetails = {
          reason: anomalyReason,
          detectedAt: eventTimestamp,
          expectedAmount: expectedAmount,
          paidAmount: paidAmount,
          details: anomalyMessage
        };

        // Log Event: OrderPaymentAnomalyDetected
        await ddbDocClient.send(
          new PutCommand({
            TableName: eventStoreTable,
            Item: {
              orderId,
              eventTimestamp,
              eventType: 'OrderPaymentAnomalyDetected',
              payload: { podPaymentDetails, anomalyDetails }
            }
          })
        );

        // Update read model projection in orders table
        await ddbDocClient.send(
          new UpdateCommand({
            TableName: ordersTable,
            Key: { orderId },
            UpdateExpression: 'set currentStatus = :status, lastUpdated = :time, podPaymentDetails = :pod, anomalyDetails = :anomaly',
            ExpressionAttributeValues: {
              ':status': 'PAYMENT_ANOMALY_PENDING_APPROVAL',
              ':time': eventTimestamp,
              ':pod': podPaymentDetails,
              ':anomaly': anomalyDetails
            }
          })
        );

        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({
            success: true,
            status: 'PAYMENT_ANOMALY_PENDING_APPROVAL',
            anomaly: anomalyDetails,
            message: `Payment registered with anomaly: ${anomalyMessage}. Held for administrator review.`
          })
        };
      } else {
        // Log Event: OrderPaymentCompleted
        await ddbDocClient.send(
          new PutCommand({
            TableName: eventStoreTable,
            Item: {
              orderId,
              eventTimestamp,
              eventType: 'OrderPaymentCompleted',
              payload: { podPaymentDetails }
            }
          })
        );

        // Update read model projection in orders table to COMPLETED
        await ddbDocClient.send(
          new UpdateCommand({
            TableName: ordersTable,
            Key: { orderId },
            UpdateExpression: 'set currentStatus = :status, lastUpdated = :time, podPaymentDetails = :pod',
            ExpressionAttributeValues: {
              ':status': 'COMPLETED',
              ':time': eventTimestamp,
              ':pod': podPaymentDetails
            }
          })
        );

        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({
            success: true,
            status: 'COMPLETED',
            message: 'Payment verified and order status completed successfully.'
          })
        };
      }
    }

    // ACTION: Resolve Payment Anomaly
    if (action === 'resolve-anomaly') {
      const {
        orderId,
        adminUser, // string
        adminRole, // string
        adminNotes // string
      } = body;

      if (!orderId || !adminUser || !adminRole) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing required parameters for anomaly resolution' }),
        };
      }

      // Assert permission
      if (adminRole !== 'super_admin' && adminRole !== 'finance_admin') {
        return {
          statusCode: 403,
          headers,
          body: JSON.stringify({ success: false, error: 'Unauthorized: Manual resolution requires finance_admin or super_admin permissions' }),
        };
      }

      // Fetch the order projection
      const checkOrder = await ddbDocClient.send(
        new GetCommand({
          TableName: ordersTable,
          Key: { orderId }
        })
      );

      if (!checkOrder.Item) {
        return {
          statusCode: 404,
          headers,
          body: JSON.stringify({ success: false, error: `Order ${orderId} not found` }),
        };
      }

      const order = checkOrder.Item;

      if (order.currentStatus !== 'PAYMENT_ANOMALY_PENDING_APPROVAL') {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: `Order is in status "${order.currentStatus}". Resolution can only be applied to orders in status PAYMENT_ANOMALY_PENDING_APPROVAL.` }),
        };
      }

      const eventTimestamp = new Date().toISOString();
      const adminApprovalDetails = {
        authorizedByAdmin: adminUser,
        authorizedAt: eventTimestamp,
        adminNotes: adminNotes || '',
        auditAction: 'POD_PAYMENT_FORCE_AUTHORIZE'
      };

      // Log Event: PODPaymentForceAuthorized in events
      await ddbDocClient.send(
        new PutCommand({
          TableName: eventStoreTable,
          Item: {
            orderId,
            eventTimestamp,
            eventType: 'PODPaymentForceAuthorized',
            payload: { adminApprovalDetails }
          }
        })
      );

      // Log in administrative audit table
      await ddbDocClient.send(
        new PutCommand({
          TableName: auditTable,
          Item: {
            auditId: `audit_${crypto.randomUUID()}`,
            timestamp: eventTimestamp,
            userId: adminUser,
            action: 'POD_PAYMENT_FORCE_AUTHORIZE',
            catalogVersion: order.catalogVersion || 'unknown',
            details: {
              orderId,
              adminRole,
              adminNotes: adminNotes || ''
            }
          }
        })
      );

      // Update read model projection in orders table
      await ddbDocClient.send(
        new UpdateCommand({
          TableName: ordersTable,
          Key: { orderId },
          UpdateExpression: 'set currentStatus = :status, lastUpdated = :time, adminApprovalDetails = :approval remove anomalyDetails',
          ExpressionAttributeValues: {
            ':status': 'COMPLETED',
            ':time': eventTimestamp,
            ':approval': adminApprovalDetails
          }
        })
      );

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          status: 'COMPLETED',
          message: 'Order status manually resolved and marked completed.'
        })
      };
    }

    // ACTION: Save Dynamic Lead
    if (action === 'save-lead') {
      const { type, data } = body;
      if (!type || !data || typeof data !== 'object') {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing type or data for lead' }),
        };
      }

      const uniqueId = `${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
      const leadKey = `LEAD#${type.toUpperCase()}#${uniqueId}`;

      const leadItem = {
        leadId: leadKey,
        leadType: type.toLowerCase(),
        ...data,
        createdAt: new Date().toISOString(),
      };

      await ddbDocClient.send(
        new PutCommand({
          TableName: leadsTable,
          Item: leadItem,
        })
      );

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: true, leadId: leadKey }),
      };
    }

    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ success: false, error: 'Invalid action option requested' }),
    };

  } catch (error) {
    console.error('Payments Service Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, error: error.message || 'Payments Service internal exception' }),
    };
  }
};
