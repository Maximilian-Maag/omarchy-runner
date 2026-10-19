// sources/vcard.js — parse vCard (.vcf) text into contacts.
//
// Reads FN (formatted name), EMAIL and TEL from each BEGIN:VCARD block. Tolerant
// of CRLF and property parameters ("EMAIL;TYPE=work:…"). Pure; node + QML
// compatible.

function firstLine(block, key) {
  var re = new RegExp("^" + key + "(?:;[^:]*)?:(.*)$", "im");
  var m = re.exec(block);
  return m ? m[1].trim() : "";
}

function parseVcards(text) {
  var out = [];
  var blocks = String(text == null ? "" : text).split(/BEGIN:VCARD/i);
  for (var i = 1; i < blocks.length; i++) {
    var block = blocks[i].split(/END:VCARD/i)[0];
    var name = firstLine(block, "FN");
    var email = firstLine(block, "EMAIL");
    var tel = firstLine(block, "TEL");
    if (name || email || tel) out.push({ name: name, email: email, tel: tel });
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { parseVcards: parseVcards };
}
