# 🌌 Droppurity Enterprise Serverless Architecture Guide
### Brand: **Drop Technologies Private Limited**
### Core Microservice Suite (`api.droppurity.in`)

This advanced technical blueprint details the enterprise-grade configurations for high-performance, security-hardened serverless execution of the **Droppurity** ecosystem. It serves as a master runbook for mapping out DynamoDB single-table structures, AWS Secrets Manager key vaults, CloudWatch telemetry systems, and API Gateway rate-limiting policies.

---

## 🗄️ 1. Single-Table DynamoDB Schema Design
To achieve sub-millisecond response times, eliminate high-maintenance multi-table joins, and enforce zero-Scan policies, we consolidate all resources inside a single DynamoDB table named `droppurity-orders`.

### Primary Key Mappings
The partition key `orderId` is used abstractly to uniquely identity items under partition prefixes.

| Entity Type | Partition Key (`orderId` Format) | Attributes | Description |
|---|---|---|---|
| **User Profile** | `USER#<phone_or_email>` | `role`, `name`, `email`, `phone`, `picture`, `updatedAt` | Customer profiles and identity parameters. |
| **Order Details** | `ORD#<orderId>` | `name`, `email`, `phone`, `purifierId`, `totalAmount`, `paymentGateway`, `paymentStatus`, `createdAt` | Purifier purchase history, Gateway session status logs. |
| **IoT Device** | `DEV#<deviceId>` | `tdsInput`, `tdsOutput`, `pH`, `totalFlowLitres`, `filterLifePercent`, `subscriptionStatus`, `lockCommand`, `lastSyncedAt` | Kitchen-installed ESP32 purifier telemetry. |
| **OTP Auth Code** | `OTP#<phone>` | `otpHash`, `expiresAt`, `createdAt` | Temporary random 6-digit verification numbers (TTL-bound). |
| **Refresh Session** | `REFRESH#<token>` | `sub`, `expiresAt`, `createdAt` | Long-lived JWT regeneration sessions (30 days TTL). |

### Zero-Scan Index Search Patterns

By removing the highly dangerous `dynamodb:Scan` IAM permission, all API Gateway pathways run strictly on fast index reads:

*   **Fetching specific order**:
    ```javascript
    const response = await ddbDocClient.send(new GetCommand({
      TableName: 'droppurity-orders',
      Key: { orderId: 'ORD_1779393617' }
    }));
    ```
*   **Retrieving user details**:
    ```javascript
    const response = await ddbDocClient.send(new GetCommand({
      TableName: 'droppurity-orders',
      Key: { orderId: 'USER#+919876543210' }
    }));
    ```
*   **Syncing IoT Telemetry**:
    ```javascript
    const response = await ddbDocClient.send(new PutCommand({
      TableName: 'droppurity-orders',
      Item: {
        orderId: 'DEV#ESP32_KITCHEN_001',
        tdsOutput: 45,
        pH: 7.2,
        lockCommand: false
      }
    }));
    ```

---

## 🤫 2. AWS Secrets Manager Integration
To avoid exposing sensitive API credentials (such as Razorpay Key Secrets, Cashfree Keys, and JWT Secrets) in plaintext Lambda environment variables, utilize **AWS Secrets Manager** to inject credentials securely at runtime.

### Storing Credentials in Secret Vaults
Create a secret named `droppurity/backend/secrets` in AWS Secrets Manager:
```json
{
  "JWT_SECRET": "your-extremely-secure-hs256-signature-key-2026",
  "RAZORPAY_KEY_SECRET": "rzp_live_secret_key_string",
  "CASHFREE_SECRET_KEY": "cf_live_secret_key_string",
  "WHATSAPP_SYSTEM_USER_ACCESS_TOKEN": "facebook_developer_access_token"
}
```

### Retrieving Credentials Dynamically Inside Lambdas
Utilize the zero-dependency SDK v3 native client (`@aws-sdk/client-secrets-manager`) to load credentials with local caching:

```javascript
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

const secretsClient = new SecretsManagerClient({ region: "ap-south-1" });
let cachedSecrets = null;

async function getSecrets() {
  if (cachedSecrets) return cachedSecrets;

  try {
    const response = await secretsClient.send(
      new GetSecretValueCommand({ SecretId: "droppurity/backend/secrets" })
    );
    cachedSecrets = JSON.parse(response.SecretString);
    return cachedSecrets;
  } catch (err) {
    console.error("Secrets Manager fetch failure:", err);
    throw err;
  }
}

// Inside your Lambda handler:
// const secrets = await getSecrets();
// const razorpaySecret = secrets.RAZORPAY_KEY_SECRET;
```

---

## 🛡️ 3. API Gateway Throttling & Rate Limiting
To defend the auth and payments routes against distributed denial-of-service (DDoS) campaigns and automated OTP brute-force scripts:

### Token Bucket Algorithm Throttling
Configure Amazon API Gateway HTTP stage throttling parameters under `api.droppurity.in`:

*   **Default Route Limits**:
    *   **Rate (sustained limit)**: `50 requests per second`
    *   **Burst (bucket capacity)**: `100 requests`
*   **Highly Vulnerable Auth Routers (`/auth/otp/*`, `/auth/google`)**:
    *   Set strict custom route overrides:
    *   **Rate**: `5 requests per second`
    *   **Burst**: `10 requests`

### Custom Error Responses
When a client exceeds limits, API Gateway automatically intercepts the request and issues a clean standard header:
```json
HTTP/1.1 429 Too Many Requests
Content-Type: application/json

{
  "message": "Too Many Requests. Rate limit exceeded. Please backoff and retry shortly."
}
```

---

## 📈 4. CloudWatch Metric & Telemetry Alarms
Configure active monitoring on system telemetry to catch infrastructure latency and external API failures instantly.

### Recommended Alarms Dashboard

#### 1. Lambda Failure Threshold Alarm
*   **Metric Name**: `Errors`
*   **Statistic**: `Sum`
*   **Evaluation Period**: `5 minutes`
*   **Threshold**: `> 1` (Triggers if any microservice crashes).
*   **Target SNS Topic**: `droppurity-admin-alerts` (Delivers direct SMS or Slack notification).

#### 2. Payment Webhook Outage Alarm
*   **Metric Name**: `5XXError` (On route `/webhook`)
*   **Statistic**: `Average`
*   **Evaluation Period**: `5 minutes`
*   **Threshold**: `> 0` (Immediate trigger if Razorpay/Cashfree webhook delivery returns HTTP 500).

#### 3. DynamoDB Read/Write Throttle Alarm
*   **Metric Name**: `ReadThrottleEvents` / `WriteThrottleEvents`
*   **Statistic**: `Sum`
*   **Evaluation Period**: `1 minute`
*   **Threshold**: `> 0` (Alerts if on-demand scaling encounters regional partition latency).

---

## 🧪 5. Cryptographic Signature Validation Reference
For reference, webhook matching uses the following secure hashing operations:

*   **Razorpay**: Hmac-SHA256 of raw stringified payload with signature.
*   **Cashfree**: Hmac-SHA256 of timestamp header prepended to the raw stringified payload.

These calculations are executed natively inside the high-performance `droppurity-buy-webhook` microservice.
