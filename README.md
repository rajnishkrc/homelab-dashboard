# Ubuntu Laptop HomeLab & Custom Cockpit Dashboard

Turn an old laptop into a silent, low-power, 24/7 **Ubuntu Server HomeLab** featuring network-wide **AdGuard Home** DNS ad-blocking, **Samba** external USB network storage, **Policy-Based VPN routing** for specific LAN devices (such as a Smart TV), a lightweight **Jupyter Notebook** environment, and a custom dark-mode **Cockpit Web Dashboard**.

---

## Screenshots

### Home Lab Control Center
![Home Lab Control](screenshots/homelab-control.png)

### AdGuard Home Network-Wide DNS Sinkhole
![AdGuard Home Dashboard](screenshots/adguard-dashboard.png)

### Laptop Battery & Health Monitor
![Battery Status](screenshots/battery-status.png)

### Root SSD & Docker Disk Usage Analyzer
![Disk Usage](screenshots/disk-usage.png)

---

## Architecture Overview

| Component | Port / Path | Purpose |
| :--- | :--- | :--- |
| **Cockpit + Custom Plugins** | `https://<server-ip>:9090` | Web dashboard for VPN switching, thermals, service controls, battery health, disk usage, and USB safe-eject. |
| **AdGuard Home (Docker)** | `http://<server-ip>:80` (`:3000` setup) | Network-wide DNS sinkhole blocking ads and trackers across all Wi-Fi devices. |
| **Samba (`smbd`)** | `\\<server-ip>\HomeStorage` | SMB file sharing for external USB drives mounted under `/mnt/pibox`. |
| **Policy-Based OpenVPN** | `openvpn-client@tv` | Routes traffic from a designated LAN IP (e.g., Smart TV at `.60`) through an OpenVPN tunnel while keeping the rest of the house on local broadband. |
| **Jupyter Notebook (`venv`)** | `http://<server-ip>:8888` | On-demand Python notebook server (`systemd` service) and VS Code Remote-SSH kernel. |
| **Tailscale (Docker)** | `tailscale_tunnel` | Zero-port-forward encrypted WireGuard mesh for remote access to storage and Cockpit away from home. |

---

## Part 1: Fresh Ubuntu Server Installation

1. **Download Ubuntu Server LTS:** Grab **Ubuntu Server 24.04 LTS (64-bit AMD64)** from [https://ubuntu.com](https://ubuntu.com) and flash it to a USB drive with **Rufus** or **BalenaEtcher**.
2. **BIOS Setup:** Enable **Virtualization Technology (VT-x / AMD-V)** and **Wake on AC / Power Restore**.
3. **OS Installer Choices:**
   - **Network:** Connect via **Ethernet** and assign a **Static IPv4 address** (e.g., `192.168.0.50/24`, Gateway `192.168.0.1`).
   - **SSH Setup:** Check **[X] Install OpenSSH server**.
   - **Featured Server Snaps:** Leave unchecked.
4. **Disable Laptop Lid-Close Sleep & Suspend:**
   ```bash
   sudo mkdir -p /etc/systemd/logind.conf.d
   printf "[Login]\nHandleLidSwitch=ignore\nHandleLidSwitchExternalPower=ignore\nHandleLidSwitchDocked=ignore\nIdleAction=ignore\n" | sudo tee /etc/systemd/logind.conf.d/00-no-sleep.conf
   sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
   sudo systemctl restart systemd-logind
   ```

---

## Part 2: Automated Stack Installation

Clone this repository and run `./install.sh` to install **Cockpit**, **AdGuard Home**, **Tailscale**, **Samba**, **Jupyter Notebook**, and all custom dark-mode plugins:

```bash
git clone https://github.com<your-username>/homelab-dashboard.git
cd homelab-dashboard
./install.sh
```

### Post-Install Configuration
1. **Complete AdGuard Home Setup:**
   - Open `http://<server-ip>:3000` in your browser.
   - Set **Admin Web Interface** to port `80` and **DNS Server** to port `53`.
   - Under **Filters > DNS blocklists**, enable **OISD Blocklist Big** and **HaGeZi's Multi NORMAL**.
2. **Configure Your Router DNS:**
   - Set **Primary DNS** to `<server-ip>` (`192.168.0.50`) and **Secondary DNS** to `1.1.1.1` (zero-downtime internet failover if the server reboots).
   - Disable **IPv6 DNS / RDNSS** on the router so devices do not bypass AdGuard over IPv6.
3. **Set Your Samba Network Drive Password:**
   ```bash
   sudo smbpasswd -a \$USER
   ```
   - Connect from Windows File Explorer using `\\<server-ip>\HomeStorage`.
   - Add persistent USB drive UUIDs to `/etc/fstab` using `nofail,x-systemd.device-timeout=5` so the server always boots cleanly even if the USB dock is powered off.
4. **Optional: Policy-Based OpenVPN Routing (e.g., for a Smart TV):**
   - Place your `.ovpn` client config at `/etc/openvpn/client/tv.conf` with `route-nopull` enabled so only traffic from your TV's static IP (`192.168.0.60`) routes through `tun0` via an `ip rule` policy table—controlled directly from the **Home Lab** Cockpit tab.

---

## Part 3: Daily Usage & Maintenance

- **Cockpit Web UI:** `https://<server-ip>:9090` *(check "Reuse my password for privileged tasks" on login)*.
- **Jupyter Notebook (Browser):** Click **Start** on the **Jupyter Notebook** card in Cockpit, then open `http://<server-ip>:8888/?token=homelab` *(update the default token in `/etc/systemd/system/jupyter-notebook.service`)*.
- **Jupyter in VS Code:** Open any `.ipynb` file over **VS Code Remote-SSH** and select `~/jupyter-env/bin/python` as the kernel.
- **Install or Upgrade Python Libraries:**
  ```bash
  ~/jupyter-env/bin/pip install --upgrade pandas numpy matplotlib requests
  ```
