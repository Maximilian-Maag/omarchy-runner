import Quickshell
import Quickshell.Io
import Quickshell.Wayland
import QtQuick
import qs.Commons
import qs.Ui

// Runner — de-risk scaffold.
//
// Proves two things before the real design is committed to:
//   1. a THIRD-PARTY plugin directory can `import qs.Ui` / `qs.Commons`
//      (so it inherits the menu's components, colours and theme);
//   2. the `menu` summon/toggle lifecycle works for a non-omarchy.* id.
//
// Surface mirrors omarchy.menu: a fullscreen layer-shell PanelWindow on the
// overlay layer with exclusive keyboard focus, and a centered card.
Item {
  id: root

  // ---- host-injected contract (see shell/plugins/menu/Menu.qml) ----
  property string omarchyPath: Quickshell.env("OMARCHY_PATH")
  property var shell: null
  property var manifest: null

  property bool opened: false
  property string filterText: ""
  property int selectedIndex: 0

  function open(payloadJson) {
    filterText = ""
    selectedIndex = 0
    opened = true
    field.forceActiveFocus()
  }

  function close() {
    opened = false
  }

  function ping() { return "ok" }

  // ---- theme tokens (same as the menu) ----
  property color background: Color.menu.background
  property color foreground: Color.menu.text
  property color accent: Color.menu.selectedText
  property color scrim: Color.menu.scrim
  property var borderSpec: Border.surfaceSpec("menu", "border", Color.menu.border, Math.max(1, Style.space(2)))
  readonly property int cornerRadius: Style.cornerRadius
  property int cardWidth: Math.min(Style.space(520), panel.width - Style.gapsOut * 2)
  property int rowHeight: Math.max(Style.space(34), Style.font.title + Style.spacing.controlPaddingY * 2)

  // ---- scaffold runner: static rows, live-filtered ----
  property var allRows: [
    { label: "Scaffold OK — qs.Ui imported", detail: "This card is omarchy.menu's own components", icon: "✓" },
    { label: "Applications runner", detail: "tier 1", icon: ">" },
    { label: "Calculator runner", detail: "tier 1", icon: "=" },
    { label: "Files (fd, $HOME)", detail: "tier 2", icon: "/" },
    { label: "Windows / sessions", detail: "tier 1", icon: "@" }
  ]
  readonly property var rows: {
    if (!filterText) return allRows
    var q = filterText.toLowerCase()
    return allRows.filter(function(r) { return r.label.toLowerCase().indexOf(q) !== -1 })
  }

  function move(delta) {
    if (rows.length === 0) return
    selectedIndex = Math.max(0, Math.min(rows.length - 1, selectedIndex + delta))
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

      Item {
        id: keyCatcher
        anchors.fill: parent
        focus: true
        Keys.priority: Keys.BeforeItem
        Keys.onPressed: function(event) {
          if (event.key === Qt.Key_Escape) { root.close(); event.accepted = true }
          else if (event.key === Qt.Key_Up) { root.move(-1); event.accepted = true }
          else if (event.key === Qt.Key_Down) { root.move(1); event.accepted = true }
          else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) { root.close(); event.accepted = true }
        }
      }

      Column {
        id: column
        anchors.fill: parent
        spacing: Style.spacing.md

        Text {
          textFormat: Text.PlainText
          width: parent.width
          text: "Runner (scaffold)"
          color: root.accent
          font.family: Style.font.family
          font.pixelSize: Style.font.title
        }

        TextField {
          id: field
          width: parent.width
          placeholderText: "Type to search…"
          color: root.foreground
          accent: root.accent
          onTextChanged: { root.filterText = text; root.selectedIndex = 0 }
          Keys.onPressed: function(event) {
            if (event.key === Qt.Key_Escape) { root.close(); event.accepted = true }
            else if (event.key === Qt.Key_Up) { root.move(-1); event.accepted = true }
            else if (event.key === Qt.Key_Down) { root.move(1); event.accepted = true }
            else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) { root.close(); event.accepted = true }
          }
        }

        Repeater {
          model: root.rows
          delegate: Rectangle {
            required property var modelData
            required property int index
            width: column.width
            height: root.rowHeight
            color: index === root.selectedIndex ? Color.menu.selectedBackground : "transparent"
            radius: Style.cornerRadius

            Text {
              anchors.left: parent.left
              anchors.leftMargin: Style.space(8)
              anchors.verticalCenter: parent.verticalCenter
              textFormat: Text.PlainText
              text: modelData.icon + "  " + modelData.label + "   —   " + modelData.detail
              color: root.foreground
              font.family: Style.font.family
              font.pixelSize: Style.font.body
            }
          }
        }

        Text {
          width: parent.width
          textFormat: Text.PlainText
          text: root.rows.length + " result(s) — Esc to close"
          color: Color.muted
          font.family: Style.font.family
          font.pixelSize: Style.font.caption
        }
      }
    }
  }
}
