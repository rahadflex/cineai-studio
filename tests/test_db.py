import pathlib
import sqlite3
import unittest


class TestDatabaseSchema(unittest.TestCase):
    def setUp(self):
        schema_path = pathlib.Path(__file__).resolve().parent.parent / "db" / "schema.sql"
        self.conn = sqlite3.connect(":memory:")
        self.conn.execute("PRAGMA foreign_keys = ON;")
        self.conn.executescript(schema_path.read_text(encoding="utf-8"))

    def tearDown(self):
        self.conn.close()

    def test_project_scene_cascade_delete(self):
        now = "2026-12-19T15:00:00Z"
        self.conn.execute(
            "INSERT INTO projects (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
            ("proj_1", "Sylhet Rain", now, now),
        )
        self.conn.execute(
            "INSERT INTO scenes (id, project_id, scene_order, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            ("scene_1", "proj_1", 1, "Opening Wide Shot", now, now),
        )
        self.conn.execute(
            "INSERT INTO qc_reports (id, project_id, scene_id, inspection_mode, media_received, overall_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            ("qc_1", "proj_1", "scene_1", "metadata_only", 0, "not_inspected", now),
        )
        self.conn.execute("DELETE FROM projects WHERE id = ?", ("proj_1",))
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM scenes").fetchone()[0], 0)
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM qc_reports").fetchone()[0], 0)

    def test_invalid_director_mode_rejected(self):
        now = "2026-12-19T15:00:00Z"
        with self.assertRaises(sqlite3.IntegrityError):
            self.conn.execute(
                "INSERT INTO projects (id, title, director_mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                ("proj_bad", "Bad Mode", "invalid", now, now),
            )


if __name__ == "__main__":
    unittest.main()
