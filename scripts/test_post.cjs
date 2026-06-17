const http = require('http');

const leadData = {
  leadSource: "Instagram",
  fullName: "Rahul Deshmukh",
  emailAddress: "rahul.deshmukh@example.com",
  phoneNumber: "+91 91234 56789",
  requirements: "I need an industrial PEB warehouse in Pune immediately. Budget is around 45 Lakhs. Area should be around 12000 sqft."
};

const payload = JSON.stringify(leadData);

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/webhooks/arkoo-lead',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload)
  }
};

console.log("Sending mock lead payload to http://localhost:3000/api/webhooks/arkoo-lead...");
console.log(JSON.stringify(leadData, null, 2));

const req = http.request(options, (res) => {
  let body = '';
  
  console.log(`STATUS: ${res.statusCode}`);
  console.log(`HEADERS: ${JSON.stringify(res.headers, null, 2)}`);
  
  res.setEncoding('utf8');
  res.on('data', (chunk) => {
    body += chunk;
  });
  
  res.on('end', () => {
    console.log('\n--- SERVER RESPONSE ---');
    try {
      const parsedBody = JSON.parse(body);
      console.log(JSON.stringify(parsedBody, null, 2));
    } catch (e) {
      console.log(body);
    }
    console.log('-----------------------');
  });
});

req.on('error', (e) => {
  console.error(`Problem with request: ${e.message}`);
});

// Write data to request body
req.write(payload);
req.end();
