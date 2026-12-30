from __future__ import annotations

from uuid import uuid4

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

DEFAULT_VMS = [
    {
        "id": "vm-web-01",
        "name": "web-server-01",
        "os": "Ubuntu Server 22.04",
        "ram_gb": 4,
        "cpu_cores": 2,
        "storage_gb": 40,
        "status": "running",
    },
    {
        "id": "vm-db-01",
        "name": "database-dev",
        "os": "Debian 12",
        "ram_gb": 8,
        "cpu_cores": 4,
        "storage_gb": 80,
        "status": "running",
    },
    {
        "id": "vm-test-01",
        "name": "test-sandbox",
        "os": "Fedora 40",
        "ram_gb": 2,
        "cpu_cores": 2,
        "storage_gb": 25,
        "status": "stopped",
    },
]

vms = [vm.copy() for vm in DEFAULT_VMS]
SUPPORTED_OS = {"Ubuntu Server 22.04", "Debian 12", "Fedora 40", "Windows 11"}


def find_vm(vm_id: str) -> dict | None:
    return next((vm for vm in vms if vm["id"] == vm_id), None)


@app.get("/")
def dashboard():
    return render_template("index.html")


@app.get("/api/vms")
def list_vms():
    return jsonify(vms)


@app.post("/api/vms")
def create_vm():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify(error="Provide VM settings as a JSON object."), 400
    name = data.get("name", "")
    operating_system = data.get("os", "")

    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 32:
        return jsonify(error="Enter a VM name between 1 and 32 characters."), 400
    if any(vm["name"].casefold() == name.strip().casefold() for vm in vms):
        return jsonify(error="A VM with that name already exists."), 409
    if not isinstance(operating_system, str) or operating_system not in SUPPORTED_OS:
        return jsonify(error="Choose a supported operating system."), 400

    resources = {}
    for field, minimum, maximum in (
        ("ram_gb", 1, 64),
        ("cpu_cores", 1, 16),
        ("storage_gb", 10, 500),
    ):
        value = data.get(field)
        if isinstance(value, bool) or not isinstance(value, int) or not minimum <= value <= maximum:
            return jsonify(error=f"{field} must be between {minimum} and {maximum}."), 400
        resources[field] = value

    vm = {
        "id": f"vm-{uuid4().hex[:8]}",
        "name": name.strip(),
        "os": operating_system,
        **resources,
        "status": "stopped",
    }
    vms.append(vm)
    return jsonify(vm), 201


@app.post("/api/vms/<vm_id>/<action>")
def change_vm_state(vm_id: str, action: str):
    vm = find_vm(vm_id)
    if vm is None:
        return jsonify(error="VM not found."), 404
    if action not in {"start", "stop", "restart"}:
        return jsonify(error="Unsupported VM action."), 404

    vm["status"] = "running" if action in {"start", "restart"} else "stopped"
    return jsonify(vm)


@app.delete("/api/vms/<vm_id>")
def delete_vm(vm_id: str):
    vm = find_vm(vm_id)
    if vm is None:
        return jsonify(error="VM not found."), 404
    vms.remove(vm)
    return "", 204


if __name__ == "__main__":
    app.run()
