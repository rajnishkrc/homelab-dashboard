# Ubuntu Laptop HomeLab & Custom Cockpit Dashboard

Turn an old laptop into a silent, low-power, 24/7 **Ubuntu Server HomeLab** with a custom dark-mode **Cockpit Web Dashboard**, network-wide **AdGuard Home** DNS ad-blocking, **Samba** external USB storage sharing, **Policy-Based VPN routing** for specific LAN devices (like a Smart TV), and a lightweight **Jupyter Notebook** environment.

---

## Screenshots

### Home Lab Control Center
![Home Lab Control](screenshots/homelab-control.png)

### Laptop Battery & Health Monitor
![Battery Status](screenshots/battery-status.png)

### Root SSD & Docker Disk Usage Analyzer
![Disk Usage](screenshots/disk-usage.png)

### AdGuard Home Network-Wide DNS Sinkhole
![AdGuard Home Dashboard](screenshots/adguard-dashboard.png)

---

## Features
- **Custom Cockpit UI Plugins (CSP-Compliant Dark Mode):**
  - **Home Lab Tab:** One-click VPN gateway toggle, live CPU/system temperatures (`lm-sensors`), Start/Stop/Restart controls for Docker & `systemd` services, and USB external storage monitor with **Safe Eject**.
  - **Battery Tab:** Real-time charge percentage, AC/discharging badge, battery wear health, and energy metrics via `upower`.
  - **Disk Usage Tab:** Root SSD footprint, top space-consuming directories with proportional bars, one-click VS Code Server cache cleaner, and `docker system df` breakdown.
- **Lightweight Jupyter Notebook Environment:** Isolated Python `venv` with `ipykernel` and classic web UI (`systemd` service controlled from Cockpit) without heavy multi-GB Docker images.
- **24/7 Laptop Server Hardening:** Lid-close sleep/suspend prevention and static LAN IP configuration.

---

## Part 1: Fresh Ubuntu Server Installation Guide

If you are repurposing an old laptop from scratch:

1. **Download Ubuntu Server LTS:**
   - Download the latest **Ubuntu Server 24.04 LTS (64-bit AMD64)** ISO from [https://ubuntu.com](https://ubuntu.com).
   - *(Choose **Ubuntu Server** rather than Ubuntu Desktop to save RAM and CPU).*
2. **Create a Bootable USB Drive:**
   - Flash the ISO to a USB stick using **Rufus** (Windows) or **BalenaEtcher** (macOS/Linux).
3. **BIOS / Boot Settings on the Laptop:**
   - Boot from the USB drive (`F9`/`F10`/`F12` depending on laptop brand).
   - Enable **Virtualization Technology (VT-x / AMD-V)** and **Wake on AC / Power Restore** in BIOS if available.
4. **OS Installer Choices:**
   - **Network:** Connect via **Ethernet cable** for reliable 24/7 speed and assign a **Static IPv4 address** (e.g., `192.168.0.50/24`, Gateway `192.168.0.1`).
   - **Storage:** Use the entire internal SSD with default LVM layout.
   - **SSH Setup:** Check **[X] Install OpenSSH server** so you can manage the laptop headless from your main PC.
   - **Featured Server Snaps:** Leave unchecked (we install Docker and Cockpit cleanly via `apt`).
5. **Prevent Sleep When Closing the Laptop Lid:**
   After first boot via SSH (`ssh <user>@192.168.0.50`), run:
   ```bash
   sudo mkdir -p /etc/systemd/logind.conf.d
   printf "[Login]\nHandleLidSwitch=ignore\nHandleLidSwitchExternalPower=ignore\nHandleLidSwitchDocked=ignore\nIdleAction=ignore\n" | sudo tee /etc/systemd/logind.conf.d/00-no-sleep.conf
   sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
   sudo systemctl restart systemd-logind
   ```

---

## Part 2: Quick Install (Cockpit Plugins & Jupyter Setup)

Clone this repository onto your Ubuntu server and run the installer script:

```bash
git clone https://github.com/rajnishkrc/homelab-dashboard.git
cd homelab-dashboard
./install.sh
```

### Accessing Your Dashboard & Tools
- **Cockpit Web UI:** `https://<server-ip>:9090` *(check "Reuse my password for privileged tasks" on login so Start/Stop/Eject buttons work with one click)*.
- **Jupyter Notebook (Browser):** Start **Jupyter Notebook** from the **Home Lab** tab in Cockpit, then open `http://<server-ip>:8888/?token=homelab` *(change the default token in `/etc/systemd/system/jupyter-notebook.service`)*.
- **Jupyter in VS Code:** Connect via **VS Code Remote-SSH**, open any `.ipynb` file, and select `~/jupyter-env/bin/python` as your kernel.
- **Static Local Web Hosting:** Place HTML/CSS/JS files in `~/homelab-dashboard/www` and run:
  ```bash
  docker run -d --name local_web --restart unless-stopped -p 8080:80 -v "\$PWD/www:/usr/share/nginx/html:ro" nginx:alpine
  ```

---

## Part 3: Customization

- **Edit Monitored Services (`cockpit/homelab/homelab.js`):** Update the `targets` array in `/usr/local/share/cockpit/homelab/homelab.js` to match your own Docker containers (`type: "docker"`) or system services (`type: "systemd"`).
- **External USB Storage Mount Path:** The **Safe Eject** card monitors mount points under `/mnt/pibox` by default—update `grep '/mnt/pibox'` in `homelab.js` if you mount external drives under `/mnt/storage` or `/media`.
- **Adding Python Libraries:**
  ```bash
  ~/jupyter-env/bin/pip install --upgrade pandas numpy matplotlib requests
  ```
