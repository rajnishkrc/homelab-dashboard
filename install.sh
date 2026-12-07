#!/usr/bin/env bash
set -e

TARGET_USER="${SUDO_USER:-$USER}"
TARGET_HOME=$(eval echo "~$TARGET_USER")

echo "Installing for user: $TARGET_USER ($TARGET_HOME)"

echo "1. Installing system dependencies..."
sudo apt update && sudo apt install -y cockpit lm-sensors python3-venv python3-pip
sudo sensors-detect --auto || true

echo "2. Installing Cockpit plugins..."
sudo mkdir -p /usr/local/share/cockpit/{homelab,battery,diskusage}
sudo cp -r cockpit/homelab/* /usr/local/share/cockpit/homelab/
sudo cp -r cockpit/battery/* /usr/local/share/cockpit/battery/
sudo cp -r cockpit/diskusage/* /usr/local/share/cockpit/diskusage/

# Auto-inject the user's home directory into diskusage.js
sudo sed -i "s|__HOME_DIR__|$TARGET_HOME|g" /usr/local/share/cockpit/diskusage/diskusage.js

echo "3. Setting up Python virtual environment & Jupyter Notebook..."
sudo -u "$TARGET_USER" python3 -m venv "$TARGET_HOME/jupyter-env"
sudo -u "$TARGET_USER" "$TARGET_HOME/jupyter-env/bin/pip" install --upgrade pip ipykernel notebook
sudo -u "$TARGET_USER" mkdir -p "$TARGET_HOME/notebooks"

# Auto-inject username and home directory into the systemd service
sed -e "s|__USER__|$TARGET_USER|g" -e "s|__HOME_DIR__|$TARGET_HOME|g" systemd/jupyter-notebook.service | sudo tee /etc/systemd/system/jupyter-notebook.service > /dev/null
sudo systemctl daemon-reload

echo "Installation complete! Open Cockpit at https://$(hostname -I | awk '{print $1}'):9090"
