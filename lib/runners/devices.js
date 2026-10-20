// runners/devices.js — mount / unmount / open block devices via udisks.
//
// KRunner lists mountable devices; here the data comes from ctx.devices (lsblk).
// Commands use `udisksctl ... -b <device>` with a validated /dev path. Pure;
// node + QML compatible.

var DEVICE = /^\/dev\/[A-Za-z0-9._-]+$/;

function devicePath(name) {
  var s = String(name == null ? "" : name);
  if (s.charAt(0) !== "/") s = "/dev/" + s;
  return DEVICE.test(s) ? s : "";
}

function query(text, ctx) {
  var devices = (ctx && ctx.devices) || [];
  var out = [];
  devices.forEach(function (d) {
    if (!d || !d.name) return;
    var dev = devicePath(d.name);
    if (!dev) return;
    var mounted = d.mountpoint ? String(d.mountpoint) : "";
    var actions = [];
    if (mounted) {
      actions.push({ title: "Open", type: "open", value: mounted });
      actions.push({ title: "Unmount", type: "command", value: "udisksctl unmount -b " + dev });
    } else {
      actions.push({ title: "Mount", type: "command", value: "udisksctl mount -b " + dev });
    }
    out.push({
      id: "device:" + dev,
      title: d.label ? d.label + "  (" + dev + ")" : dev,
      subtitle: mounted || "not mounted",
      icon: "D",
      category: "Devices",
      matchText: "device drive disk " + dev + " " + (d.label || "") + " " + mounted,
      actions: actions
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "devices", title: "Devices", query: query, devicePath: devicePath };
}
