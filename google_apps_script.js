// Arkoo Prebuild - Google Apps Script Webhook Listener
// 1. In your Google Sheet, go to Extensions -> Apps Script
// 2. Paste this code.
// 3. Replace the WEBHOOK_URL with your live production server URL (e.g. Render).
// 4. Click the 'Triggers' clock icon on the left -> Add Trigger -> Event Source: 'From spreadsheet' -> Event Type: 'On form submit'.

const WEBHOOK_URL = "https://arkoo-infra.onrender.com/api/webhooks/google-form";

function onFormSubmit(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const responses = e.values;

    let payload = {};
    
    // Map headers to answers dynamically
    for (let i = 0; i < headers.length; i++) {
      let header = headers[i];
      let answer = responses[i];
      payload[header] = answer;
      
      // Specifically capture the email for matching in the backend
      if (header.toLowerCase().includes("email")) {
        payload["email"] = answer;
      }
    }

    const options = {
      "method": "post",
      "contentType": "application/json",
      "headers": {
        "Bypass-Tunnel-Reminder": "true"
      },
      "payload": JSON.stringify(payload)
    };

    UrlFetchApp.fetch(WEBHOOK_URL, options);
    Logger.log("Webhook successfully sent to Arkoo LMS.");

  } catch (error) {
    Logger.log("Error sending webhook: " + error.toString());
  }
}
