// runners/packages.js — "install <pkg>" -> omarchy pkg add.
//
// KRunner's Software Center installs not-installed apps; here the Omarchy
// equivalent is `omarchy pkg add`, which is biometric-gated, so this is a row the
// user chooses, never an automatic action. The name is validated (no shell
// metacharacters) before it is interpolated into a command. Pure; node + QML
// compatible.

var PREFIX = /^install(?:ation)?\s+(\S.*)$/i;
var SAFE_NAME = /^[A-Za-z0-9@._+-]+$/;

function query(text) {
  var m = PREFIX.exec(String(text == null ? "" : text).trim());
  if (!m) return [];
  var name = m[1].trim();
  if (!SAFE_NAME.test(name)) return [];
  return [{
    id: "install:" + name,
    title: "Install " + name,
    subtitle: "omarchy pkg add (asks for your key)",
    icon: "P",
    category: "Packages",
    score: 700,
    actions: [{ title: "Install", type: "command", value: "omarchy pkg add " + name }]
  }];
}

if (typeof module !== "undefined") {
  module.exports = { id: "packages", title: "Packages", query: query };
}
