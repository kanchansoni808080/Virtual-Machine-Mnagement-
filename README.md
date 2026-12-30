# Orbit Cloud — VM Management Simulator

A responsive, educational virtual machine dashboard built with Flask, HTML, CSS, and JavaScript. Create simulated VMs, start, stop, restart, or delete them, and view allocated CPU, memory, storage, and status. This project does not provision or control real virtual machines.

## Run locally

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open [http://127.0.0.1:5000](http://127.0.0.1:5000). VM data is held in memory and resets to the demo machines when the server restarts.

## Run tests

```bash
python -m unittest
```
