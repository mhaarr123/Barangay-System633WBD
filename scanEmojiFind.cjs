const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "frontend", "src");
const results = [];

function walk(d) {
  for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, ent.name);
    if (ent.isDirectory()) walk(full);
    else if (/\.(jsx|js|css)$/.test(ent.name)) {
      const content = fs.readFileSync(full, "utf8");
      // Find non-ASCII / emoji characters
      const matches = [];
      for (let i = 0; i < content.length; i++) {
        const code = content.charCodeAt(i);
        if (code > 0x24f || (code >= 0x2190 && code <= 0x21ff)) {
          // skip common accented but keep it simple
          matches.push({ char: content[i], code });
        }
      }
      if (matches.length) {
        results.push({ file: path.relative(__dirname, full), matches });
      }
    }
  }
}

walk(dir);
if (results.length === 0) {
  console.log("No non-ASCII characters found in frontend/src");
} else {
  for (const r of results) {
    const chars = [...new Set(r.matches.map((m) => m.char))].join(" ");
    console.log(`${r.file}: ${chars}`);
  }
}
