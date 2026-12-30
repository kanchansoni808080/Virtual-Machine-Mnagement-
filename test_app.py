import unittest

from app import DEFAULT_VMS, app, vms


class VirtualMachineApiTests(unittest.TestCase):
    def setUp(self):
        self.original_vms = [vm.copy() for vm in vms]
        vms[:] = [vm.copy() for vm in DEFAULT_VMS]
        self.client = app.test_client()

    def tearDown(self):
        vms[:] = self.original_vms

    def test_dashboard_and_seeded_resource_data_are_available(self):
        page = self.client.get("/")
        response = self.client.get("/api/vms")

        self.assertEqual(page.status_code, 200)
        self.assertIn(b"Educational simulator", page.data)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.get_json()), 3)
        self.assertIn("ram_gb", response.get_json()[0])
        self.assertIn("cpu_cores", response.get_json()[0])
        self.assertIn("storage_gb", response.get_json()[0])

    def test_create_and_manage_vm_lifecycle(self):
        created = self.client.post("/api/vms", json={
            "name": "learning-box",
            "os": "Ubuntu Server 22.04",
            "ram_gb": 4,
            "cpu_cores": 2,
            "storage_gb": 40,
        })
        vm = created.get_json()

        self.assertEqual(created.status_code, 201)
        self.assertEqual(vm["status"], "stopped")
        for action, expected_status in (("start", "running"), ("restart", "running"), ("stop", "stopped")):
            response = self.client.post(f"/api/vms/{vm['id']}/{action}")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.get_json()["status"], expected_status)

        deleted = self.client.delete(f"/api/vms/{vm['id']}")
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(len(self.client.get("/api/vms").get_json()), 3)

    def test_create_rejects_duplicate_name_and_invalid_resources(self):
        duplicate = self.client.post("/api/vms", json={
            "name": "WEB-SERVER-01",
            "os": "Ubuntu Server 22.04",
            "ram_gb": 4,
            "cpu_cores": 2,
            "storage_gb": 40,
        })
        invalid = self.client.post("/api/vms", json={
            "name": "bad-vm",
            "os": "Ubuntu Server 22.04",
            "ram_gb": 0,
            "cpu_cores": 2,
            "storage_gb": 40,
        })

        self.assertEqual(duplicate.status_code, 409)
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(len(self.client.get("/api/vms").get_json()), 3)

    def test_create_rejects_non_object_payload_and_unknown_vm(self):
        invalid_payload = self.client.post("/api/vms", json=["not", "an", "object"])
        unknown_vm = self.client.post("/api/vms/missing/start")

        self.assertEqual(invalid_payload.status_code, 400)
        self.assertEqual(unknown_vm.status_code, 404)


if __name__ == "__main__":
    unittest.main()
