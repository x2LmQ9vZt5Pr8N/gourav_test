# 🌩️ AWS Serverless Microservices Deployment Guide
### Brand: **Drop Technologies Private Limited**
### Domain: `api.droppurity.in`

This comprehensive production-grade blueprint outlines the exact steps to deploy, configure, and secure the separate microservice architecture for the Droppurity outright purchase configurator (`/buy`).

---

## 🏗️ 3-Tier Microservices Architecture Overview

```
                          ┌──────────────────────────────┐
                          │     Droppurity Frontend      │
                          │      (Netlify Hosting)       │
                          └──────────────┬───────────────┘
                                         │
                                         │ HTTPS / JSON
                                         ▼
                          ┌──────────────────────────────┐
                          │      api.droppurity.in       │
                          │   (Amazon API Gateway HTTP)  │
                          └──────────────┬───────────────┘
                                         │
                      ┌───────────────────────┼───────────────────────┐
                  │                       │                       │
  POST /auth/*    GET|POST /catalog  POST /order|verify  POST /webhook  POST /device/*
        ▼                 ▼               ▼              ▼             ▼
┌──────────────┐   ┌──────────────┐   ┌──────────────┐ ┌──────────────┐┌──────────────┐
│  droppurity  │   │  droppurity  │   │  droppurity  │ │  droppurity  ││  droppurity  │
│  -buy-auth   │   │-buy-catalog  │   │-buy-payments │ │-buy-webhook  ││ -buy-device  │
└──────┬───────┘   └──────┬───────┘   └──────┬───────┘ └──────┬───────┘└──────┬───────┘
       │                  │                  │                │               │
       │                  │ Read/Write       │ Read/Write     │ Write         │ Read/Write
       │                  ▼                  ▼                ▼               ▼
       │            ┌──────────────────────────────────────────────────────────┐
       └───────────►│            DynamoDB Table: `droppurity-orders`           │
                    └──────────────────────────────────────────────────────────┘
```

By decoupling these services, you ensure **maximum security**, **independent scalability**, and **isolated microservice boundaries**:
1. **Catalog Lambda (`droppurity-buy-catalog`)**: Publicly serves the models/pricing config and securely processes administrative updates.
2. **Payments Lambda (`droppurity-buy-payments`)**: Handles order generation and client-side payment verification.
3. **Webhook Lambda (`droppurity-buy-webhook`)**: Decoupled cryptographic verification consumer for Razorpay and Cashfree webhooks.
4. **Auth Lambda (`droppurity-buy-auth`)**: Manages customer OTP delivery (WhatsApp Cloud API integration), Google OAuth validation, refresh token rotations, and secure administrative JWTs.
5. **Device Lambda (`droppurity-buy-device`)**: Syncs real-time ESP32 kitchen telemetry (TDS, pH, filter health) and manages subscription status.
6. **DynamoDB Single-Table Design**: Avoids partition costs by holding all user profiles, refresh states, orders, and device statuses under a single index in `droppurity-orders` with zero-Scan strict partition key queries.

---

## 📊 Step 1: AWS DynamoDB Setup

1. Open the **AWS Console** and search for **DynamoDB**.
2. Click **Create table** and set:
   - **Table name**: `droppurity-orders`
   - **Partition key (PK)**: `orderId` (Type: **String**)
   - **Sort key**: *Leave blank*
3. Under **Table settings**, select **Customized settings**:
   - **Capacity calculator**: **On-demand** (Pay-as-you-go; free tier eligible, charges zero when idle).
4. Click **Create table**.

---

## 🔐 Step 2: Configure IAM Execution Roles

To grant our Lambdas granular, safe privileges without exposing any credentials:

1. Open **IAM** in the AWS Console, click **Policies** in the left sidebar, and click **Create policy**.
2. Select the **JSON** tab and paste the following configuration:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
        {
          "Effect": "Allow",
          "Action": [
            "dynamodb:GetItem",
            "dynamodb:PutItem",
            "dynamodb:UpdateItem",
            "dynamodb:DeleteItem",
            "dynamodb:Query"
          ],
          "Resource": "arn:aws:dynamodb:*:*:table/droppurity-orders"
        },
       {
         "Effect": "Allow",
         "Action": [
           "logs:CreateLogGroup",
           "logs:CreateLogStream",
           "logs:PutLogEvents"
         ],
         "Resource": "arn:aws:logs:*:*:*"
       }
     ]
   }
   ```
3. Click **Next**, name the policy `DroppurityMicroservicesPolicy`, and click **Create policy**.
4. In the left sidebar, click **Roles**, and click **Create role**.
5. Choose **AWS service** -> **Lambda** as the trusted entity. Click **Next**.
6. Search and select `DroppurityMicroservicesPolicy` and `AWSLambdaBasicExecutionRole`. Click **Next**.
7. Name the role `DroppurityMicroserviceRole` and click **Create role**.

---

## ⚡ Step 3: Deploy the Five Lambda Functions

Repeat these steps in the **Lambda** console for each of the five decoupled microservices:

### 1. Auth Microservice (`droppurity-buy-auth`)
- **Name**: `droppurity-buy-auth`
- **Runtime**: **Node.js 18.x** or **20.x** (ES Module support)
- **Role**: `DroppurityMicroserviceRole`
- **Code source**: Copy-paste the exact content of [auth-lambda.mjs](file:///e:/DROPPURITY.IN/lambda/auth-lambda.mjs).
- **Environment Variables**:
  - `DYNAMODB_TABLE_NAME`: `droppurity-orders`
  - `JWT_SECRET`: A long, highly secure random key for signature generation (e.g. `d41d8cd98f00b204e9800998ecf8427e`).
  - `ADMIN_PASSWORD_HASH`: SHA256 hex hash of your admin password (default fallback: `DroppurityAdmin2026`).
  - `WHATSAPP_PHONE_NUMBER_ID`: The unique Phone Number ID from your Facebook Developer Console (Optional - enables WhatsApp OTP).
  - `WHATSAPP_SYSTEM_USER_ACCESS_TOKEN`: The permanent System User Access Token from Facebook Business Suite (Optional - enables WhatsApp OTP).
  - `GOOGLE_CLIENT_ID`: Your Google Web Client ID (Optional - enforces Google OAuth aud verification parameter).
- Click **Deploy**.

### 2. Catalog Microservice (`droppurity-buy-catalog`)
- **Name**: `droppurity-buy-catalog`
- **Runtime**: **Node.js 18.x** or **20.x**
- **Role**: `DroppurityMicroserviceRole`
- **Code source**: Copy-paste the exact content of [catalog-lambda.mjs](file:///e:/DROPPURITY.IN/lambda/catalog-lambda.mjs).
- **Environment Variables**:
  - `DYNAMODB_TABLE_NAME`: `droppurity-orders`
  - `JWT_SECRET`: Must exactly match the key configured on the Auth Lambda.
- Click **Deploy**.

### 3. Payments Microservice (`droppurity-buy-payments`)
- **Name**: `droppurity-buy-payments`
- **Runtime**: **Node.js 18.x** or **20.x**
- **Role**: `DroppurityMicroserviceRole`
- **Code source**: Copy-paste the exact content of [payments-lambda.mjs](file:///e:/DROPPURITY.IN/lambda/payments-lambda.mjs).
- **Environment Variables**:
  - `DYNAMODB_TABLE_NAME`: `droppurity-orders`
  - `RAZORPAY_KEY_ID`: Your active Razorpay Key ID
  - `RAZORPAY_KEY_SECRET`: Your Razorpay Secret Key
  - `CASHFREE_APP_ID`: Your active Cashfree Merchant App ID
  - `CASHFREE_SECRET_KEY`: Your Cashfree Secret API Key
  - `CASHFREE_ENV`: `production` or `sandbox` (defaults to sandbox)
- Click **Deploy**.

### 4. Webhook Microservice (`droppurity-buy-webhook`)
- **Name**: `droppurity-buy-webhook`
- **Runtime**: **Node.js 18.x** or **20.x**
- **Role**: `DroppurityMicroserviceRole`
- **Code source**: Copy-paste the exact content of [webhook-lambda.mjs](file:///e:/DROPPURITY.IN/lambda/webhook-lambda.mjs).
- **Environment Variables**:
  - `DYNAMODB_TABLE_NAME`: `droppurity-orders`
  - `RAZORPAY_WEBHOOK_SECRET`: Secret token configured in the Razorpay Webhooks dashboard.
  - `CASHFREE_WEBHOOK_SECRET`: Secret token configured in Cashfree Webhooks dashboard.
- Click **Deploy**.

### 5. Device IoT Microservice (`droppurity-buy-device`)
- **Name**: `droppurity-buy-device`
- **Runtime**: **Node.js 18.x** or **20.x**
- **Role**: `DroppurityMicroserviceRole`
- **Code source**: Copy-paste the exact content of [device-lambda.mjs](file:///e:/DROPPURITY.IN/lambda/device-lambda.mjs).
- **Environment Variables**:
  - `DYNAMODB_TABLE_NAME`: `droppurity-orders`
  - `REQUIRE_DEVICE_SIGNATURE`: `true` or `false` (optional signature requirement verification).
- Click **Deploy**.

---

## 🔗 Step 4: Provision API Gateway & Route Configuration

To compile these independent Lambdas under the master domain `api.droppurity.in`:

1. Search for **API Gateway** in the AWS Console, click **Create API**, and choose **HTTP API** (fastest, optimized, low latency).
2. Name the API `droppurity-buy-api` and click **Next**.
3. Skip default routes and click **Next**.
4. Set the Stage name to `$default` and ensure **Auto-deploy** is **enabled**. Click **Next** and **Create**.
5. **Configure CORS**:
   - In the API Gateway sidebar, click **CORS**.
   - Set **Access-Control-Allow-Origin** to `*` (or `https://droppurity.in` to block external clients).
   - Set **Access-Control-Allow-Headers** to `Content-Type,Authorization`.
   - Set **Access-Control-Allow-Methods** to `OPTIONS,GET,POST`.
   - Click **Save**.
6. **Create Routes & Integrations**:
   - Click **Routes** under the API configuration menu, then click **Create**.
   - Register the following routes:

| HTTP Method | Route Path | Integration Target (Lambda) |
|---|---|---|
| `POST` | `/auth` | `droppurity-buy-auth` |
| `POST` | `/auth/otp/send` | `droppurity-buy-auth` |
| `POST` | `/auth/otp/verify` | `droppurity-buy-auth` |
| `POST` | `/auth/google` | `droppurity-buy-auth` |
| `POST` | `/auth/refresh` | `droppurity-buy-auth` |
| `GET` | `/catalog` | `droppurity-buy-catalog` |
| `POST` | `/catalog` | `droppurity-buy-catalog` |
| `POST` | `/order` | `droppurity-buy-payments` |
| `POST` | `/verify` | `droppurity-buy-payments` |
| `POST` | `/webhook` | `droppurity-buy-webhook` |
| `POST` | `/device/sync` | `droppurity-buy-device` |
| `GET` | `/device/status` | `droppurity-buy-device` |

   - After creating each route, click **Attach integration**, choose **Lambda function**, and map it to the corresponding microservice targets listed above.

---

## 🌐 Step 5: Custom Domain Setup (`api.droppurity.in`)

To secure the endpoints under your official custom domain using HTTPS only:

1. Search for **AWS Certificate Manager (ACM)** in the AWS Console.
2. Click **Request certificate**, choose **Request a public certificate**, set **Fully qualified domain name** to `api.droppurity.in`, and select **DNS validation**. Click **Request**.
3. Create the CNAME validation record in your Domain Registrar (Cloudflare, GoDaddy, etc.) to validate your ownership and issue the SSL certificate.
4. Once issued, return to **API Gateway** and click **Custom domain names** in the left sidebar.
5. Click **Create, set:**
   - **Domain name**: `api.droppurity.in`
   - **Endpoint type**: **Regional**
   - **ACM certificate**: Select the `api.droppurity.in` certificate we just created.
6. Click **Create domain name**.
7. Under the **API mappings** tab for the custom domain, click **Configure API mappings**:
   - **API**: `droppurity-buy-api`
   - **Stage**: `$default`
   - **Path**: *Leave blank (root routing)*
   - Click **Save**.
8. Copy the **API Gateway domain name** target (e.g., `d-xxxxxxxxxx.execute-api.ap-south-1.amazonaws.com`).
9. Go to your Domain Registrar's DNS panel and create a **CNAME record**:
   - **Name**: `api`
   - **Target**: Paste the copied API Gateway domain name.
   - **Proxy**: Set to **DNS Only** (if using Cloudflare) to allow AWS ACM certificate auto-renewals.

---

## 🕸️ Step 6: Payment Webhook Registrations

To capture successful transfers automatically and update customer orders dynamically via webhooks:

### 1. Razorpay Webhooks Setup
- Navigate to your **Razorpay Dashboard** -> **Settings** -> **Webhooks**.
- Click **Add New Webhook**.
- Set **Webhook URL**: `https://api.droppurity.in/webhook`
- Set **Secret**: Enter a secure random string (must match `RAZORPAY_WEBHOOK_SECRET` in your Webhook Lambda).
- Under **Active Events**, select:
  - `payment.captured`
  - `order.paid`
- Click **Save**.

### 2. Cashfree Webhooks Setup
- Navigate to your **Cashfree Dashboard** -> **Developer Tools** -> **Webhooks**.
- Click **Add Webhook** / configure the PG Webhook.
- Set **Webhook URL**: `https://api.droppurity.in/webhook`
- Set **Secret Key / Signature Verification Secret** to match your Webhook Lambda variable `CASHFREE_WEBHOOK_SECRET`.
- Under events, toggle `PAYMENT_SUCCESS` and `ORDER_PAID` active.
- Click **Save**.

---

## 🚀 Step 7: Decoupled Frontend Deployment (Netlify)

Since the frontend is entirely separated from the backend cloud microservices, it is highly optimized for serverless edge compilation on Netlify:

1. Open your Netlify Dashboard and go to your **Site settings** -> **Environment variables**.
2. Add the dynamic API Gateway URL pointing to the custom domain:
   - **Key**: `NEXT_PUBLIC_BUY_API_URL`
   - **Value**: `https://api.droppurity.in`
3. Trigger a production build. Next.js will compile pages statically at the edge, utilizing the client's browser to execute secure HTTPS REST transactions directly with `api.droppurity.in`!

**Benefits of this setup**:
- **Zero Exposed Secrets**: AWS API Keys, database credentials, Razorpay Key Secrets, and Cashfree tokens exist strictly within AWS Lambda KMS environments, never exposing a single byte to the Netlify client-side browser!
- **Isolated Rent Boundaries**: The entire outright purchase configurator (`/buy`) functions independently without altering or touching the `/rent` route patterns!
- **Auto-Seeding Catalog**: The very first time the GET `/catalog` API triggers (locally or live), the Catalog Lambda automatically provisions the full default price layout (RO+, active copper, and alkaline models) directly to DynamoDB!
