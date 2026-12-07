#!/usr/bin/env bash
set -e

TARGET_USER="${SUDO_USER:-$USER}"
TARGET_HOME=$(eval echo "~$TARGET_USER")

echo "Installing full HomeLab stack for user: $TARGET_USER ($TARGET_HOME)"

echo "1. Installing core packages (Cockpit, Docker, Samba, Sensors, Python)..."
sudo apt update
sudo apt install -y cockpit lm-sensors python3-venv python3-pip docker.io docker-compose-v2 samba cifs-utils
sudo sensors-detect --auto || true
sudo usermod -aG docker "$TARGET_USER"

echo "2. Freeing port 53 for AdGuard Home DNS..."
sudo mkdir -p /etc/systemd/resolved.conf.d
printf "[Resolve]\nDNS=1.1.1.1\nDNSStubListener=no\n" | sudo tee /etc/systemd/resolved.conf.d/adguard.conf > /dev/null
sudo ln -sf /run/systemd/resolve/resolv.conf /etc/resolv.conf
sudo systemctl restart systemd-resolved

echo "3. Deploying AdGuard Home & Tailscale containers..."
sudo -u "$TARGET_USER" mkdir -p "$TARGET_HOME/homelab-stack/adguard/work" "$TARGET_HOME/homelab-stack/adguard/conf" "$TARGET_HOME/homelab-stack/tailscale/state"
cp docker/docker-compose.yml "$TARGET_HOME/homelab-stack/docker-compose.yml"
chown -R "$TARGET_USER:$TARGET_USER" "$TARGET_HOME/homelab-stack"
(cd "$TARGET_HOME/homelab-stack" && sudo docker compose up -d)

echo "4. Installing custom Cockpit plugins..."
sudo mkdir -p /usr/local/share/cockpit/{homelab,battery,diskusage}
sudo cp -r cockpit/homelab/* /usr/local/share/cockpit/homelab/
sudo cp -r cockpit/battery/* /usr/local/share/cockpit/battery/
sudo cp -r cockpit/diskusage/* /usr/local/share/cockpit/diskusage/
sudo sed -i "s|__HOME_DIR__|$TARGET_HOME|g" /usr/local/share/cockpit/diskusage/diskusage.js

echo "5. Setting up Python virtual environment & Jupyter Notebook..."
sudo -u "$TARGET_USER" python3 -m venv "$TARGET_HOME/jupyter-env"
sudo -u "$TARGET_USER" "$TARGET_HOME/jupyter-env/bin/pip" install --upgrade pip ipykernel notebook
sudo -u "$TARGET_USER" mkdir -p "$TARGET_HOME/notebooks"
sed -e "s|__USER__|$TARGET_USER|g" -e "s|__HOME_DIR__|$TARGET_HOME|g" systemd/jupyter-notebook.service | sudo tee /etc/systemd/system/jupyter-notebook.service > /dev/null
sudo systemctl daemon-reload

echo "6. Preparing Samba external storage share..."
sudo mkdir -p /mnt/pibox
sudo chown -R "$TARGET_USER:$TARGET_USER" /mnt/pibox
if ! grep -q "\[HomeStorage\]" /etc/samba/smb.conf; then
  sed "s|__USER__|$TARGET_USER|g" samba/smb.conf.template | sudo tee -a /etc/samba/smb.conf > /dev/null
fi
sudo systemctl restart smbd

echo "Done! Next steps:"
echo " - Set your Samba password: sudo smbpasswd -a $TARGET_USER"
echo " - Finish AdGuard setup at http://$(hostname -I | awk '{print $1}'):3000"
echo " - Open Cockpit dashboard at https://$(hostname -I | awk '{print $1}'):9090"
