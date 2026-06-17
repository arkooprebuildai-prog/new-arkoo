import time
import ctypes
import subprocess
from datetime import datetime

# Windows API Constants for Sleep Prevention
ES_CONTINUOUS = 0x80000000
ES_SYSTEM_REQUIRED = 0x00000001
ES_AWAYMODE_REQUIRED = 0x00000040

def prevent_sleep():
    """Tells the Windows OS to prevent sleep/hibernate."""
    try:
        # Prevent sleep but allow the display to turn off (to save power)
        ctypes.windll.kernel32.SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED)
        print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] [SYSTEM] Windows Sleep Prevented. Daemon Active.")
    except Exception as e:
        print(f"Failed to set execution state: {e}")

def check_wifi_stability():
    """Pings an external server (Google DNS) to ensure Wi-Fi/Internet is active."""
    try:
        # Ping 8.8.8.8 once with a timeout
        output = subprocess.run(["ping", "-n", "1", "8.8.8.8"], capture_output=True, text=True)
        if output.returncode == 0:
            print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] [NETWORK] Wi-Fi Active & Stable (Pipeline Online).")
        else:
            print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] [NETWORK] WARNING: Wi-Fi Unstable or Disconnected!")
    except Exception as e:
        print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] [NETWORK] Error pinging network: {e}")

if __name__ == "__main__":
    print("==================================================")
    print("🚀 ARKOO PIPELINE HEARTBEAT & SLEEP INHIBITOR STARTING")
    print("==================================================")
    
    prevent_sleep()
    
    try:
        while True:
            check_wifi_stability()
            time.sleep(300) # Sleep for 5 minutes (300 seconds)
    except KeyboardInterrupt:
        # Restore normal sleep behavior on exit
        ctypes.windll.kernel32.SetThreadExecutionState(ES_CONTINUOUS)
        print(f"\n[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] [SYSTEM] Daemon Stopped. Normal Windows Sleep Restored.")
