import Quickshell
import Quickshell.Io
import Quickshell.Wayland
import QtQuick
import qs.Commons
import qs.Ui

// omarchy-runner — a KRunner-style launcher inside the Omarchy shell.
//
// The engine (lib/*.js) is pure and fully tested; this file is only the view:
// it gathers the context, calls the engine, renders the rows and runs the
// chosen action. It reuses the shell's own components so it follows the theme.
import "lib/query.js" as Query
import "lib/fuzzy.js" as Fuzzy
import "lib/frecency.js" as Frecency
import "lib/view.js" as View
import "lib/engine.js" as Engine
import "lib/sources/context.js" as Ctx
import "lib/sources/desktop.js" as Desktop
import "lib/sources/fd.js" as Fd
import "lib/sources/spell.js" as SpellSrc
import "lib/runners/applications.js" as Apps
import "lib/runners/calculator.js" as Calc
import "lib/runners/web.js" as Web
import "lib/runners/windows.js" as Windows
import "lib/runners/sessions.js" as Sessions
import "lib/runners/places.js" as Places
import "lib/runners/files.js" as Files
import "lib/runners/bookmarks.js" as Bookmarks
import "lib/runners/plugins.js" as Commands
import "lib/runners/help.js" as Help
import "lib/runners/datetime.js" as DateTime
import "lib/runners/unicode.js" as Unicode
import "lib/runners/env.js" as Env
import "lib/runners/spell.js" as Spell
import "lib/runners/media.js" as Media
import "lib/runners/workspaces.js" as Workspaces
import "lib/runners/tmux.js" as Tmux
import "lib/runners/contacts.js" as Contacts
import "lib/runners/history.js" as History
import "lib/runners/recent.js" as Recent
import "lib/runners/calendar.js" as Calendar
import "lib/runners/settings.js" as Settings
import "lib/runners/systemd.js" as Systemd
import "lib/runners/packages.js" as Packages
import "lib/runners/kill.js" as Kill
import "lib/runners/man.js" as Man
import "lib/runners/devices.js" as Devices
import "lib/runners/dictionary.js" as Dictionary
import "lib/runners/command.js" as Command
import "lib/config.js" as Config

Item {
  id: root

  // ---- host-injected contract (see shell/plugins/menu/Menu.qml) ----
  property string omarchyPath: Quickshell.env("OMARCHY_PATH")
  property var shell: null
  property var manifest: null

  property bool opened: false
  property string filterText: ""
  property int selectedIndex: 0
  property int actionIndex: 0
  property var rows: []
  property var context: ({ desktopEntries: [], windows: [], places: [], bookmarks: [], searchengines: {}, usage: {}, home: "" })
  property var fileHits: []
  // File search is async: a token tags each run so a stale result cannot
  // overwrite a newer query's list, and a small cache avoids re-hitting the
  // disk when the user types back and forth.
  property int fileSearchToken: 0
  property int pendingFileToken: 0
  property string pendingFileQuery: ""
  property var fileCache: ({})
  // Spell suggestions are async too, from bin/omarchy-runner-spell (hunspell).
  property var spellHits: []
  property int spellToken: 0
  property int pendingSpellToken: 0

  // KRunner-style surface: a single input line until there is something to show,
  // then the result list blends in. KRunner keeps the empty surface bare too, but
  // pressing Down there reveals what you used lately — so `showDefaults` turns on
  // the defaults the engine already computes (most-used applications, places and
  // the syntax tips) instead of leaving a dead list.
  readonly property bool querying: filterText !== ""
  property bool showDefaults: false
  readonly property bool listShown: querying || showDefaults
  readonly property bool showResults: listShown && rows.length > 0

  // qalc answers inputs beyond plain arithmetic (units/currency/symbolic); the
  // result arrives async and is fed back through ctx.calcResult.
  property string calcResult: ""
  property int calcToken: 0
  property int pendingCalcToken: 0

  // User config: unknown runners can be disabled, and the result count, per-runner
  // cap, weights and surface position are all overridable from disk.
  readonly property var config: Config.normalize(context.config || {})

  readonly property string pluginDir: {
    var u = String(Qt.resolvedUrl("."))
    if (u.indexOf("file://") === 0) u = u.substring(7)
    if (u.length > 0 && u.charAt(u.length - 1) !== "/") u += "/"
    return u
  }

  // ---- theme tokens (the menu's own) ----
  property color background: Color.menu.background
  property color foreground: Color.menu.text
  property color accent: Color.menu.selectedText
  property color scrim: Color.menu.scrim
  property var borderSpec: Border.surfaceSpec("menu", "border", Color.menu.border, Math.max(1, Style.space(2)))
  readonly property int cornerRadius: Style.cornerRadius
  property int cardWidth: Math.min(Style.space(560), panel.width - Style.gapsOut * 2)
  // The result list never grows past this, so the card cannot run off-screen.
  readonly property int maxListHeight: Math.round(panel.height * 0.6)
  property int rowHeight: Math.max(Style.space(44), Style.font.iconLarge + Style.spacing.controlPaddingY * 2 + Style.space(6))
  // Row height plus the list spacing: the distance the selection travels per step,
  // which is what scrolling a row into view has to work with.
  readonly property int rowStride: rowHeight + Style.spacing.md
  // True while an async source (fd, hunspell, qalc) is still answering, so the
  // status line says "Searching…" instead of claiming there are no matches.
  readonly property bool searching: fdProc.running || spellProc.running || calcProc.running

  // Which image (if any) a row's icon draws: a path or URL as-is, a freedesktop
  // name resolved through the shell's own app library (the same lookup the menu
  // uses, so an app looks identical in both), or "" for a text glyph.
  function iconSource(row) {
    if (!row) return ""
    var kind = View.iconKind(row.icon)
    if (kind === "image") {
      var v = String(row.icon)
      return (v.indexOf("file://") === 0 || v.indexOf("image://") === 0) ? v : "file://" + v
    }
    if (kind === "name") {
      var lib = shell ? shell.appLibrary : null
      if (lib && typeof lib.iconSource === "function") return String(lib.iconSource(row.icon))
    }
    return ""
  }

  function open(payloadJson) {
    var payload = ({})
    try { payload = JSON.parse(payloadJson || "{}") } catch (e) { payload = ({}) }
    var initial = payload.initialQuery ? String(payload.initialQuery) : ""
    opened = true
    // The TextField owns the visible input and is what emits onTextChanged, so it
    // has to be reset as well: clearing only `filterText` left the previous
    // session's text sitting in the box (the launcher reopened on a stale query,
    // and the first keystroke appended to it), and it meant `initialQuery` never
    // appeared at all.
    if (field.text !== initial) field.text = initial
    filterText = initial
    selectedIndex = 0
    actionIndex = 0
    showDefaults = false
    fileHits = []
    reloadContext()
    scheduleFileSearch()
    scheduleSpellSearch()
    scheduleCalcSearch()
    rebuild()
    field.forceActiveFocus()
  }

  function close() {
    opened = false
  }

  function ping() { return "ok" }

  // ---- data + engine ----
  function reloadContext() {
    contextProc.running = false
    contextProc.running = true
  }

  // A shallow copy with the async hits (files, spell, qalc) folded in, so the
  // bound `context` property is never mutated in place.
  function contextWithAsync(fileHits, spellHits, calcResult) {
    var o = ({})
    for (var k in context) o[k] = context[k]
    o.fileHits = fileHits
    o.spellHits = spellHits
    o.calcResult = calcResult
    return o
  }

  // Every runner the view knows; the enabled subset honours the config.
  readonly property var allRunners: [Apps, Command, Calc, Web, Windows, Sessions, Places, Files, Bookmarks, Commands, Help, DateTime, Unicode, Env, Spell, Media, Workspaces, Tmux, Contacts, History, Recent, Calendar, Settings, Systemd, Packages, Kill, Man, Devices, Dictionary]
  readonly property var enabledRunners: allRunners.filter(function (r) { return Config.isEnabled(config, r.id) })

  function rebuild() {
    rows = Engine.run({
      query: Query.parse(filterText),
      fuzzy: Fuzzy,
      frecency: Frecency.bonus,
      weights: config.weights,
      perRunnerCap: config.perRunnerCap,
      runners: enabledRunners,
      ctx: contextWithAsync(fileHits, spellHits, calcResult),
      max: config.max
    })
    if (selectedIndex >= rows.length) selectedIndex = Math.max(0, rows.length - 1)
    actionIndex = 0
    // The new rows change the content height, so scroll the selection into view
    // once the list has laid out (callLater, not now: the height is still stale).
    Qt.callLater(root.revealSelection)
  }

  // Files come from fd asynchronously, and only when the query is actually a
  // file search (never for ">cmd" or a web-search keyword). A cached result for
  // the same query is used immediately.
  function scheduleFileSearch() {
    if (!Fd.shouldSearch(Query.parse(filterText), context.searchengines)) {
      if (fileHits.length > 0) { fileHits = []; rebuild() }
      return
    }
    // An own-property lookup (View.cached), never a bare property lookup: a query
    // equal to an Object.prototype member ("constructor", ...) would otherwise read
    // back an inherited function, skip the real search, and make Files.query throw.
    var hit = View.cached(fileCache, filterText)
    if (hit !== null) {
      fileHits = hit
      rebuild()
      return
    }
    fileSearchTimer.restart()
  }

  function runFileSearch() {
    var args = Fd.buildArgs(filterText, context.home, 50)
    if (args === null) {
      if (fileHits.length > 0) { fileHits = []; rebuild() }
      return
    }
    fileSearchToken = fileSearchToken + 1
    pendingFileToken = fileSearchToken
    pendingFileQuery = filterText
    fdProc.command = args
    fdProc.running = true
  }

  // Spelling suggestions: only for a "spell <word>" query, debounced, and with a
  // token so a stale result cannot overwrite a newer one.
  function scheduleSpellSearch() {
    if (!SpellSrc.shouldSearch(Query.parse(filterText))) {
      if (spellHits.length > 0) { spellHits = []; rebuild() }
      return
    }
    spellSearchTimer.restart()
  }

  function runSpellSearch() {
    var args = SpellSrc.buildArgs(SpellSrc.word(filterText), root.pluginDir)
    if (args === null) {
      if (spellHits.length > 0) { spellHits = []; rebuild() }
      return
    }
    spellToken = spellToken + 1
    pendingSpellToken = spellToken
    spellProc.command = args
    spellProc.running = true
  }

  // qalc, for inputs beyond plain arithmetic (units/currency/symbolic).
  // Debounced and token-guarded; cleared when the query no longer needs it.
  function scheduleCalcSearch() {
    var q = Query.parse(filterText)
    var want = q.mode === "calculator" || Calc.needsExternal(q.text)
    if (!want) {
      if (calcResult !== "") { calcResult = ""; rebuild() }
      return
    }
    calcSearchTimer.restart()
  }

  function runCalcSearch() {
    var expr = Query.parse(filterText).text
    if (!expr) {
      if (calcResult !== "") { calcResult = ""; rebuild() }
      return
    }
    calcToken = calcToken + 1
    pendingCalcToken = calcToken
    calcProc.command = ["node", root.pluginDir + "bin/omarchy-runner-qalc", expr]
    calcProc.running = true
  }

  function move(delta) {
    // Down on an empty query reveals the defaults, exactly as KRunner does.
    if (!listShown && delta > 0) {
      showDefaults = true
      rebuild()
      selectedIndex = 0
      return
    }
    selectedIndex = View.clampIndex(selectedIndex, rows.length, delta)
    actionIndex = 0
    revealSelection()
  }

  // Keep the selected row inside the viewport: without this the highlight walks
  // below the fold and the launcher looks like it dropped the selection.
  function revealSelection() {
    resultsFlick.contentY = View.ensureVisible(selectedIndex, rowStride, resultsFlick.height, resultsFlick.contentY)
  }

  function rowActionCount() {
    var r = rows[selectedIndex]
    return (r && r.actions) ? r.actions.length : 0
  }

  function cycleAction(delta) {
    actionIndex = View.stepIndex(actionIndex, rowActionCount(), delta)
  }

  // KRunner's arrows step a result's options when it has any; on a row with a
  // single action there is nothing to step through, so they move the list instead
  // of doing nothing.
  function arrow(delta) {
    if (View.arrowTarget(rowActionCount()) === "action") cycleAction(delta)
    else move(delta)
  }

  function recordUsage(id) {
    if (!id) return
    Util.execArgv(["node", root.pluginDir + "bin/omarchy-runner-record", String(id)])
  }

  function activate(row) {
    if (!row || !row.actions || row.actions.length === 0) return
    var a = row.actions[Math.min(actionIndex, row.actions.length - 1)]
    recordUsage(row.id)
    root.close()
    if (a.type === "command") {
      Util.execDetached(a.value)
    } else if (a.type === "terminal") {
      // Run the command in a terminal; argv (not a shell string), so the command
      // text is passed to bash verbatim and never re-parsed by an outer shell.
      Util.execArgv(["uwsm-app", "--", "xdg-terminal-exec", "--", "bash", "-lc", String(a.value)])
    } else if (a.type === "launch") {
      var argv = Desktop.execArgv(a.value)
      if (argv.length === 0) return
      if (a.terminal) Util.execArgv(["uwsm-app", "--", "xdg-terminal-exec", "--"].concat(argv))
      else Util.execArgv(argv)
    } else if (a.type === "open") {
      Util.execArgv(["xdg-open", String(a.value)])
    } else if (a.type === "focus") {
      Util.execDetached("hyprctl dispatch 'hl.dsp.focus({ window = \"address:" + a.value + "\" })'")
    } else if (a.type === "copy") {
      Util.execDetached("printf %s " + Util.shellQuote(a.value) + " | wl-copy")
    }
  }

  Process {
    id: contextProc
    command: ["node", root.pluginDir + "bin/omarchy-runner-context"]
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: {
        root.context = Ctx.parseContext(text)
        root.rebuild()
      }
    }
  }

  Timer {
    id: fileSearchTimer
    interval: 250
    onTriggered: root.runFileSearch()
  }

  Process {
    id: fdProc
    command: []
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: {
        if (!Fd.accepts(root.pendingFileToken, root.fileSearchToken)) return
        var hits = Fd.parseOutput(text)
        root.fileHits = hits
        root.fileCache = View.remember(root.fileCache, root.pendingFileQuery, hits, 20)
        root.rebuild()
      }
    }
  }

  Timer {
    id: spellSearchTimer
    interval: 150
    onTriggered: root.runSpellSearch()
  }

  Process {
    id: spellProc
    command: []
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: {
        if (!SpellSrc.accepts(root.pendingSpellToken, root.spellToken)) return
        root.spellHits = SpellSrc.parseOutput(text)
        root.rebuild()
      }
    }
  }

  Timer {
    id: calcSearchTimer
    interval: 150
    onTriggered: root.runCalcSearch()
  }

  Process {
    id: calcProc
    command: []
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: {
        if (root.pendingCalcToken !== root.calcToken) return
        root.calcResult = String(text).trim()
        root.rebuild()
      }
    }
  }

  PanelWindow {
    id: panel
    visible: root.opened
    anchors { top: true; bottom: true; left: true; right: true }
    color: "transparent"
    WlrLayershell.namespace: "omarchy-runner"
    WlrLayershell.layer: WlrLayer.Overlay
    WlrLayershell.keyboardFocus: WlrKeyboardFocus.Exclusive
    exclusionMode: ExclusionMode.Ignore

    Rectangle { anchors.fill: parent; color: root.scrim }

    MouseArea { anchors.fill: parent; onClicked: root.close() }

    BorderSurface {
      id: card
      width: root.cardWidth
      height: column.implicitHeight + card.padding * 2
      Behavior on height { NumberAnimation { duration: 120; easing.type: Easing.OutCubic } }
      radius: root.cornerRadius
      anchors.horizontalCenter: parent.horizontalCenter
      y: root.config.position === "top"
         ? Style.gapsOut
         : Math.max(Style.gapsOut, Math.round((panel.height - height) / 2))
      color: root.background
      borderSpec: root.borderSpec
      padding: Style.spacing.panelPadding

      MouseArea { anchors.fill: parent; onClicked: {} }

      Column {
        id: column
        anchors.fill: parent
        spacing: Style.spacing.md

        TextField {
          id: field
          width: parent.width
          placeholderText: "Runner — type to search, '>' for a command, '?' for tips…"
          foreground: root.foreground
          accent: root.accent
          onTextChanged: {
            root.filterText = text
            root.selectedIndex = 0
            root.actionIndex = 0
            root.showDefaults = false
            root.rebuild()
            root.scheduleFileSearch()
            root.scheduleSpellSearch()
            root.scheduleCalcSearch()
          }
          Keys.onPressed: function(event) {
            var ctrl = (event.modifiers & Qt.ControlModifier) !== 0
            var shift = (event.modifiers & Qt.ShiftModifier) !== 0
            if (event.key === Qt.Key_Escape) { root.close(); event.accepted = true }
            // KRunner: Tab / Ctrl+J and Shift+Tab / Ctrl+K move between results,
            // the arrows move between a result's options.
            else if (event.key === Qt.Key_Tab || event.key === Qt.Key_Backtab) { root.move(shift || event.key === Qt.Key_Backtab ? -1 : 1); event.accepted = true }
            else if (ctrl && event.key === Qt.Key_J) { root.move(1); event.accepted = true }
            else if (ctrl && event.key === Qt.Key_K) { root.move(-1); event.accepted = true }
            else if (event.key === Qt.Key_PageUp) { root.move(-6); event.accepted = true }
            else if (event.key === Qt.Key_PageDown) { root.move(6); event.accepted = true }
            else if (event.key === Qt.Key_Up) { root.arrow(-1); event.accepted = true }
            else if (event.key === Qt.Key_Down) { root.arrow(1); event.accepted = true }
            // Left / Right cycle the selected row's actions too (an alias KRunner
            // does not have, kept because it was the original binding here).
            else if (event.key === Qt.Key_Left) { root.cycleAction(-1); event.accepted = true }
            else if (event.key === Qt.Key_Right) { root.cycleAction(1); event.accepted = true }
            else if ((event.key === Qt.Key_Return || event.key === Qt.Key_Enter) && root.showResults) {
              root.activate(root.rows[root.selectedIndex]); event.accepted = true
            }
          }
        }

        // The result UI lives here and blends in once the user starts typing;
        // on an empty query the surface is just the input line above.
        Flickable {
          id: resultsFlick
          width: parent.width
          height: root.listShown ? Math.min(resultsColumn.implicitHeight, root.maxListHeight) : 0
          contentHeight: resultsColumn.implicitHeight
          clip: true
          interactive: contentHeight > height
          boundsBehavior: Flickable.StopAtBounds
          visible: root.listShown || opacity > 0
          opacity: root.listShown ? 1 : 0
          Behavior on opacity { NumberAnimation { duration: 120; easing.type: Easing.OutCubic } }

          Column {
            id: resultsColumn
            width: resultsFlick.width
            spacing: Style.spacing.md

            Repeater {
              model: root.rows
          delegate: Rectangle {
            required property var modelData
            required property int index
            width: column.width
            height: root.rowHeight
            radius: Style.cornerRadius
            color: index === root.selectedIndex ? Color.menu.selectedBackground : "transparent"

            // KRunner activates on a left click and shows which row a click would
            // hit; without this the pointer could see the list but never use it.
            Rectangle {
              anchors.fill: parent
              radius: parent.radius
              z: -1
              visible: rowMouse.containsMouse && index !== root.selectedIndex
              color: Color.menu.selectedBackground
              opacity: 0.5
            }

            MouseArea {
              id: rowMouse
              anchors.fill: parent
              hoverEnabled: true
              acceptedButtons: Qt.LeftButton | Qt.MiddleButton
              // Middle-click runs the row's last action (copy path, run in
              // terminal) without arming it first — the KRunner muscle memory for
              // "secondary action".
              onClicked: function(mouse) {
                if (mouse.button === Qt.MiddleButton) {
                  var last = modelData.actions && modelData.actions.length > 1 ? modelData.actions.length - 1 : 0
                  root.selectedIndex = index
                  root.actionIndex = last
                } else {
                  root.selectedIndex = index
                  root.actionIndex = 0
                }
                root.activate(modelData)
              }
            }

            // Real icons come from the shell's app library (the same lookup the
            // menu uses), so an application looks the same in both surfaces. A row
            // whose icon is a glyph ("L" for lock, "?" for help) still prints it.
            Item {
              id: iconBox
              width: Style.font.iconLarge
              height: Style.font.iconLarge
              anchors.left: parent.left
              anchors.leftMargin: Style.space(10)
              anchors.verticalCenter: parent.verticalCenter

              Image {
                id: rowIcon
                anchors.fill: parent
                visible: source !== ""
                source: root.iconSource(modelData)
                fillMode: Image.PreserveAspectFit
                sourceSize.height: Style.font.iconLarge
                asynchronous: true
              }
              Text {
                anchors.centerIn: parent
                visible: rowIcon.source === ""
                text: modelData.title.length > 0 ? modelData.title.charAt(0).toUpperCase() : "•"
                color: index === root.selectedIndex ? root.accent : Color.muted
                font.family: Style.font.family
                font.pixelSize: Style.font.caption
              }
            }

            Column {
              anchors.left: iconBox.right
              anchors.leftMargin: Style.space(8)
              anchors.right: parent.right
              anchors.rightMargin: Style.space(10)
              anchors.verticalCenter: parent.verticalCenter
              spacing: 0

              Text {
                width: parent.width
                textFormat: Text.PlainText
                elide: Text.ElideRight
                text: modelData.title
                color: index === root.selectedIndex ? root.accent : root.foreground
                font.family: Style.font.family
                font.pixelSize: Style.font.title
              }
              Text {
                width: parent.width
                textFormat: Text.PlainText
                elide: Text.ElideRight
                visible: modelData.subtitle !== ""
                text: {
                  var base = modelData.category + (modelData.subtitle ? "  ·  " + modelData.subtitle : "")
                  if (index === root.selectedIndex && modelData.actions && modelData.actions.length > 1) {
                    var a = modelData.actions[Math.min(root.actionIndex, modelData.actions.length - 1)]
                    return base + "    [←/→] " + a.title
                  }
                  return base
                }
                color: Color.muted
                font.family: Style.font.family
                font.pixelSize: Style.font.caption
              }
            }
          }
        }

            Text {
              width: parent.width
              textFormat: Text.PlainText
              visible: root.listShown
              text: View.statusText(root.rows.length, root.searching)
              color: Color.muted
              font.family: Style.font.family
              font.pixelSize: Style.font.caption
            }
          }
        }
      }
    }
  }
}
