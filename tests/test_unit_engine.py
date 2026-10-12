"""Unit: the engine, driven through the shipped JavaScript."""
import unittest

from _jsdrv import engine

DESKTOP = {"desktopEntries": [
    {"name": "Firefox", "exec": "firefox", "comment": "Web browser", "icon": "firefox", "keywords": "browser web"},
    {"name": "Terminal", "exec": "kitty", "comment": "Terminal", "icon": "kitty", "keywords": "shell"},
]}
SEARCH = {"searchengines": {"g": "https://g/?q={}", "dd": "https://ddg/?q={}"}}


class EngineUnit(unittest.TestCase):
    def test_application_match(self):
        rows = engine("fire", DESKTOP)
        self.assertEqual([r["id"] for r in rows], ["app:firefox"])

    def test_web_keyword(self):
        rows = engine("g hermes", SEARCH)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["actions"][0]["value"], "https://g/?q=hermes")

    def test_bare_domain_opens_a_url(self):
        rows = engine("example.com", {})
        self.assertEqual(rows[0]["actions"][0]["value"], "https://example.com")

    def test_calculator(self):
        rows = engine("2+2", {})
        self.assertEqual(rows[0]["title"], "4")
        self.assertEqual(rows[0]["category"], "Calculator")

    def test_command_mode(self):
        rows = engine("> echo hi", {})
        self.assertEqual(rows[0]["id"], "command:echo hi")
        self.assertEqual(rows[0]["actions"][0]["type"], "command")

    def test_empty_query_returns_defaults(self):
        rows = engine("", {})
        self.assertTrue(any(r["category"] == "Sessions" for r in rows))

    def test_no_match_returns_nothing(self):
        self.assertEqual(engine("zzzznomatch", DESKTOP), [])

    def test_max_results_is_respected(self):
        many = {"desktopEntries": [{"name": "app%d" % i, "exec": "e%d" % i} for i in range(80)]}
        rows = engine("app", many, max_results=5)
        self.assertEqual(len(rows), 5)


if __name__ == "__main__":
    unittest.main()
