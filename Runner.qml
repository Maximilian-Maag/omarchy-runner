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
import "lib/engine.js" as Engine
import "lib/sources/context.js" as Ctx
import "lib/sources/fd.js" as Fd
import "lib/runners/applications.js" as Apps
import "lib/runners/calculator.js" as Calc
import "lib/runners/web.js" as Web
import "lib/runners/windows.js" as Windows
import "lib/runners/sessions.js" as Sessions
import "lib/runners/places.js" as Places
import "lib/runners/files.js" as Files
import "lib/runners/bookmarks.js" as Bookmarks
import "lib/runners/plugins.js" as Commands

Item {
  id: root

  // ---- host-injected contract (see shell/plugins/menu/Menu.qml) ----
  property string omarchyPath: Quickshell.env("OMARCHY_PATH")
  property var shell: null
  property var manifest: null

  property bool opened: false
  property string filterText: ""
  property int selectedIndex: 0
  property var rows: []
  property var context: ({ desktopEntries: [], windows: [], places: [], bookmarks: [], searchengines: {}, home: "" })
  property var fileHits: []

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
  property int rowHeight: Math.max(Style.space(40), Style.font.title + Style.spacing.controlPaddingY * 2 + Style.space(6))

  function open(payloadJson) {
    var payload = ({})
    try { payload = JSON.parse(payloadJson || "{}") } catch (e) { payload = ({}) }
    if (payload.initialQuery) filterText = String(payload.initialQuery)
    else filterText = ""
    selectedIndex = 0
    fileHits = []
    opened = true
    reloadContext()
    scheduleFileSearch()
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

  function rebuild() {
    var ctx = context
    ctx.fileHits = fileHits
    rows = Engine.run({
      query: Query.parse(filterText),
      fuzzy: Fuzzy,
      runners: [Apps, Calc, Web, Windows, Sessions, Places, Files, Bookmarks, Commands],
      ctx: ctx,
      max: 40
    })
    if (selectedIndex >= rows.length) selectedIndex = Math.max(0, rows.length - 1)
  }

  // Files come from fd asynchronously: debounce, then let the result rebuild the
  // list. A short/empty query never touches the disk.
  function scheduleFileSearch() {
    fileSearchTimer.restart()
  }

  function runFileSearch() {
    var args = Fd.buildArgs(filterText, context.home, 50)
    if (args === null) {
      if (fileHits.length > 0) { fileHits = []; rebuild() }
      return
    }
    fdProc.command = args
    fdProc.running = true
  }

  function move(delta) {
    if (rows.length === 0) return
    selectedIndex = Math.max(0, Math.min(rows.length - 1, selectedIndex + delta))
  }

  function activate(row) {
    if (!row || !row.actions || row.actions.length === 0) return
    var a = row.actions[0]
    root.close()
    if (a.type === "command" || a.type === "launch") {
      if (a.terminal) Util.execDetached("uwsm-app -- xdg-terminal-exec -- " + a.value)
      else Util.execDetached(a.value)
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
        root.fileHits = Fd.parseOutput(text)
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
      radius: root.cornerRadius
      anchors.horizontalCenter: parent.horizontalCenter
      y: Math.max(Style.gapsOut, Math.round((panel.height - height) / 2))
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
          placeholderText: "Runner — type to search, '>' for a command…"
          foreground: root.foreground
          accent: root.accent
          onTextChanged: {
            root.filterText = text
            root.selectedIndex = 0
            root.rebuild()
            root.scheduleFileSearch()
          }
          Keys.onPressed: function(event) {
            if (event.key === Qt.Key_Escape) { root.close(); event.accepted = true }
            else if (event.key === Qt.Key_Up) { root.move(-1); event.accepted = true }
            else if (event.key === Qt.Key_Down) { root.move(1); event.accepted = true }
            else if (event.key === Qt.Key_PageUp) { root.move(-6); event.accepted = true }
            else if (event.key === Qt.Key_PageDown) { root.move(6); event.accepted = true }
            else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
              root.activate(root.rows[root.selectedIndex]); event.accepted = true
            }
          }
        }

        Repeater {
          model: root.rows
          delegate: Rectangle {
            required property var modelData
            required property int index
            width: column.width
            height: root.rowHeight
            radius: Style.cornerRadius
            color: index === root.selectedIndex ? Color.menu.selectedBackground : "transparent"

            Column {
              anchors.left: parent.left
              anchors.leftMargin: Style.space(10)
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
                text: modelData.category + (modelData.subtitle ? "  ·  " + modelData.subtitle : "")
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
          text: root.rows.length === 0
                ? (root.filterText === "" ? "Type to search…" : "No matches")
                : root.rows.length + " result(s)"
          color: Color.muted
          font.family: Style.font.family
          font.pixelSize: Style.font.caption
        }
      }
    }
  }
}
