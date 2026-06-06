import http from 'http';

const LOCAL_URL = 'http://localhost:3000';

function postJson(path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
        'x-api-key': 'droppurity_secure_api_key_2026'
      }
    };

    const req = http.request(options, (res) => {
      let responseBody = '';
      res.on('data', (chunk) => responseBody += chunk);
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            data: JSON.parse(responseBody)
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            data: responseBody
          });
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.write(data);
    req.end();
  });
}

async function runPodFlowTests() {
  console.log('--- STARTING POD & ANOMALY RECONCILIATION FLOW TESTS ---');
  
  // 1. Create a POD Order
  console.log('\n[1] Creating a test order with Pay on Delivery (POD)...');
  const createPayload = {
    action: 'create-order',
    name: 'John Doe POD Test',
    email: 'johndoe@droppurity.com',
    phone: '9876543211',
    address: '123 Main St, Ranchi',
    city: 'Ranchi',
    pincode: '834001',
    variantId: 'G1-BASIC-MIDNIGHTBLACK-2Y',
    paymentPlan: 'full',
    regionId: 'ranchi',
    paymentGateway: 'pod',
    checkoutToken: `token_pod_${Date.now()}_${Math.random()}`
  };

  const createRes = await postJson('/api/buy/order', createPayload);
  console.log(`Response Status: ${createRes.statusCode}`);
  console.log('Response Payload:', JSON.stringify(createRes.data, null, 2));

  if (!createRes.data || !createRes.data.success) {
    console.error('Order creation failed. Aborting tests.');
    return;
  }

  const orderId = createRes.data.orderId;
  const totalAmount = createRes.data.amount;
  console.log(`✓ Order created successfully. OrderId: ${orderId}, Expected Amount: ₹${totalAmount}`);

  // 2. Submit payment with Amount Mismatch Anomaly
  console.log(`\n[2] Simulating payment submission with Amount Mismatch Anomaly...`);
  const mismatchPayload = {
    action: 'submit-pod-payment',
    orderId: orderId,
    paymentMode: 'upi',
    paidAmount: totalAmount - 500, // Discrepancy: paid ₹500 less
    utr: '123456789012',
    deliveryPartnerId: 'partner_ranchi_01',
    screenshotUrl: 'https://images.droppurity.in/pod/mismatch_proof.jpg'
  };

  const mismatchRes = await postJson('/api/buy/order', mismatchPayload);
  console.log(`Response Status: ${mismatchRes.statusCode}`);
  console.log('Response Payload:', JSON.stringify(mismatchRes.data, null, 2));
  console.log(`✓ Result: Should be PAYMENT_ANOMALY_PENDING_APPROVAL.`);

  // 3. Resolve the anomaly manually as admin
  console.log(`\n[3] Simulating Administrative Reconciliation Override...`);
  const resolvePayload = {
    action: 'resolve-anomaly',
    orderId: orderId,
    adminUser: 'finance_manager_ranchi',
    adminRole: 'finance_admin',
    adminNotes: 'Mismatched ₹500 discount adjusted via cash coupon manually verified with bank statements.'
  };

  const resolveRes = await postJson('/api/buy/order', resolvePayload);
  console.log(`Response Status: ${resolveRes.statusCode}`);
  console.log('Response Payload:', JSON.stringify(resolveRes.data, null, 2));
  console.log(`✓ Result: Order should be marked COMPLETED.`);

  // 4. Create another order to test duplicate UTR check
  console.log('\n[4] Creating second test order...');
  const createPayload2 = {
    action: 'create-order',
    name: 'Duplicate UTR Test User',
    email: 'dup@droppurity.com',
    phone: '9876543212',
    address: '456 Main St, Ranchi',
    city: 'Ranchi',
    pincode: '834001',
    variantId: 'G1-BASIC-MIDNIGHTBLACK-2Y',
    paymentPlan: 'full',
    regionId: 'ranchi',
    paymentGateway: 'pod',
    checkoutToken: `token_pod_${Date.now()}_${Math.random()}`
  };

  const createRes2 = await postJson('/api/buy/order', createPayload2);
  const orderId2 = createRes2.data.orderId;
  const totalAmount2 = createRes2.data.amount;
  console.log(`✓ Second order created. OrderId: ${orderId2}`);

  // Submit payment with DUPLICATE UTR (reusing the UTR '123456789012' from before)
  console.log(`\n[5] Simulating payment submission with Duplicate UTR Anomaly...`);
  const dupPayload = {
    action: 'submit-pod-payment',
    orderId: orderId2,
    paymentMode: 'upi',
    paidAmount: totalAmount2,
    utr: '123456789012', // Reused UTR!
    deliveryPartnerId: 'partner_ranchi_01'
  };

  const dupRes = await postJson('/api/buy/order', dupPayload);
  console.log(`Response Status: ${dupRes.statusCode}`);
  console.log('Response Payload:', JSON.stringify(dupRes.data, null, 2));
  console.log(`✓ Result: Should be PAYMENT_ANOMALY_PENDING_APPROVAL with duplicate check details.`);

  // Submit payment with CORRECT format and unique UTR
  console.log(`\n[6] Submitting a valid doorstep payment for the second order...`);
  const validPayload = {
    action: 'submit-pod-payment',
    orderId: orderId2,
    paymentMode: 'upi',
    paidAmount: totalAmount2,
    utr: '987654321098', // Unique and valid 12-digit UTR!
    deliveryPartnerId: 'partner_ranchi_02'
  };

  const validRes = await postJson('/api/buy/order', validPayload);
  console.log(`Response Status: ${validRes.statusCode}`);
  console.log('Response Payload:', JSON.stringify(validRes.data, null, 2));
  console.log(`✓ Result: Should be COMPLETED directly.`);
  
  console.log('\n--- POD & ANOMALY RECONCILIATION FLOW TESTS COMPLETED ---');
}

runPodFlowTests().catch(err => {
  console.error('Error running test flow:', err);
});
