async function sendTestWebhook() {
  const url = 'http://localhost:3002/api/webhooks/arkoo-lead';
  const rand = Math.floor(Math.random() * 90000 + 10000);
  const payload = {
    fullName: "Antigravity Test Customer " + rand,
    phoneNumber: "+91 95555" + rand,
    emailAddress: "testlead_" + rand + "@arkoo.in",
    requirements: "Looking to build a 15,000 sqft Pre-engineered building factory shed (industrial warehouse) in Pune Chakan. Urgent completion timeline needed. Estimated budget is 75 Lakhs.",
    leadSource: "Independent Network Resiliency Test"
  };

  console.log("Sending test lead to webhook...", url);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    console.log("\n--- Webhook Response ---");
    console.log("Status Code:", response.status);
    console.log("Response Body:", JSON.stringify(data, null, 2));
  } catch (error) {
    console.error("Failed to connect to the backend server:", error.message);
  }
}

sendTestWebhook();
