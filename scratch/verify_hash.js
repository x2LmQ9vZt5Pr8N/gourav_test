import crypto from 'crypto';

const timestamp = "1779538485";
const body = '{"data":{"test_object":{"test_key":"test_value"}},"type":"WEBHOOK","event_time":"2026-05-23T12:14:45.340Z"}';
const expectedSig = "XMdZNef7hv1+GO5JKtNKUNiwmmGkaax9NpYRsbBUzWk=";

const secrets = {
  "Webhook Secret (placeholder)": "placeholder_webhook_secret",
  "Client Secret (placeholder)": "cfsk_ma_test_placeholder_secret_value_here",
  "Lambda Webhook Secret (placeholder)": "placeholder_lambda_webhook_secret"
};

const dataToSign = timestamp + body;

console.log('Concatenated Data to Sign:', dataToSign);
console.log('Expected Signature:', expectedSig);
console.log('\nResults:');

for (const [name, secret] of Object.entries(secrets)) {
  const hash = crypto
    .createHmac('sha256', secret)
    .update(dataToSign)
    .digest('base64');
  
  const match = (hash === expectedSig);
  console.log(`- ${name}:`);
  console.log(`  Generated:  ${hash}`);
  console.log(`  Signature Match: ${match ? '✅ MATCH!' : '❌ MISMATCH'}`);
}
