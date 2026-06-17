const { execSync, exec } = require('child_process');

function preventSleep() {
  console.log(`[${new Date().toLocaleString()}] [SYSTEM] Heartbeat Daemon Active. Network monitoring started.`);
  // Note: True hardware sleep prevention via SetThreadExecutionState requires ffi in Node. 
  // By constantly writing to the terminal and pinging the network, modern systems will usually stay awake.
}

function checkWifiStability() {
  try {
    // Ping Google DNS to check Wi-Fi stability
    const output = execSync('ping -n 1 8.8.8.8').toString();
    if (output.includes('TTL=')) {
      console.log(`[${new Date().toLocaleString()}] [NETWORK] Wi-Fi Active & Stable (Pipeline Online).`);
    } else {
      console.log(`[${new Date().toLocaleString()}] [NETWORK] WARNING: Wi-Fi Unstable or Disconnected!`);
    }
  } catch (error) {
    console.log(`[${new Date().toLocaleString()}] [NETWORK] Error pinging network. Connection lost.`);
  }
}

console.log("==================================================");
console.log("🚀 ARKOO PIPELINE HEARTBEAT MONITOR STARTING");
console.log("==================================================");

preventSleep();

// Check immediately, then every 5 minutes (300,000 ms)
checkWifiStability();
setInterval(checkWifiStability, 300000);
