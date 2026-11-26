"""Install or restart the per-user macOS benchmark worker."""
import os
from pathlib import Path
import plistlib
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
LABEL = "edu.ucla.medagentbench.free-models"
domain = f"gui/{os.getuid()}"
if sys.platform != "darwin":
    raise SystemExit("Run scripts/free_scheduler.py directly on this platform.")
path = Path.home() / "Library/LaunchAgents" / (LABEL + ".plist")
out = ROOT / "outputs/free-scheduler"
out.mkdir(parents=True, exist_ok=True)
path.parent.mkdir(parents=True, exist_ok=True)
config = {"Label": LABEL, "WorkingDirectory": str(ROOT), "ProgramArguments": [
    str(ROOT / ".venv/bin/python"), "-u", str(ROOT / "scripts/free_scheduler.py"), *sys.argv[1:]],
    "RunAtLoad": True, "KeepAlive": True, "ThrottleInterval": 60,
    "StandardOutPath": str(out / "worker.log"), "StandardErrorPath": str(out / "worker.log")}
target = domain + "/" + LABEL
loaded = subprocess.run(["launchctl", "print", target], capture_output=True).returncode == 0
content = plistlib.dumps(config)
if loaded and path.exists() and path.read_bytes() == content:
    subprocess.run(["launchctl", "kickstart", "-k", target], check=True)
else:
    if loaded:
        subprocess.run(["launchctl", "bootout", target], check=True)
    temp = path.with_suffix(".tmp")
    temp.write_bytes(content)
    temp.replace(path)
    # bootout may return while launchd is still releasing the old service.
    for attempt in range(5):
        result = subprocess.run(["launchctl", "bootstrap", domain, str(path)], capture_output=True)
        if result.returncode == 0:
            break
        if attempt == 4:
            raise SystemExit(result.stderr.decode())
        time.sleep(1 + attempt)
print("Installed", LABEL, "in", domain)
