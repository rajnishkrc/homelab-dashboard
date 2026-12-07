function colorTemp(valStr) {
  const num = parseFloat(valStr);
  if (isNaN(num)) return "";
  return num >= 78 ? "temp-hot" : (num >= 62 ? "temp-warm" : "temp-ok");
}

function loadVPN() {
  cockpit.spawn(["systemctl", "is-active", "openvpn-client@tv"])
    .then(function() {
      const badge = document.getElementById("vpn-badge");
      badge.textContent = "ACTIVE (AWS US IP)";
      badge.className = "badge badge-on";
      document.getElementById("vpn-desc").textContent = "LG TV is routing through AWS US + AdGuard Home.";
    })
    .catch(function() {
      const badge = document.getElementById("vpn-badge");
      badge.textContent = "OFF (ACT India Broadband)";
      badge.className = "badge badge-off";
      document.getElementById("vpn-desc").textContent = "LG TV is on direct Indian broadband + AdGuard Home.";
    });
}

function loadTemps() {
  cockpit.spawn(["bash", "-c", "sensors 2>/dev/null | grep -E 'Package id 0:|Core 0:' | head -n 1 | grep -oE '[0-9]+\\.[0-9]+' | head -n 1"])
    .then(function(out) {
      const t = out.trim();
      const el = document.getElementById("cpu-temp");
      el.textContent = t ? t + " °C" : "N/A";
      el.className = "stat-val " + colorTemp(t);
    });

  // Fallback across NVMe, SATA SSD, or ACPI motherboard thermal zone
  cockpit.spawn(["bash", "-c", "sensors 2>/dev/null | grep -E 'Composite:|temp1:' | tail -n 1 | grep -oE '[0-9]+\\.[0-9]+' | head -n 1"])
    .then(function(out) {
      const t = out.trim();
      const el = document.getElementById("ssd-temp");
      el.textContent = t ? t + " °C" : "N/A";
      el.className = "stat-val " + colorTemp(t);
    });
}

function controlService(type, id, action, btn) {
  if (id === "adguard_sinkhole" && action === "stop") {
    if (!confirm("Stopping AdGuard Home will temporarily pause DNS resolution across your home Wi-Fi until started again. Continue?")) return;
  }
  btn.textContent = "...";
  btn.disabled = true;

  const cmd = type === "docker" ? ["docker", action, id] : ["systemctl", action, id];
  cockpit.spawn(cmd, { superuser: "try" })
    .then(function() { setTimeout(loadServices, 1200); })
    .catch(function(err) {
      alert("Action failed: " + err.message);
      loadServices();
    });
}

function loadServices() {
  const targets = [
    { name: "AdGuard Home", type: "docker", id: "adguard_sinkhole" },
    { name: "Jupyter Notebook", type: "systemd", id: "jupyter-notebook" },
    { name: "Tailscale Tunnel", type: "docker", id: "tailscale_tunnel" },
    { name: "Samba File Share", type: "systemd", id: "smbd" },
    { name: "Local Website", type: "docker", id: "local_web" }
  ];

  const grid = document.getElementById("services-grid");
  grid.innerHTML = "";

  targets.forEach(function(svc) {
    const card = document.createElement("div");
    card.className = "svc-card";
    card.innerHTML = `
      <div>
        <div class="svc-name">${svc.name}</div>
        <div class="svc-status" id="st-${svc.id}">Checking...</div>
      </div>
      <div class="btn-group" id="btns-${svc.id}"></div>
    `;
    grid.appendChild(card);

    const cmd = svc.type === "docker"
      ? ["docker", "inspect", "-f", "{{.State.Status}}", svc.id]
      : ["systemctl", "is-active", svc.id];

    cockpit.spawn(cmd, { superuser: "try" })
      .then(function(out) {
        const state = out.trim();
        const up = state === "running" || state === "active";
        document.getElementById("st-" + svc.id).innerHTML = `<span class="dot ${up ? "dot-up" : "dot-down"}"></span>${state}`;
        renderServiceButtons(svc, up);
      })
      .catch(function() {
        document.getElementById("st-" + svc.id).innerHTML = `<span class="dot dot-down"></span>stopped`;
        renderServiceButtons(svc, false);
      });
  });
}

function renderServiceButtons(svc, isUp) {
  const box = document.getElementById("btns-" + svc.id);
  box.innerHTML = "";

  if (isUp) {
    const restartBtn = document.createElement("button");
    restartBtn.className = "sm";
    restartBtn.textContent = "Restart";
    restartBtn.onclick = function() { controlService(svc.type, svc.id, "restart", restartBtn); };

    const stopBtn = document.createElement("button");
    stopBtn.className = "sm danger";
    stopBtn.textContent = "Stop";
    stopBtn.onclick = function() { controlService(svc.type, svc.id, "stop", stopBtn); };

    box.appendChild(restartBtn);
    box.appendChild(stopBtn);
  } else {
    const startBtn = document.createElement("button");
    startBtn.className = "sm success";
    startBtn.textContent = "Start";
    startBtn.onclick = function() { controlService(svc.type, svc.id, "start", startBtn); };

    box.appendChild(startBtn);
  }
}

function loadPiBOX() {
  cockpit.spawn(["bash", "-c", "df -h | grep '/mnt/pibox' || true"])
    .then(function(out) {
      const tbody = document.getElementById("pibox-rows");
      const lines = out.trim().split("\n").filter(Boolean);
      if (lines.length === 0) {
        tbody.innerHTML = "<tr><td colspan='4'>No PiBOX USB drives currently mounted under /mnt/pibox.</td></tr>";
        return;
      }
      tbody.innerHTML = "";
      lines.forEach(function(line) {
        const p = line.split(/\s+/);
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><strong>${p}</strong></td><td>${p} / ${p}</td><td>${p}</td><td>${p}</td>`;
        tbody.appendChild(tr);
      });
    });
}

function refreshAll() {
  loadVPN();
  loadTemps();
  loadServices();
  loadPiBOX();
}

document.getElementById("vpn-on-btn").addEventListener("click", function() {
  document.getElementById("vpn-desc").textContent = "Starting OpenVPN tunnel...";
  cockpit.spawn(["systemctl", "start", "openvpn-client@tv"], { superuser: "require" })
    .then(function() { setTimeout(loadVPN, 2500); });
});

document.getElementById("vpn-off-btn").addEventListener("click", function() {
  document.getElementById("vpn-desc").textContent = "Stopping OpenVPN tunnel...";
  cockpit.spawn(["systemctl", "stop", "openvpn-client@tv"], { superuser: "require" })
    .then(function() { setTimeout(loadVPN, 1000); });
});

document.getElementById("eject-btn").addEventListener("click", function() {
  if (!confirm("Flush buffers and safely unmount all PiBOX drives?")) return;
  const msg = document.getElementById("pibox-msg");
  msg.textContent = "Syncing and unmounting PiBOX drives...";
  cockpit.spawn(["bash", "-c", "sync && umount /mnt/pibox/* 2>/dev/null || true"], { superuser: "require" })
    .then(function() {
      msg.textContent = "All PiBOX drives unmounted safely. You can power off the dock now.";
      loadPiBOX();
    })
    .catch(function(err) {
      msg.textContent = "Eject error (a file or folder may be open in Windows): " + err.message;
    });
});

document.getElementById("refresh-all").addEventListener("click", refreshAll);
refreshAll();
setInterval(loadTemps, 10000);
