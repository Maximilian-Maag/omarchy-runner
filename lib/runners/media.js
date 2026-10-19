// runners/media.js — transport and volume through Omarchy's own controls.
//
// There is no playerctl on this machine; playback is driven by
// `omarchy-shell media …` and volume by `omarchy-audio-output-volume`, which
// also raises Omarchy's on-screen display, so these follow the machine rather
// than a generic guess. Rows carry `matchText` (no fixed score), so the engine's
// fuzzy scoring shows them only when the query is about media. Pure; node + QML
// compatible.

var ACTIONS = [
  { id: "media:playPause", title: "Play / Pause", icon: "⏯",
    keywords: "play pause toggle resume", cmd: "omarchy-shell media playPause" },
  { id: "media:next", title: "Next track", icon: "⏭",
    keywords: "next skip forward track song", cmd: "omarchy-shell media next" },
  { id: "media:previous", title: "Previous track", icon: "⏮",
    keywords: "previous prev back skip track song", cmd: "omarchy-shell media previous" },
  { id: "media:volume-up", title: "Volume up", icon: "🔊",
    keywords: "volume up raise louder sound", cmd: "omarchy-audio-output-volume raise" },
  { id: "media:volume-down", title: "Volume down", icon: "🔉",
    keywords: "volume down lower quieter sound", cmd: "omarchy-audio-output-volume lower" },
  { id: "media:mute", title: "Mute", icon: "🔇",
    keywords: "mute unmute silence volume sound", cmd: "omarchy-audio-output-volume mute-toggle" }
];

function query() {
  var out = [];
  for (var i = 0; i < ACTIONS.length; i++) {
    var a = ACTIONS[i];
    out.push({
      id: a.id,
      title: a.title,
      subtitle: "Media",
      icon: a.icon,
      category: "Media",
      matchText: a.title + " " + a.keywords,
      actions: [{ title: a.title, type: "command", value: a.cmd }]
    });
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "media", title: "Media", query: query, ACTIONS: ACTIONS };
}
