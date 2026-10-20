// sources/lsblk.js — flatten `lsblk -J` into a device list.
//
// lsblk nests partitions under their disk (children), so this walks the tree.
// Pure; node + QML compatible.

function one(node) {
  return {
    name: String(node.name),
    label: String(node.label == null ? "" : node.label),
    mountpoint: String(node.mountpoint == null ? "" : node.mountpoint),
    type: String(node.type == null ? "" : node.type)
  };
}

function parseLsblk(text) {
  var data = null;
  try { data = JSON.parse(String(text == null ? "" : text)); } catch (e) { data = null; }
  if (!data || !Array.isArray(data.blockdevices)) return [];
  var out = [];
  var walk = function (list) {
    list.forEach(function (node) {
      if (!node || !node.name) return;
      out.push(one(node));
      if (Array.isArray(node.children)) walk(node.children);
    });
  };
  walk(data.blockdevices);
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { parseLsblk: parseLsblk };
}
