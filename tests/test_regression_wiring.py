"""Regression: the wiring that a passing unit test cannot see.

A runner that is never loaded, a module the view forgot to import, or a QML file
that hardcodes a colour instead of using the theme all "pass" their own tests and
are still broken in the app. These guards pin the wiring itself.
"""
import json
import pathlib
import re
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
QML = (ROOT / "Runner.qml").read_text()


class Wiring(unittest.TestCase):
    def test_every_runner_module_is_imported_by_the_view(self):
        for f in sorted((ROOT / "lib" / "runners").glob("*.js")):
            with self.subTest(runner=f.name):
                self.assertIn('import "lib/runners/%s" as' % f.name, QML)

    def test_every_top_level_lib_module_is_imported(self):
        for f in sorted((ROOT / "lib").glob("*.js")):
            with self.subTest(module=f.name):
                self.assertIn('import "lib/%s" as' % f.name, QML)

    def test_context_parser_is_imported(self):
        self.assertIn('import "lib/sources/context.js" as', QML)

    def test_view_builds_the_theme_instead_of_reimplementing_it(self):
        self.assertIn("import qs.Ui", QML)
        self.assertIn("import qs.Commons", QML)
        self.assertNotRegex(QML, r"#[0-9a-fA-F]{6}\b")   # no hardcoded colours

    def test_every_runner_module_loads_and_conforms(self):
        script = (
            "const fs=require('fs'),path=require('path');"
            "const dir=process.argv[1];"
            "const bad=[];"
            "for (const f of fs.readdirSync(dir).filter(x=>x.endsWith('.js'))){"
            "  const m=require(path.join(dir,f));"
            "  if (typeof m.query!=='function'||typeof m.id!=='string'||typeof m.title!=='string') bad.push(f);}"
            "process.stdout.write(JSON.stringify(bad));"
        )
        out = subprocess.run(["node", "-e", script, str(ROOT / "lib" / "runners")],
                             capture_output=True, text=True, check=True).stdout
        self.assertEqual(json.loads(out), [], "runner modules failing the module contract")

    def test_manifest_declares_a_menu_plugin(self):
        m = json.loads((ROOT / "manifest.json").read_text())
        self.assertEqual(m["id"], "Maximilian-Maag.runner")
        self.assertEqual(m["kinds"], ["menu"])
        self.assertEqual(m["entryPoints"], {"menu": "Runner.qml"})

    def test_context_cli_lives_where_the_view_expects_it(self):
        self.assertIn("bin/omarchy-runner-context", QML)
        self.assertTrue((ROOT / "bin" / "omarchy-runner-context").is_file())

    def test_no_runner_is_registered_twice_in_the_view(self):
        match = re.search(r"runners:\s*\[([^\]]*)\]", QML)
        if match is None:
            self.fail("the view must list its runners")
        names = re.findall(r"\b([A-Za-z][A-Za-z0-9]*)\b", match.group(1))
        self.assertEqual(len(names), len(set(names)))


if __name__ == "__main__":
    unittest.main()
