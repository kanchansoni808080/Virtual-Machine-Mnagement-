const rows = document.querySelector("#machine-rows");
const emptyState = document.querySelector("#empty-state");
const searchInput = document.querySelector("#search");
const statusFilter = document.querySelector("#status-filter");
const modal = document.querySelector("#create-modal");
const createForm = document.querySelector("#create-form");
const toast = document.querySelector("#toast");
let machines = [];
let toastTimer;

document.querySelector("#current-date").textContent = new Date().toLocaleDateString("en-US", {
  weekday: "long", month: "long", day: "numeric", year: "numeric",
}).toUpperCase();
document.querySelector("#current-year").textContent = new Date().getFullYear();

const icons = { "Ubuntu Server 22.04": "◉", "Debian 12": "◈", "Fedora 40": "◉", "Windows 11": "⊞" };

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

function updateSummary() {
  const running = machines.filter((vm) => vm.status === "running").length;
  const cpu = machines.reduce((total, vm) => total + vm.cpu_cores, 0);
  const ram = machines.reduce((total, vm) => total + vm.ram_gb, 0);
  const storage = machines.reduce((total, vm) => total + vm.storage_gb, 0);
  document.querySelector("#stat-vms").textContent = machines.length;
  document.querySelector("#stat-running").textContent = `${running} running`;
  document.querySelector("#stat-cpu").textContent = cpu;
  document.querySelector("#stat-ram").textContent = ram;
  document.querySelector("#stat-storage").textContent = storage;
  document.querySelector("#nav-count").textContent = machines.length;
  document.querySelector("#machine-count").textContent = machines.length;
  [
    ["cpu", cpu, 32], ["ram", ram, 128], ["storage", storage, 1000],
  ].forEach(([name, value, capacity]) => {
    const percent = Math.min((value / capacity) * 100, 100);
    document.querySelector(`#${name}-meter`).style.width = `${percent}%`;
    document.querySelector(`#${name}-caption`).textContent = `${Math.round(percent)}%`;
  });
}

function renderMachines() {
  const query = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;
  const filtered = machines.filter((vm) =>
    (status === "all" || vm.status === status)
    && `${vm.name} ${vm.os}`.toLowerCase().includes(query));

  rows.replaceChildren();
  filtered.forEach((vm) => {
    const row = document.createElement("tr");
    const cells = [
      `<div class="vm-name"><span class="os-icon">${icons[vm.os] || "◉"}</span><div><strong>${escapeHtml(vm.name)}</strong><small>ID: ${escapeHtml(vm.id)}</small></div></div>`,
      `<span class="status-badge ${vm.status}"><i></i>${vm.status}</span>`,
      `<span class="os-label">${escapeHtml(vm.os)}</span>`,
      `<span>${vm.cpu_cores} <small>vCPU</small></span>`,
      `<span>${vm.ram_gb} <small>GB</small></span>`,
      `<span>${vm.storage_gb} <small>GB</small></span>`,
      `<div class="row-actions"><button class="action-button" aria-label="${vm.status === "running" ? "Stop" : "Start"} ${escapeHtml(vm.name)}" data-action="${vm.status === "running" ? "stop" : "start"}" data-id="${vm.id}">${vm.status === "running" ? "Ⅱ" : "▶"}</button><button class="action-button" aria-label="Restart ${escapeHtml(vm.name)}" data-action="restart" data-id="${vm.id}" ${vm.status === "stopped" ? "disabled" : ""}>↻</button><button class="action-button delete-action" aria-label="Delete ${escapeHtml(vm.name)}" data-action="delete" data-id="${vm.id}">···</button></div>`,
    ];
    row.innerHTML = cells.map((cell) => `<td>${cell}</td>`).join("");
    rows.append(row);
  });
  emptyState.hidden = filtered.length !== 0;
  updateSummary();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

async function loadMachines() {
  const response = await fetch("/api/vms");
  if (!response.ok) throw new Error("Could not load virtual machines.");
  machines = await response.json();
  renderMachines();
}

async function performAction(id, action) {
  if (action === "delete" && !window.confirm("Delete this virtual machine from the simulator?")) return;
  const response = action === "delete"
    ? await fetch(`/api/vms/${encodeURIComponent(id)}`, { method: "DELETE" })
    : await fetch(`/api/vms/${encodeURIComponent(id)}/${action}`, { method: "POST" });
  if (!response.ok) {
    const result = await response.json();
    showToast(result.error || "That action could not be completed.");
    return;
  }
  await loadMachines();
  const messages = { start: "started", stop: "stopped", restart: "restarted" };
  showToast(action === "delete" ? "Virtual machine deleted." : `Virtual machine ${messages[action]}.`);
}

document.querySelector("#open-create").addEventListener("click", () => {
  modal.hidden = false;
  createForm.elements.name.focus();
});
["#close-create", "#cancel-create"].forEach((selector) => {
  document.querySelector(selector).addEventListener("click", () => { modal.hidden = true; });
});
modal.addEventListener("click", (event) => {
  if (event.target === modal) modal.hidden = true;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") modal.hidden = true;
});
searchInput.addEventListener("input", renderMachines);
statusFilter.addEventListener("change", renderMachines);
rows.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (button && !button.disabled) performAction(button.dataset.id, button.dataset.action);
});
createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(createForm);
  const payload = Object.fromEntries(formData.entries());
  ["ram_gb", "cpu_cores", "storage_gb"].forEach((field) => { payload[field] = Number(payload[field]); });
  const response = await fetch("/api/vms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) {
    document.querySelector("#form-error").textContent = result.error || "Could not create the virtual machine.";
    return;
  }
  modal.hidden = true;
  createForm.reset();
  document.querySelector("#form-error").textContent = "";
  await loadMachines();
  showToast("Virtual machine created.");
});

loadMachines().catch(() => showToast("Unable to connect to the simulator."));
