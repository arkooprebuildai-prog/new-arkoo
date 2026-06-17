# Arkoo CRM - System Operational Flow

This document outlines the complete operational flow of the Arkoo Lead Management System, detailing how a lead moves from initial capture on the landing page through to pipeline management in the dashboard.

## 1. Lead Capture (Frontend)
*   **User Interaction**: Potential customers visit the Arkoo landing page.
*   **Data Entry**: They fill out an inquiry or contact form, providing details such as:
    *   Customer Name
    *   Phone Number & Email Address
    *   Project Details (Location, Type, Area, Estimated Budget)
    *   Completion Timeline & Specific Requirements
*   **Submission**: Upon form submission, the data is packaged into a JSON payload.

## 2. Data Ingestion (Backend API / Webhook)
*   **Trigger**: The form submission triggers a POST request to the Arkoo Backend API (Webhook endpoint: `/api/webhooks/arkoo-lead`).
*   **Validation**: The Node.js/Express backend receives the payload and performs necessary data validation and sanitization.

## 3. Storage & AI Qualification
*   **Database Storage**: The validated lead data is securely inserted into the **Supabase (PostgreSQL)** database.
*   **AI Analysis**: The system evaluates the lead's parameters (e.g., budget, project area, timeline) to determine the lead's potential value.
    *   **AI Score**: A numerical score (0-100) is generated.
    *   **AI Label**: The lead is categorized into priority tiers (`HOT`, `WARM`, or `COLD`).

## 4. Automated Notifications
*   **Email Alerts**: Immediately after the lead is saved and scored, the backend triggers an automated email notification system (e.g., via Resend/SMTP).
*   **Team Awareness**: The sales and administration teams receive an email containing the new lead's details and their AI-generated priority label, enabling quick response times.

## 5. Lead Command Center (Admin Dashboard)
*   **Real-time Monitoring**: The React-based admin dashboard securely connects to the Supabase database to fetch real-time updates.
*   **Analytics Overview**: The top of the dashboard displays aggregate metrics, including Total Leads, counts for Hot/Warm/Cold leads, and the Average AI Score.
*   **Pipeline Management**: 
    *   Admins can view the comprehensive list of leads.
    *   They can search and filter leads by Name, Label, Pipeline Status, and Lead Source.
    *   The **Pipeline Status** (e.g., *New, Form Pending, Contacted, Qualified, Converted, Lost*) can be updated directly from the table to track the sales journey.

## 6. Data Export & Reporting
*   **CSV Export**: Admins can use the "Export Leads (CSV)" feature on the dashboard.
*   **Filtered Export**: The export respects active filters, allowing the team to download specific subsets of data (e.g., only "HOT" leads from a specific source) for external reporting, analysis, or integration into other enterprise tools.


