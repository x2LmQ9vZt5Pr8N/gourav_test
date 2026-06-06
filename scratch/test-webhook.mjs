/**
 * Webhook / Lambda Endpoint Test Script
 * Tests: order creation, verify (success + failure), connectivity
 */

const LAMBDA_URL = 'https://cmbey1jlu5.execute-api.ap-south-1.amazonaws.com';
const API_KEY = 'droppurity_secure_api_key_2026';

async function testEndpoint(label, path, body) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`TEST: ${label}`);
  console.log(`URL: ${LAMBDA_URL}${path}`);
  console.log(`${'='.repeat(60)}`);
  
  try {
    const res = await fetch(`${LAMBDA_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
      },
      body: JSON.stringify(body),
    });
    
    const data = await res.json();
    console.log(`Status: ${res.status}`);
    console.log(`Response:`, JSON.stringify(data, null, 2));
    return { status: res.status, data };
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return { error: err.message };
  }
}

async function testNoApiKey(label, path, body) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`TEST: ${label} (NO API KEY - should return 401)`);
  console.log(`${'='.repeat(60)}`);
  
  try {
    const res = await fetch(`${LAMBDA_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    
    const data = await res.json();
    console.log(`Status: ${res.status}`);
    console.log(`Response:`, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
  }
}

async function main() {
  console.log('🔍 Droppurity Lambda Webhook Test Suite');
  console.log(`Testing: ${LAMBDA_URL}`);
  console.log(`API Key: ${API_KEY.substring(0, 10)}...`);
  
  // Test 1: API Key protection
  await testNoApiKey('Auth Guard', '/verify', { orderId: 'TEST_123', paymentGateway: 'razorpay' });
  
  // Test 2: Razorpay verify with missing payment fields (simulates dismiss/cancel)
  await testEndpoint('Razorpay Verify - Cancel/Dismiss (no payment fields)', '/verify', {
    action: 'verify-payment',
    orderId: 'TEST_FAKE_ORDER',
    paymentGateway: 'razorpay',
  });
  
  // Test 3: Razorpay verify with fake signature
  await testEndpoint('Razorpay Verify - Invalid Signature', '/verify', {
    action: 'verify-payment',
    orderId: 'TEST_FAKE_ORDER',
    paymentGateway: 'razorpay',
    razorpay_order_id: 'order_fake123',
    razorpay_payment_id: 'pay_fake456',
    razorpay_signature: 'invalid_signature_abc',
  });
  
  // Test 4: Cashfree verify with non-existent order (simulates cancel)
  await testEndpoint('Cashfree Verify - Non-existent Order', '/verify', {
    action: 'verify-payment',
    orderId: 'TEST_FAKE_CASHFREE',
    paymentGateway: 'cashfree',
  });
  
  // Test 5: Test order creation path
  await testEndpoint('Order Endpoint - Missing Fields', '/order', {
    action: 'create-order',
    name: 'Test User',
    paymentGateway: 'razorpay',
  });
  
  // Test 6: Verify endpoint with missing gateway
  await testEndpoint('Verify - Missing Gateway', '/verify', {
    action: 'verify-payment',
    orderId: 'TEST_123',
  });

  console.log(`\n${'='.repeat(60)}`);
  console.log('✅ All webhook tests completed');
  console.log(`${'='.repeat(60)}`);
}

main().catch(console.error);
