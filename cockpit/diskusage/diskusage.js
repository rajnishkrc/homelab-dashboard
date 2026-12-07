function formatBytes(kb) {
  if (kb >= 1048576) return (kb / 1048576).toFixed(1) + "G";
  if (kb >= 1024) return Math.round(kb / 1024) + "M";
  return kb + "K";
}

function loadStats() {
  document.getElementById("dir-rows").innerHTML = "<tr><td colspan='3'>Scanning directories...</td></tr>";

  cockpit.spawn(["bash", "-c", "df -h / | awk 'NR==2 {print $2\"|\"$3\"|\"$4\"|\"$5}'"])
    .then(function(out) {
      const parts = out.trim().split("|");
      if (parts.length === 4) {
        document.getElementById("ssd-used").textContent = parts[1] + " / " + parts[0];
        document.getElementById("ssd-free").textContent = parts[2];
        document.getElementById("ssd-pct").textContent = parts[3];
        const pctBucket = Math.min(100, Math.max(10, Math.round(parseInt(parts[3], 10) / 10) * 10));
        document.getElementById("ssd-bar").className = "ssd-bar-fill w-" + pctBucket;
      }
    });

  cockpit.spawn(["bash", "-c", "du -sh __HOME_DIR__/.vscode-server 2>/dev/null | awk '{print $1}' || echo '0B'"])
    .then(function(out) {
      document.getElementById("vscode-size").textContent = out.trim() || "0B";
    });

  cockpit.spawn(["bash", "-c", "du -kx --max-depth=2 __HOME_DIR__ /var/lib/docker /var/log 2>/dev/null | sort -rn | head -n 12"], { superuser: "try" })
    .then(function(out) {
      const lines = out.trim().split("\n").filter(Boolean);
      const tbody = document.getElementById("dir-rows");
      tbody.innerHTML = "";
      if (lines.length === 0) return;

      const maxKb = parseInt(lines[0].split("\t")[0], 10) || 1;
      lines.forEach(function(line) {
        const splitIdx = line.indexOf("\t");
        const kb = parseInt(line.substring(0, splitIdx), 10) || 0;
        const path = line.substring(splitIdx + 1);
        const pctBucket = Math.min(100, Math.max(10, Math.round(((kb / maxKb) * 100) / 10) * 10));

        const tr = document.createElement("tr");
        tr.innerHTML = `<td class="size">${formatBytes(kb)}</td><td class="path">${path}</td><td><div class="mini-bar-bg"><div class="mini-bar-fill w-${pctBucket}"></div></div></td>`;
        tbody.appendChild(tr);
      });
    });

  cockpit.spawn(["docker", "system", "df"], { superuser: "try" })
    .then(function(out) {
      document.getElementById("docker-df").textContent = out.trim();
    });
}

document.getElementById("refresh-btn").addEventListener("click", loadStats);

document.getElementById("clean-vscode-btn").addEventListener("click", function() {
  if (!confirm("Remove cached old VS Code Server builds? (Your extensions and settings stay safe, and VS Code will re-download only the active version on next connect.)")) return;
  cockpit.spawn(["bash", "-c", "rm -rf __HOME_DIR__/.vscode-server/cli/servers/* __HOME_DIR__/.vscode-server/bin/*"])
    .then(function() { loadStats(); });
});

loadStats();
