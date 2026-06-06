# 💧 Droppurity Project Architecture & Specifications Guide

This document contains a comprehensive operational blueprint and technical architecture overview of **Droppurity** (Drop Technologies Private Limited). It serves as the primary developer guide for both the Next.js frontend and the serverless backend cloud infrastructure.

---

## 🏗️ System Architecture Overview

Droppurity operates on a decoupled **3-Tier Serverless Microservices Architecture** designed for zero-maintenance overhead, high security, and massive scaling capability.

```
                           ┌──────────────────────────────┐
                           │     Droppurity Frontend      │
                           │      (Netlify Hosting)       │
                           └──────────────┬───────────────┘
                                          │
                                          │ HTTPS / JSON REST
                                          ▼
                           ┌──────────────────────────────┐
                           │      api.droppurity.in       │
                           │   (Amazon API Gateway HTTP)  │
                           └──────────────┬───────────────┘
                                          │
       ┌───────────────────────┬──────────┴────────────┬───────────────────────┐
       │                       │                       │                       │
  POST /auth/*            GET|POST /catalog       POST /order|verify      POST /webhook
       ▼                       ▼                       ▼                       ▼
┌──────────────┐        ┌──────────────┐        ┌──────────────┐        ┌──────────────┐
│  droppurity  │        │  droppurity  │        │  droppurity  │        │  droppurity  │
│  -buy-auth   │        │-buy-catalog  │        │-buy-payments │        │-buy-webhook  │
└──────┬───────┘        └──────┬───────┘        └──────┬───────┘        └──────┬───────┘
       │                       │                       │                       │
       │                       │ Read/Write            │ Read/Write            │ Write
       │                       ▼                       ▼                       ▼
       │               ┌────────────────────────────────────────────────────────┐
       └──────────────►│          DynamoDB Table: `droppurity-orders`           │
                       └────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack & Technologies

### 1. Frontend Client
* **Framework**: React 18.3 & Next.js 15.3 (App Router setup).
* **Styling**: Tailwind CSS & Vanilla CSS modules (`src/app/globals.css`).
* **Animations**: Framer Motion (`motion/react`) for smooth interactive transitions.
* **Component Library**: Radix UI primitives with custom Tailwind styled wrappers (Shadcn UI).
* **State & Forms**: React Hook Form with Zod schema validation.
* **Hosting**: Configured for edge deployment on Netlify or Firebase Hosting.

### 2. Backend Cloud Microservices
* **Runtime**: Node.js (ES Module support, `.mjs` extensions).
* **API Layer**: AWS API Gateway HTTP APIs mapping endpoints directly to backend execution scopes.
* **Compute**: AWS Lambda Functions running in isolation.
* **Database**: AWS DynamoDB utilizing a Single-Table design patterns under the primary key index.
* **Media Management**: ImageKit integration for high-performance CDN storage and dynamic image transformations.
* **AI Features**: Genkit AI (`@genkit-ai/googleai`) for intelligent service and catalog features.

---

## 🗂️ Workspace Directory Structure

```
droppurity.com/
├── .agents/                    # Developer agent workflow logs and settings
├── .idx/                       # Project IDX workspace configuration files
├── docs/                       # Project design requirements and guidelines
│   └── blueprint.md            # Initial UX layout, font selections, and style sheets
├── lambda/                     # Node.js backend source code (deployed as AWS Lambdas)
│   ├── auth-lambda.mjs         # WhatsApp OTP verification, OAuth, and JWT session handling
│   ├── catalog-lambda.mjs      # Product and plan structure management APIs
│   ├── buy-payment-lambda.js   # legacy payment integration functions
│   ├── payments-lambda.mjs     # Active Razorpay / Cashfree order creation & checking
│   ├── webhook-lambda.mjs      # Decoupled verification consumer for payment events
│   └── device-lambda.mjs       # IoT ESP32 kitchen telemetry listener (TDS, pH, filter)
├── public/                     # Static media files, SVGs, screenshots, icons
├── scratch/                    # Testing scripts (not included in runtime compilation)
│   ├── deploy.mjs              # Cloud deployment and config tool scripts
│   ├── verify_hash.js          # Webhook cryptographic testing sandbox
│   └── seed_catalog.js         # Direct database catalog initial provisioner
├── src/                        # Primary frontend client codebase
│   ├── ai/                     # Genkit integration pipelines and models
│   ├── app/                    # Next.js page routing configuration
│   │   ├── [city]/             # Dynamic regional landing routes (SEO optimized)
│   │   ├── buy/                # Outright purchase & configurations page
│   │   └── page.tsx            # Main application homepage
│   ├── components/             # Reusable UI component modules
│   │   ├── droppurity/         # Core domain items (Plan Selection, Simulator, Forms)
│   │   └── ui/                 # Shadcn/Radix components (Dialogs, inputs, buttons)
│   ├── config/                 # Static data sets (blog, cities, localities, translation)
│   └── lib/                    # Helpers, types, hooks, and database client utilities
├── apphosting.yaml             # Firebase App Hosting configurations
├── tailwind.config.ts          # Custom color systems and animation guidelines
└── package.json                # Project dependencies and script endpoints
```

---

## ✨ Core Features & Functionalities

### 1. Dynamic Plan & Pricing Configurator (`/buy` and `/`)
* **Purifier Options**: Users choose between standard **RO+ Smart**, **Copper RO+**, or **Alkaline RO+** systems.
* **Pricing Grid**: Changes dynamically based on chosen purifier type, plan (Basic, Value, Commercial), and tenure (monthly, quarterly, yearly).
* **Exchange Program**: Provides up to ₹5,000 off when returning an old purifier.
* **Modern Premium Styling**: Styled matching clean water themes with gradients, rounded cards, custom pills, and micro-interactive highlights (inspired by modern water brands).

### 2. Interactive Smart App Simulator
An interactive mockup simulating the official mobile app controls is built directly into the homepage (`src/components/droppurity/PurifierSelector.tsx` / `SmartAppSection`):
* **Live Telemetry Indicators**: Dynamic TDS (Parts Per Million) counters and pH balance metrics.
* **Clean Mode (Membrane Flush)**: Simulates a high-pressure membrane purge animation that restores the system's filter health to 98%.
* **Child Lock Toggle**: Locks interactive controls to protect settings.
* **Wave Graphics**: Custom-coded SVG sine wave animations which shift colors between pure (blue) and raw/unsafe (amber).

### 3. Integrated Payment Microservice (`/order`, `/verify`)
* Direct API connections with **Razorpay** and **Cashfree Payment Gateways**.
* Secure backend order creation to eliminate client-side manipulation of price fields.
* Automatic dynamic verification before crediting accounts.

### 4. Decoupled Webhook Consumers (`/webhook`)
* Separate cryptographically authenticated webhook listeners verifying incoming events (`payment.captured`, `PAYMENT_SUCCESS`).
* Protects against fake requests by validating standard HTTP signature headers.

### 5. Multi-City Dynamic SEO Routing (`[city]`)
* Highly optimized location-based structure enabling regional SEO.
* Renders content dynamically tailored for target zones (e.g., specific water quality info, local reviews, local target keywords).

---

## ⚡ Deployment & Running Guide

### Running Locally
To run the frontend Next.js development client locally:
```bash
# Install package dependencies
npm install

# Run the Next.js local development server
npm run dev
```

### AWS Lambda & Cloud Backend Setup

To deploy or update the serverless backend, configure the environment variables inside the AWS Lambda console:

#### 1. Auth Lambda (`droppurity-buy-auth`)
* `JWT_SECRET`: A long secure key for customer token generation.
* `ADMIN_PASSWORD_HASH`: SHA256 hex hash for back-office admin login.
* `WHATSAPP_PHONE_NUMBER_ID` & `WHATSAPP_SYSTEM_USER_ACCESS_TOKEN`: Configuration values enabling automated WhatsApp notifications.

#### 2. Payments Lambda (`droppurity-buy-payments`)
* `CASHFREE_APP_ID` & `CASHFREE_SECRET_KEY`: Client authorization values for Cashfree.
* `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET`: Client authorization values for Razorpay.

#### 3. Webhook Lambda (`droppurity-buy-webhook`)
* `RAZORPAY_WEBHOOK_SECRET` & `CASHFREE_WEBHOOK_SECRET`: Secure strings that must match the configuration within the respective gateway dashboard settings.

#### 4. API Gateway Configuration
Assemble the Lambdas under the custom master domain `api.droppurity.in` utilizing HTTP APIs with active CORS filters allowed for `https://droppurity.in`.
