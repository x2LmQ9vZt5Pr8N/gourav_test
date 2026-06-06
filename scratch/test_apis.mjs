import https from 'https';

const API_ENDPOINT = 'https://cmbey1jlu5.execute-api.ap-south-1.amazonaws.com';

function makePost(path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const options = {
      hostname: 'cmbey1jlu5.execute-api.ap-south-1.amazonaws.com',
      port: 443,
      path: path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length,
        'x-api-key': 'droppurity_secure_api_key_2026'
      }
    };

    const req = https.request(options, (res) => {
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

async function runTests() {
  console.log('⚡ Initiating Live Payment Gateway Integration Tests on Deployed AWS Infrastructure...\n');

  // Test 1: Razorpay Order Creation Route
  console.log('Test 1: Triggering Razorpay Order Initiation POST /order...');
  const rzpPayload = {
    name: 'Droppurity Live Test',
    email: 'test@droppurity.in',
    phone: '+919999999999',
    address: 'Drop Technologies HQ, Bengaluru',
    city: 'Bengaluru',
    pincode: '560001',
    purifierId: 'droppurity-ro-plus',
    purifierName: 'Droppurity RO+',
    colorId: 'midnight-black',
    colorName: 'Midnight Black',
    warrantyId: '2y',
    warrantyName: '2 Years Care',
    totalAmount: '6999',
    paymentGateway: 'razorpay'
  };

  try {
    const res1 = await makePost('/order', rzpPayload);
    console.log(`[STATUS ${res1.statusCode}]: Razorpay Response:`, JSON.stringify(res1.data, null, 2));
  } catch (err) {
    console.error('Razorpay test failed:', err);
  }

  console.log('\n----------------------------------------\n');

  // Test 2: Cashfree Order Creation Route
  console.log('Test 2: Triggering Cashfree Order Initiation POST /order...');
  const cfPayload = {
    name: 'Droppurity Live Test',
    email: 'test@droppurity.in',
    phone: '+919999999999',
    address: 'Drop Technologies HQ, Bengaluru',
    city: 'Bengaluru',
    pincode: '560001',
    purifierId: 'droppurity-alkaline',
    purifierName: 'Droppurity Alkaline',
    colorId: 'arctic-white',
    colorName: 'Arctic White',
    warrantyId: '2y',
    warrantyName: '2 Years Care',
    totalAmount: '9999',
    paymentGateway: 'cashfree'
  };

  try {
    const res2 = await makePost('/order', cfPayload);
    console.log(`[STATUS ${res2.statusCode}]: Cashfree Response:`, JSON.stringify(res2.data, null, 2));
  } catch (err) {
    console.error('Cashfree test failed:', err);
  }
}

runTests();
