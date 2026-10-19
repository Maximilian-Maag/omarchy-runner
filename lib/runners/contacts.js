// runners/contacts.js — a contact name -> email / phone actions.
//
// KRunner's addressbook runner: match a contact and offer to contact them. The
// contacts come from ctx.contacts (parsed from the omarchy-contacts vdir).
// Pure; node + QML compatible.

function query(text, ctx) {
  var contacts = (ctx && ctx.contacts) || [];
  var out = [];
  contacts.forEach(function (c) {
    if (!c) return;
    var title = c.name || c.email || c.tel;
    if (!title) return;
    var bits = [];
    if (c.email) bits.push(c.email);
    if (c.tel) bits.push(c.tel);
    var actions = [];
    if (c.email) actions.push({ title: "Email", type: "open", value: "mailto:" + c.email });
    if (c.tel) actions.push({ title: "Call", type: "copy", value: c.tel });
    out.push({
      id: "contact:" + (c.email || c.tel || title),
      title: title,
      subtitle: bits.join(" · "),
      icon: "C",
      category: "Contacts",
      matchText: "contact " + title + " " + bits.join(" "),
      actions: actions
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "contacts", title: "Contacts", query: query };
}
