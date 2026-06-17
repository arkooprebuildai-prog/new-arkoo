const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, 'artifacts/api-server/.env');

const cf = spawn('./cloudflared.exe', ['tunnel', '--url', 'http://localhost:3002']);
console.log('Starting Cloudflare tunnel...');

let foundUrl = false;

cf.stderr.on('data', (data) => {
  const output = data.toString();
  const match = output.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
  if (match && !foundUrl) {
    foundUrl = true;
    const url = match[0];
    console.log('\n✅ Cloudflare Tunnel URL obtained:', url);
    
    // Update .env
    let envContent = fs.readFileSync(envPath, 'utf8');
    if (envContent.includes('APP_BASE_URL=')) {
      envContent = envContent.replace(/APP_BASE_URL=".*"/, `APP_BASE_URL="${url}"`);
    } else {
      envContent = `APP_BASE_URL="${url}"\n` + envContent;
    }
    fs.writeFileSync(envPath, envContent);
    console.log('✅ Updated APP_BASE_URL in .env');
    console.log('=> Please restart your pnpm run dev script now to apply the new URL!');
  }
});

cf.on('close', (code) => {
  console.log(`Cloudflared exited with code ${code}`);
});
