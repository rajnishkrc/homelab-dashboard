function parseField(text, regex) {
  const m = text.match(regex);
  return m && m[1] ? m[1].trim() : "N/A";
}

function updateBattery() {
  document.getElementById("updated").textContent = "Refreshing...";
  cockpit.spawn(["bash", "-c", "upower -i $(upower -e | grep BAT)"])
    .then(function(data) {
      const pctStr = parseField(data, /percentage:\s+(\d+)%/);
      const state = parseField(data, /state:\s+([a-zA-Z-]+)/);
      const health = parseField(data, /capacity:\s+([\d.]+%)/);
      const energy = parseField(data, /energy:\s+([\d.]+\s*Wh)/);
      const design = parseField(data, /energy-full-design:\s+([\d.]+\s*Wh)/);
      const timeEmpty = parseField(data, /time to empty:\s+([^\n]+)/);
      const timeFull = parseField(data, /time to full:\s+([^\n]+)/);

      const pct = parseInt(pctStr, 10) || 0;
      document.getElementById("pct").textContent = pct + "%";
      document.getElementById("bar").style.width = pct + "%";
      document.getElementById("bar").style.background = pct < 25 ? "#cf222e" : (pct < 50 ? "#bf8700" : "#2da44e");

      const badge = document.getElementById("state-badge");
      badge.textContent = state.replace(/-/g, " ");
      badge.className = "badge " + (state.includes("discharging") ? "badge-discharging" : (state === "charging" ? "badge-charging" : "badge-full"));

      document.getElementById("health").textContent = health;
      document.getElementById("energy").textContent = energy;
      document.getElementById("design").textContent = design;
      document.getElementById("time").textContent = timeEmpty !== "N/A" ? timeEmpty : (timeFull !== "N/A" ? timeFull : "On AC Power");
      document.getElementById("updated").textContent = "Updated " + new Date().toLocaleTimeString();
    })
    .catch(function(err) {
      document.getElementById("updated").textContent = "Error: " + err.message;
    });
}

document.getElementById("refresh-btn").addEventListener("click", updateBattery);
updateBattery();
setInterval(updateBattery, 5000);
