# ARKOO Automated Lead Management Workflow

This guide provides a complete, production-ready architecture and implementation plan for ARKOO's automated lead management system. It covers the end-to-end webhook workflow, Google API integrations, error handling, security, and deployment.

## 1. Architecture Overview

The system uses a webhook-driven architecture to instantly process incoming leads, ensuring data is securely stored in Google Sheets and the sales team is immediately notified via email.

```mermaid
sequenceDiagram
    autonumber
    participant Source as Lead Source (Website/Ads)
    participant Webhook as Webhook Server (Node.js)
    participant Sheets as Google Sheets API
    participant Gmail as Gmail (SMTP/API)
    
    Source->>Webhook: POST /api/webhooks/leads (JSON)
    activate Webhook
    Webhook->>Webhook: Validate Payload & Authenticate
    Webhook->>Webhook: Check Duplicate & Sanitize
    
    alt Invalid Payload or Unauthorized
        Webhook-->>Source: 400 Bad Request / 401 Unauthorized
    else Valid Payload
        Webhook->>Sheets: Append Row (Service Account Auth)
        Sheets-->>Webhook: Success (Row ID)
        
        Webhook->>Gmail: Send HTML Email Notification
        Gmail-->>Webhook: Success (Message ID)
        
        Webhook-->>Source: 200 OK (Processed Successfully)
    end
    deactivate Webhook
```

### The Workflow:
1. **Lead Generation**: A user submits a form on the ARKOO website or via an ad platform.
2. **Webhook Trigger**: The platform sends a POST request with the lead data to our Webhook Server.
3. **Validation & Security**: The server verifies the webhook secret, sanitizes the data, and checks for duplicates.
4. **Google Sheets Update**: The server connects securely to the Google Sheets API and appends a new row to the ARKOO database.
5. **Email Automation**: The server formats a professional HTML email and sends it to the sales team (`newleadnotification001@gmail.com`).

---

## 2. Prerequisites & Setup

To securely connect your backend to Google Services without manual login prompts, you need to set up a Google Cloud Project.

### Step 2.1: Google Sheets Setup
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project named `ARKOO-Lead-Automation`.
3. Navigate to **APIs & Services > Library** and enable the **Google Sheets API**.
4. Go to **APIs & Services > Credentials**.
5. Click **Create Credentials > Service Account**. Name it `arkoo-sheets-worker`.
6. Once created, click on the Service Account, go to the **Keys** tab, and select **Add Key > Create New Key (JSON)**. Download this file (keep it secure).
7. **Crucial Step**: Open your downloaded JSON file, copy the `client_email` address. Go to your [ARKOO Google Sheet](https://docs.google.com/spreadsheets/d/1TphG3jI0yCdI7Ey6sbwhlfu1K51lPkWNQYSNKby__fY/edit?usp=sharing), click **Share**, and grant this email **Editor** access.

### Step 2.2: Gmail Setup (App Password)
For sending emails from a standard Gmail account (`newleadnotification001@gmail.com`) reliably:
1. Log into the `newleadnotification001@gmail.com` account.
2. Go to **Manage your Google Account > Security**.
3. Enable **2-Step Verification** (if not already enabled).
4. Search for **App Passwords** in the Security settings.
5. Create a new App Password named `ARKOO Webhook Server`.
6. Copy the generated 16-character password. You will use this in your environment variables.

---

## 3. Webhook Payload Structure

### Sample Request Payload (Incoming)
The source system should send a `POST` request with a JSON body:

```json
{
  "lead_id": "L-847593",
  "customer_name": "Rajesh Kumar",
  "phone_number": "+91 9876543210",
  "email_address": "rajesh.kumar@example.com",
  "project_location": "Pune, Maharashtra",
  "project_type": "PEB Structure",
  "project_area_sqft": 15000,
  "estimated_budget": "₹50L - ₹1Cr",
  "completion_timeline": "3-6 Months",
  "qualification_status": "HOT",
  "customer_requirements": "Looking for a turnkey PEB warehouse solution including foundation work."
}
```

### Sample Response Payload (Outgoing)
```json
{
  "status": "success",
  "message": "Lead processed successfully",
  "data": {
    "lead_id": "L-847593",
    "sheet_updated": true,
    "email_sent": true
  }
}
```

---

## 4. Production-Ready Backend Implementation (Node.js)

Below is a complete, modular Express.js implementation. It uses `googleapis` for Sheets and `nodemailer` for sending emails.

### 4.1. Environment Variables (`.env`)
```env
PORT=3000
WEBHOOK_SECRET=your_super_secret_token_here

# Google Sheets Config
GOOGLE_SPREADSHEET_ID=1TphG3jI0yCdI7Ey6sbwhlfu1K51lPkWNQYSNKby__fY
GOOGLE_SERVICE_ACCOUNT_EMAIL=arkoo-sheets-worker@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYour\nPrivate\nKey\nHere\n-----END PRIVATE KEY-----\n"

# Email Config
SMTP_USER=newleadnotification001@gmail.com
SMTP_PASS=your_16_char_app_password
```

### 4.2. Dependencies
```bash
npm install express body-parser googleapis nodemailer dotenv zod
```

### 4.3. The Implementation (`server.js`)

```javascript
require('dotenv').config();
const express = require('express');
const { google } = require('googleapis');
const nodemailer = require('nodemailer');
const { z } = require('zod');

const app = express();
app.use(express.json());

// 1. Validation Schema (Zod)
const leadSchema = z.object({
  lead_id: z.string().optional(),
  customer_name: z.string().min(1, "Name is required"),
  phone_number: z.string().min(1, "Phone is required"),
  email_address: z.string().email("Invalid email"),
  project_location: z.string(),
  project_type: z.string(),
  project_area_sqft: z.number().or(z.string()),
  estimated_budget: z.string(),
  completion_timeline: z.string(),
  qualification_status: z.enum(['HOT', 'WARM', 'COLD']),
  customer_requirements: z.string()
});

// 2. Setup Google Sheets API Client
const sheetsAuth = new google.auth.JWT(
  process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  null,
  process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  ['https://www.googleapis.com/auth/spreadsheets']
);
const sheets = google.sheets({ version: 'v4', auth: sheetsAuth });

// 3. Setup Nodemailer (Gmail)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// 4. In-Memory Duplicate Cache (Use Redis for multi-instance scaling)
const processedLeads = new Set();

// 5. Webhook Endpoint
app.post('/api/webhooks/leads', async (req, res) => {
  try {
    // SECURITY: Verify Webhook Secret (Authorization Header)
    const authHeader = req.headers['authorization'];
    if (authHeader !== `Bearer ${process.env.WEBHOOK_SECRET}`) {
      return res.status(401).json({ error: "Unauthorized request" });
    }

    // VALIDATION: Validate incoming payload
    const parsedData = leadSchema.safeParse(req.body);
    if (!parsedData.success) {
      return res.status(400).json({ error: "Invalid data format", details: parsedData.error.issues });
    }
    const lead = parsedData.data;
    
    // DUPLICATE CHECK: Prevent processing the same lead twice (idempotency)
    const uniqueKey = lead.lead_id || `${lead.email_address}-${lead.phone_number}`;
    if (processedLeads.has(uniqueKey)) {
      return res.status(200).json({ message: "Lead already processed (Idempotent success)" });
    }

    // ACTION 1: Update Google Sheets
    await appendToGoogleSheet(lead);

    // ACTION 2: Send Email Notification
    await sendEmailNotification(lead);

    // Mark as processed
    processedLeads.add(uniqueKey);
    // Note: In production, clear old cache entries or use Redis with TTL

    return res.status(200).json({
      status: "success",
      message: "Lead processed successfully"
    });

  } catch (error) {
    console.error("Webhook Processing Error:", error);
    // Don't leak stack traces to the client
    return res.status(500).json({ error: "Internal Server Error. Processing failed." });
  }
});

// --- Helper Functions ---

async function appendToGoogleSheet(lead) {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  const range = 'Leads!A:K'; // Adjust based on your sheet tab name
  
  const values = [
    [
      new Date().toISOString(), // Timestamp
      lead.customer_name,
      lead.phone_number,
      lead.email_address,
      lead.project_location,
      lead.project_type,
      lead.project_area_sqft,
      lead.estimated_budget,
      lead.completion_timeline,
      lead.qualification_status,
      lead.customer_requirements
    ]
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values }
  });
}

async function sendEmailNotification(lead) {
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
      <h2 style="color: #2c3e50;">New ARKOO Lead Assignment</h2>
      <p>Dear Sales Team,</p>
      <p>A new lead has been generated and assigned for follow-up. Please find the details below:</p>
      
      <table style="border-collapse: collapse; width: 100%; max-width: 600px; margin-bottom: 20px;">
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9; width: 40%;"><strong>Lead Name</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${lead.customer_name}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9;"><strong>Contact Number</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${lead.phone_number}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9;"><strong>Email ID</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${lead.email_address}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9;"><strong>Project Location</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${lead.project_location}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9;"><strong>Project Type</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${lead.project_type}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9;"><strong>Project Area</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${lead.project_area_sqft} Sq. Ft.</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9;"><strong>Estimated Budget</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${lead.estimated_budget}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9;"><strong>Timeline</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${lead.completion_timeline}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; background: #f9f9f9;"><strong>Qualification Status</strong></td><td style="padding: 8px; border: 1px solid #ddd;"><strong style="color: ${lead.qualification_status === 'HOT' ? 'red' : 'inherit'};">${lead.qualification_status}</strong></td></tr>
      </table>

      <h3>Customer Requirements:</h3>
      <p style="background: #f4f4f4; padding: 10px; border-left: 4px solid #0056b3;">${lead.customer_requirements}</p>

      <p><strong>Action Required:</strong> Please connect with the customer at the earliest and update the lead status in the system after the interaction.</p>

      <p>Regards,<br><strong>ARKOO Lead Management System</strong><br>ARKOO</p>
    </div>
  `;

  await transporter.sendMail({
    from: `"ARKOO Automations" <${process.env.SMTP_USER}>`,
    to: process.env.SMTP_USER, // Sending to the same address as requested
    subject: `[${lead.qualification_status} LEAD] ${lead.project_type} - ${lead.customer_name}`,
    html: htmlContent
  });
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`ARKOO Webhook Server running on port ${PORT}`));
```

---

## 5. Robustness & Production Considerations

### Error Handling & Retry Logic
- **Timeouts**: Google APIs can occasionally timeout. Wrapping the Google Sheet and Mail calls in a simple retry function using an exponential backoff strategy (e.g., library `async-retry`) is highly recommended for a production environment.
- **Fail-Safes**: If the Email fails but the Sheet updates, log the error but do not fail the whole request to the source. You can use a dedicated queuing system like **BullMQ** to separate webhook ingestion from API processing.

### Logging and Monitoring
- Use a logger like **Winston** or **Pino** instead of `console.log`.
- Stream logs to a centralized service (e.g., Datadog, AWS CloudWatch, or BetterStack) to monitor for failures.
- Set up alerts if the `/api/webhooks/leads` endpoint returns 500 status codes.

### Duplicate Lead Prevention
The example code uses an in-memory `Set` for duplicate checking (Idempotency). 
> [!WARNING] 
> In a multi-server production environment (like serverless functions or horizontally scaled containers), an in-memory Set will not work. Replace the `Set` with a **Redis** cache checking `setnx` (Set if Not eXists) with a 24-hour expiration.

---

## 6. Webhook Security Best Practices

1. **HTTPS Only**: Ensure your webhook endpoint is only accessible via HTTPS to encrypt the payload and headers in transit.
2. **Authentication Token**: As implemented above, require a secret token in the `Authorization` header.
3. **IP Allowlisting**: If you know the IP addresses of the services sending the webhooks (e.g., Facebook Ads, Zapier), configure your firewall or Express middleware to only accept POST requests from those specific IPs.
4. **Rate Limiting**: Apply rate limiting using `express-rate-limit` to prevent denial-of-service (DoS) attacks.

---

## 7. Deployment & Scalability Options

### Beginner-Friendly Deployment: Render or Railway
For a fast, reliable, and continuously running Node.js service:
1. Push your code to a GitHub repository.
2. Connect the repository to **Render.com** or **Railway.app** as a "Web Service".
3. Add all your `.env` variables into the platform's Environment Variables settings.
4. The platform will provide an auto-scaling, SSL-secured URL (e.g., `https://arkoo-webhook-server.onrender.com`).

### Advanced Scalability: Serverless Edge Functions
If you are already using Supabase, you can deploy this exact logic as a **Supabase Edge Function**.
- Simply convert the Express route into a Deno-based request handler.
- Edge functions auto-scale infinitely and have zero idle cost.
- Be cautious of connection timeouts; background processing via queues is still recommended for heavy API workloads.

---

## 8. Testing Instructions

To test your webhook locally before deployment, use **Postman** or **cURL**:

### Using cURL:
```bash
curl -X POST http://localhost:3000/api/webhooks/leads \
-H "Content-Type: application/json" \
-H "Authorization: Bearer your_super_secret_token_here" \
-d '{
  "lead_id": "TEST-001",
  "customer_name": "Test User",
  "phone_number": "9999999999",
  "email_address": "test@arkoo.in",
  "project_location": "Mumbai",
  "project_type": "Warehouse",
  "project_area_sqft": 5000,
  "estimated_budget": "1Cr",
  "completion_timeline": "1 Month",
  "qualification_status": "WARM",
  "customer_requirements": "Testing the webhook integration."
}'
```

### Expected Result:
1. You receive a `200 OK` response with `{"status": "success"}`.
2. The Google Sheet gets a new row added instantly.
3. The `newleadnotification001@gmail.com` inbox receives the formatted HTML email.

### Troubleshooting:
- **Sheet not updating?** Ensure the `client_email` from your Service Account JSON is added as an **Editor** to the Google Sheet.
- **Email not sending?** Ensure 2-Step Verification is ON for the Gmail account and you are using a generated "App Password", NOT your main login password.
- **401 Unauthorized?** Check that your `Authorization` header exactly matches `Bearer <your_secret>` in both the request and your `.env` file.
