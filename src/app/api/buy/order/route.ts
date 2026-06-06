import { NextRequest, NextResponse } from 'next/server';
import { 
  ddbDocClient, 
  DYNAMODB_ORDERS_TABLE, 
  DYNAMODB_CATALOG_TABLE, 
  DYNAMODB_REGIONS_TABLE,
  DYNAMODB_ORDER_EVENTS_TABLE,
  DYNAMODB_AUDIT_TABLE
} from '@/lib/dynamodb';
import { GetCommand, PutCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import crypto from 'crypto';

// Helper to generate secure transaction order ID
const generateOrderId = () => `ORD_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body.action || 'create-order';
    const {
      name,
      email,
      phone,
      address,
      city,
      pincode,
      variantId,
      paymentPlan,
      regionId,
      paymentGateway,
      checkoutToken,
      originUrl
    } = body;

    // --- AWS Lambda Proxy Mode ---
    const lambdaUrl = process.env.LAMBDA_BUY_API_URL;
    const bypassProxy = process.env.BYPASS_LAMBDA_PROXY === 'true' || process.env.BYPASS_LAMBDA_PROXY === '1';
    if (lambdaUrl && !bypassProxy) {
      console.log(`Routing request to payment Lambda proxy for action "${action}":`, lambdaUrl);
      try {
        const response = await fetch(`${lambdaUrl}/order`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': process.env.BUY_API_KEY || '',
          },
          body: JSON.stringify({
            action,
            ...body,
            originUrl: req.nextUrl.origin,
          }),
        });

        const lambdaResult = await response.json();
        return NextResponse.json(lambdaResult, { status: response.status });
      } catch (err: any) {
        console.error('Lambda Proxy Error:', err);
        return NextResponse.json(
          { success: false, error: 'Payment service temporarily unavailable. Please try again.' },
          { status: 502 }
        );
      }
    }

    // --- Local / Direct DynamoDB Mode ---
    if (action === 'submit-pod-payment') {
      const {
        orderId,
        paymentMode,
        paidAmount,
        utr,
        deliveryPartnerId,
        screenshotUrl
      } = body;

      if (!orderId || !paymentMode || typeof paidAmount !== 'number' || !deliveryPartnerId) {
        return NextResponse.json({ success: false, error: 'Missing required parameters for doorstep payment submission' }, { status: 400 });
      }

      // Fetch order projection
      const checkOrder = await ddbDocClient.send(
        new GetCommand({
          TableName: DYNAMODB_ORDERS_TABLE,
          Key: { orderId }
        })
      );

      if (!checkOrder.Item) {
        return NextResponse.json({ success: false, error: `Order ${orderId} not found` }, { status: 404 });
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
            TableName: DYNAMODB_ORDERS_TABLE,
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
          expectedAmount,
          paidAmount,
          details: anomalyMessage
        };

        // Log Event: OrderPaymentAnomalyDetected
        await ddbDocClient.send(
          new PutCommand({
            TableName: DYNAMODB_ORDER_EVENTS_TABLE,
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
            TableName: DYNAMODB_ORDERS_TABLE,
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

        return NextResponse.json({
          success: true,
          status: 'PAYMENT_ANOMALY_PENDING_APPROVAL',
          anomaly: anomalyDetails,
          message: `Payment registered with anomaly: ${anomalyMessage}. Held for administrator review.`
        });
      } else {
        // Log Event: OrderPaymentCompleted
        await ddbDocClient.send(
          new PutCommand({
            TableName: DYNAMODB_ORDER_EVENTS_TABLE,
            Item: {
              orderId,
              eventTimestamp,
              eventType: 'OrderPaymentCompleted',
              payload: { podPaymentDetails }
            }
          })
        );

        // Update read model projection to COMPLETED
        await ddbDocClient.send(
          new UpdateCommand({
            TableName: DYNAMODB_ORDERS_TABLE,
            Key: { orderId },
            UpdateExpression: 'set currentStatus = :status, lastUpdated = :time, podPaymentDetails = :pod',
            ExpressionAttributeValues: {
              ':status': 'COMPLETED',
              ':time': eventTimestamp,
              ':pod': podPaymentDetails
            }
          })
        );

        return NextResponse.json({
          success: true,
          status: 'COMPLETED',
          message: 'Payment verified and order status completed successfully.'
        });
      }
    }

    if (action === 'resolve-anomaly') {
      const {
        orderId,
        adminUser,
        adminRole,
        adminNotes
      } = body;

      if (!orderId || !adminUser || !adminRole) {
        return NextResponse.json({ success: false, error: 'Missing required parameters for anomaly resolution' }, { status: 400 });
      }

      if (adminRole !== 'super_admin' && adminRole !== 'finance_admin') {
        return NextResponse.json({ success: false, error: 'Unauthorized: Manual resolution requires finance_admin or super_admin permissions' }, { status: 403 });
      }

      // Fetch the order projection
      const checkOrder = await ddbDocClient.send(
        new GetCommand({
          TableName: DYNAMODB_ORDERS_TABLE,
          Key: { orderId }
        })
      );

      if (!checkOrder.Item) {
        return NextResponse.json({ success: false, error: `Order ${orderId} not found` }, { status: 404 });
      }

      const order = checkOrder.Item;

      if (order.currentStatus !== 'PAYMENT_ANOMALY_PENDING_APPROVAL') {
        return NextResponse.json({ success: false, error: `Order is in status "${order.currentStatus}". Resolution can only be applied to orders in status PAYMENT_ANOMALY_PENDING_APPROVAL.` }, { status: 400 });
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
          TableName: DYNAMODB_ORDER_EVENTS_TABLE,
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
          TableName: DYNAMODB_AUDIT_TABLE,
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
          TableName: DYNAMODB_ORDERS_TABLE,
          Key: { orderId },
          UpdateExpression: 'set currentStatus = :status, lastUpdated = :time, adminApprovalDetails = :approval remove anomalyDetails',
          ExpressionAttributeValues: {
            ':status': 'COMPLETED',
            ':time': eventTimestamp,
            ':approval': adminApprovalDetails
          }
        })
      );

      return NextResponse.json({
        success: true,
        status: 'COMPLETED',
        message: 'Order status manually resolved and marked completed.'
      });
    }

    if (action === 'create-order') {
      const {
        name,
        email,
        phone,
        address,
        city,
        pincode,
        variantId,
        paymentPlan,
        regionId,
        paymentGateway,
        checkoutToken,
      } = body;

      // Server-side validation check
      if (!name || !phone || !address || !city || !pincode || !variantId || !paymentPlan || !paymentGateway || !checkoutToken) {
        return NextResponse.json({ success: false, error: 'Missing mandatory order fields' }, { status: 400 });
      }

    // --- Local / Direct DynamoDB Mode ---
    // 1. Idempotency Check
    const scanCheck = await ddbDocClient.send(new ScanCommand({
      TableName: DYNAMODB_ORDERS_TABLE,
      FilterExpression: 'checkoutToken = :token',
      ExpressionAttributeValues: { ':token': checkoutToken }
    }));

    if (scanCheck.Items && scanCheck.Items.length > 0) {
      const existingOrder = scanCheck.Items[0];
      console.log(`Idempotency Hit (Local): Token ${checkoutToken} maps to existing order ${existingOrder.orderId}`);
      return NextResponse.json({
        success: true,
        orderId: existingOrder.orderId,
        gatewayOrderId: existingOrder.gatewayOrderId || '',
        paymentSessionId: existingOrder.paymentSessionId || '',
        amount: existingOrder.pricingSummary?.total || 0,
        keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
        existing: true
      });
    }

    // 2. Server-side Validation: Query catalog to find variant & price
    const catalogResult = await ddbDocClient.send(new GetCommand({
      TableName: DYNAMODB_CATALOG_TABLE,
      Key: { orderId: 'global-catalog' }
    }));

    if (!catalogResult.Item) {
      return NextResponse.json({ success: false, error: 'Outright catalog definitions not configured in database' }, { status: 500 });
    }

    const catalog = catalogResult.Item;
    const variant = catalog.variants?.find((v: any) => v.variantId === variantId);
    if (!variant) {
      return NextResponse.json({ success: false, error: `SKU variant ID "${variantId}" not found in catalog` }, { status: 400 });
    }

    const planPrice = variant.prices[paymentPlan];
    if (!planPrice) {
      return NextResponse.json({ success: false, error: `Invalid payment plan option "${paymentPlan}" for variant` }, { status: 400 });
    }

    const baseAmount = planPrice.price || planPrice.pricePerMonth;
    let shipping = 0;
    let installation = 0;
    let taxRate = 0.18;

    // 3. Server-side Region Lookup
    if (regionId) {
      try {
        const regionResult = await ddbDocClient.send(new GetCommand({
          TableName: DYNAMODB_REGIONS_TABLE,
          Key: { regionId: regionId.trim().toLowerCase() }
        }));
        if (regionResult.Item) {
          shipping = regionResult.Item.deliveryCharge || 0;
          installation = regionResult.Item.installationCharge || 0;
          taxRate = regionResult.Item.localTaxRate || 0.18;
        }
      } catch (err: any) {
        console.warn('Local region lookup failed:', err.message);
      }
    }

    const tax = Math.round(baseAmount * taxRate);
    const amount = baseAmount + shipping + installation;

    const orderId = generateOrderId();
    let gatewayOrderId = '';
    let paymentSessionId = '';

    // Initialize payment gateway
    if (paymentGateway === 'razorpay') {
      const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
      const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
      const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

      try {
        const response = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': authHeader,
          },
          body: JSON.stringify({
            amount: amount * 100, // paise
            currency: 'INR',
            receipt: orderId,
            notes: {
              orderId,
              variantId,
              sku: variant.sku
            }
          }),
        });

        const rzpOrder = await response.json();
        if (rzpOrder.id) {
          gatewayOrderId = rzpOrder.id;
        } else {
          console.error('Razorpay API error response:', rzpOrder);
          return NextResponse.json({ success: false, error: rzpOrder.error?.description || 'Razorpay order creation failed' }, { status: 500 });
        }
      } catch (err) {
        console.error('Razorpay Connection Error:', err);
        return NextResponse.json({ success: false, error: 'Failed to communicate with Razorpay API' }, { status: 500 });
      }

    } else if (paymentGateway === 'cashfree') {
      const appId = process.env.NEXT_PUBLIC_CASHFREE_APP_ID || '';
      const secretKey = process.env.CASHFREE_SECRET_KEY || '';
      const env = process.env.CASHFREE_ENV || 'sandbox';
      const cashfreeUrl = env === 'production' 
        ? 'https://api.cashfree.com/pg/orders' 
        : 'https://sandbox.cashfree.com/pg/orders';

      try {
        const response = await fetch(cashfreeUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-client-id': appId,
            'x-client-secret': secretKey,
            'x-api-version': '2023-08-01',
          },
          body: JSON.stringify({
            order_id: orderId,
            order_amount: amount,
            order_currency: 'INR',
            customer_details: {
              customer_id: `CUST_${phone.replace(/[^a-zA-Z0-9]/g, '')}`,
              customer_name: name,
              customer_email: email || '',
              customer_phone: phone,
            },
            order_meta: {
              return_url: `${originUrl || req.nextUrl.origin}/thank-you?order_id=${orderId}`,
            },
            order_tags: {
              variantId,
              sku: variant.sku
            }
          }),
        });

        const cfOrder = await response.json();
        if (cfOrder.payment_session_id) {
          paymentSessionId = cfOrder.payment_session_id;
          gatewayOrderId = cfOrder.cf_order_id || cfOrder.order_id;
        } else {
          console.error('Cashfree API error response:', cfOrder);
          return NextResponse.json({ success: false, error: cfOrder.message || 'Cashfree order creation failed' }, { status: 500 });
        }
      } catch (err) {
        console.error('Cashfree Connection Error:', err);
        return NextResponse.json({ success: false, error: 'Failed to communicate with Cashfree API' }, { status: 500 });
      }
    }

    // Write Event Store entry: OrderCreated
    const eventTimestamp = new Date().toISOString();
    await ddbDocClient.send(
      new PutCommand({
        TableName: DYNAMODB_ORDER_EVENTS_TABLE,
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
        TableName: DYNAMODB_ORDERS_TABLE,
        Item: orderProjection
      })
    );

    return NextResponse.json({
      success: true,
      orderId,
      gatewayOrderId,
      paymentSessionId,
      amount,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
    });
  }

  return NextResponse.json({ success: false, error: `Invalid action "${action}"` }, { status: 400 });

  } catch (error: any) {
    console.error('Order creation api crash:', error);
    return NextResponse.json({ success: false, error: error.message || 'Server error occurred' }, { status: 500 });
  }
}
