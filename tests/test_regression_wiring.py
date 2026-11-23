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
        match = re.search(r"allRunners:\s*\[([^\]]*)\]", QML)
        if match is None:
            self.fail("the view must list its runners")
        names = re.findall(r"\b([A-Za-z][A-Za-z0-9]*)\b", match.group(1))
        self.assertEqual(len(names), len(set(names)))

    def test_view_reads_the_file_cache_by_own_property(self):
        # Runner.qml must use View.cached, not a bare `fileCache[key]` truth test: the
        # latter reads an inherited Object.prototype member for a query like
        # "constructor" and skips the real fd search. This pins the fix in the view.
        self.assertNotRegex(QML, r"fileCache\s*\[")
        self.assertIn("View.cached(fileCache, filterText)", QML)

    def test_rows_are_clickable_and_show_a_hover(self):
        # A list the pointer can see but not use is a regression no engine test can
        # catch: KRunner activates a result on a left click.
        rows = QML.split("delegate: Rectangle {", 1)
        self.assertEqual(len(rows), 2, "the result list must have a row delegate")
        delegate = rows[1]
        self.assertIn("hoverEnabled: true", delegate)
        self.assertIn("onClicked:", delegate)
        self.assertIn("root.activate(modelData)", delegate)

    def test_the_view_resolves_icon_names_through_the_shell_app_library(self):
        # .desktop icons are NAMES. Drawing one as a path leaves a blank box, which
        # is what the launcher did before; the shell's own lookup is the fix.
        self.assertIn("shell.appLibrary", QML)
        self.assertIn("typeof lib.iconSource === \"function\"", QML)
        self.assertIn("View.iconKind(row.icon)", QML)

    def test_the_view_keeps_the_selection_in_view(self):
        self.assertIn("View.ensureVisible(selectedIndex, rowStride,", QML)
        self.assertIn("Qt.callLater(root.revealSelection)", QML)

    def test_the_bare_command_runner_is_registered(self):
        # A module that is imported but never listed is invisible: the engine only
        # asks the runners the view hands it.
        match = re.search(r"allRunners:\s*\[([^\]]*)\]", QML)
        self.assertIn("Command", match.group(1))

    def test_arrow_keys_step_the_selection_options_and_tab_moves_the_list(self):
        # KRunner's key map: Tab / Ctrl+J / Shift+Tab / Ctrl+K move the list, the
        # arrows step the selected row's options (falling back when it has one).
        self.assertIn("root.arrow(-1)", QML)
        self.assertIn("root.arrow(1)", QML)
        self.assertIn("ctrl && event.key === Qt.Key_J) { root.move(1)", QML)
        self.assertIn("ctrl && event.key === Qt.Key_K) { root.move(-1)", QML)
        self.assertIn("View.arrowTarget(rowActionCount())", QML)

    def test_the_status_line_does_not_claim_no_matches_while_searching(self):
        self.assertIn("View.statusText(root.rows.length, root.searching)", QML)
        self.assertNotIn('" result(s)"', QML)

    def test_open_resets_the_input_box_not_just_the_filter_text(self):
        # The TextField is what the user sees and what emits onTextChanged. Clearing
        # only `filterText` reopened the launcher with the previous query still in the
        # box (and swallowed `initialQuery`), so both must be set from the same value.
        body = QML.split("function open(", 1)[1].split("function close(", 1)[0]
        self.assertIn("var initial = payload.initialQuery", body)
        self.assertIn("field.text = initial", body)
        self.assertIn("filterText = initial", body)

    def test_env_runner_is_reachable_through_calculator_mode(self):
        # The parser consumes the "=" prefix, so the env runner must match the
        # bare name and the engine must consult it in "=" mode. A regression here
        # is invisible to the runner's own unit test.
        script = (
            "const Q=require('%s/lib/query.js'),E=require('%s/lib/engine.js'),"
            "Env=require('%s/lib/runners/env.js');"
            "const rows=E.run({query:Q.parse('=HOME'),fuzzy:{score:function(){return 0;}},"
            "runners:[Env],ctx:{env:{HOME:'/home/u'}},max:5});"
            "process.stdout.write(JSON.stringify(rows.map(function(r){return r.id;})));"
        ) % (ROOT, ROOT, ROOT)
        out = subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True).stdout
        self.assertEqual(json.loads(out), ["env:HOME"])


if __name__ == "__main__":
    unittest.main()
