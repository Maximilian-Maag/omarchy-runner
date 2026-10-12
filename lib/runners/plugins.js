// runners/plugins.js — the user's own Omarchy plugin commands, as launcher rows.
//
// A curated list of the machine's plugin CLIs so the launcher is also the front
// door to them (invert, PDF night mode, the passkey broker, …) rather than five
// more keybindings. Each row runs its command detached. Pure; node + QML
// compatible.

var COMMANDS = [
  { id: "plugin:invert-window", title: "Invert focused window", cmd: "omarchy-toggle-invert window" },
  { id: "plugin:invert-desktop", title: "Invert desktop", cmd: "omarchy-toggle-invert desktop" },
  { id: "plugin:pdf-night", title: "PDF dark / light toggle", cmd: "omarchy-toggle-pdf-night" },
  { id: "plugin:passkey-sites", title: "Passkey broker: sites", cmd: "passkey-broker sites" },
  { id: "plugin:clipboard", title: "Clipboard history", cmd: "omarchy-shell shell toggle omarchy.clipboard '{}'" },
  { id: "plugin:emojis", title: "Emoji picker", cmd: "omarchy-shell shell toggle omarchy.emojis '{}'" },
  { id: "plugin:restart-shell", title: "Restart Omarchy shell", cmd: "omarchy-restart-shell" }
];

function asCandidates() {
  var out = [];
  COMMANDS.forEach(function (c) {
    out.push({
      id: c.id,
      title: c.title,
      subtitle: "Command",
      icon: "*",
      category: "Commands",
      matchText: c.title,
      actions: [{ title: c.title, type: "command", value: c.cmd }]
    });
  });
  return out;
}

function query() {
  return asCandidates();
}

if (typeof module !== "undefined") {
  module.exports = { id: "plugins", title: "Commands", query: query };
}
