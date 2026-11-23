"""Integration: bin/omarchy-runner-context -> parse -> engine, end to end.

This is the real data path the QML view uses: gather the context with the CLI,
parse it with the shipped parser, and match a query against it. The .desktop
input is a throwaway tree so the test never reads the developer's real apps.
"""
import json
import os
import pathlib
import subprocess
import tempfile
import unittest

from _jsdrv import engine

ROOT = pathlib.Path(__file__).resolve().parent.parent


def _write_desktop(directory, filename, body):
    path = pathlib.Path(directory) / filename
    path.write_text(body)
    return path


class ContextPipeline(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.apps = pathlib.Path(self.tmp.name) / "applications"
        self.apps.mkdir()
        _write_desktop(self.apps, "firefox.desktop",
                       "[Desktop Entry]\nType=Application\nName=Firefox\nExec=firefox\nKeywords=web;browser;\n")
        _write_desktop(self.apps, "hidden.desktop",
                       "[Desktop Entry]\nType=Application\nName=Hidden\nNoDisplay=true\nExec=hidden\n")
        self.home = pathlib.Path(self.tmp.name) / "home"
        (self.home / "Downloads").mkdir(parents=True)

    def _run_cli(self, searchengines_env: "str | None" = '{"g": "https://g/?q={}"}'):
        env = dict(os.environ)
        env.pop("OMARCHY_RUNNER_SEARCHENGINES", None)
        env.update({
            "HOME": str(self.home),
            "XDG_CONFIG_HOME": str(pathlib.Path(self.tmp.name) / "config"),
            "XDG_DATA_HOME": str(pathlib.Path(self.tmp.name) / "data"),
            "OMARCHY_RUNNER_APPS_DIRS": str(self.apps),
            "OMARCHY_RUNNER_WINDOWS_JSON": json.dumps(
                [{"title": "Editor", "class": "kitty", "address": "0x1"}]),
            # Isolate the sources that would otherwise read the live machine, so
            # the pipeline matches only the throwaway inputs above.
            "OMARCHY_RUNNER_WORKSPACES_JSON": "[]",
            "OMARCHY_RUNNER_TMUX_JSON": "",
            "OMARCHY_RUNNER_UNITS_TEXT": "",
            "OMARCHY_RUNNER_CALENDAR_TEXT": "No upcoming events.",
            "OMARCHY_RUNNER_MENU_FILE": str(pathlib.Path(self.tmp.name) / "menu.jsonc"),
            # A fixed $PATH command list: the real machine's would make this
            # nondeterministic (and slow, at a few thousand stat() calls).
            "OMARCHY_RUNNER_EXECUTABLES": "firefox:htop:ls",
        })
        if searchengines_env is not None:
            env["OMARCHY_RUNNER_SEARCHENGINES"] = searchengines_env
        proc = subprocess.run(["node", str(ROOT / "bin" / "omarchy-runner-context")],
                              capture_output=True, text=True, check=True, env=env, timeout=30)
        return json.loads(proc.stdout)

    def _parse(self, raw):
        script = ("const C=require(process.argv[1]);"
                  "process.stdout.write(JSON.stringify(C.parseContext(require('fs').readFileSync(0,'utf8'))));")
        proc = subprocess.run(["node", "-e", script, str(ROOT / "lib" / "sources" / "context.js")],
                              input=raw, capture_output=True, text=True, check=True)
        return json.loads(proc.stdout)

    def test_context_cli_produces_the_expected_shape(self):
        raw = self._run_cli()
        ctx = self._parse(json.dumps(raw))
        self.assertEqual(len(ctx["desktopEntries"]), 1)          # Hidden dropped
        self.assertEqual(ctx["desktopEntries"][0]["name"], "Firefox")
        self.assertEqual(len(ctx["windows"]), 1)
        self.assertTrue(any(p["label"] == "Downloads" for p in ctx["places"]))
        self.assertEqual(ctx["searchengines"]["g"], "https://g/?q={}")
        self.assertIn("htop", ctx["executables"])           # $PATH scan reached the view

    def test_searchengines_are_read_from_qutebrowser_config(self):
        # Without the env override, the engines must come from the user's own
        # qutebrowser config (autoconfig.yml), which the task advertises.
        qute = pathlib.Path(self.tmp.name) / "config" / "qutebrowser"
        qute.mkdir(parents=True)
        (qute / "autoconfig.yml").write_text(
            "settings:\n"
            "  url.searchengines:\n"
            "    global:\n"
            "      g: https://google.com/search?q={}\n"
            "      my: https://my.example/?q={}\n"
        )
        ctx = self._parse(json.dumps(self._run_cli(searchengines_env=None)))
        self.assertEqual(ctx["searchengines"]["my"], "https://my.example/?q={}")
        self.assertEqual(ctx["searchengines"]["g"], "https://google.com/search?q={}")

    def test_searchengines_fall_back_to_the_built_in_map(self):
        # No env override and no qutebrowser config: the small built-in map stands.
        ctx = self._parse(json.dumps(self._run_cli(searchengines_env=None)))
        self.assertIn("dd", ctx["searchengines"])
        self.assertIn("g", ctx["searchengines"])

    def test_query_matches_through_the_whole_pipeline(self):
        ctx = self._parse(json.dumps(self._run_cli()))
        rows = engine("fire", ctx)
        self.assertEqual([r["id"] for r in rows], ["app:firefox"])

    def test_a_bare_executable_becomes_a_run_row(self):
        # KRunner runs a command typed on its own; the row must carry both the
        # plain run and the terminal action.
        ctx = self._parse(json.dumps(self._run_cli()))
        rows = engine("htop", ctx)
        self.assertEqual([r["id"] for r in rows][0], "run:htop")
        self.assertEqual([a["type"] for a in rows[0]["actions"]], ["command", "terminal"])

    def test_a_query_that_is_not_a_command_is_not_run(self):
        # Fuzzy hits from other runners are fine; what must never appear is a run
        # row for a partial name or for shell syntax.
        ctx = self._parse(json.dumps(self._run_cli()))
        for query in ("hto", "htop | wc -l", "htop; rm -rf /"):
            runs = [r["id"] for r in engine(query, ctx) if r["id"].startswith("run:")]
            self.assertEqual(runs, [], query)

    def test_window_from_the_cli_is_focusable(self):
        ctx = self._parse(json.dumps(self._run_cli()))
        rows = engine("editor", ctx)
        self.assertEqual(rows[0]["actions"][0]["type"], "focus")
        self.assertEqual(rows[0]["actions"][0]["value"], "0x1")


if __name__ == "__main__":
    unittest.main()
