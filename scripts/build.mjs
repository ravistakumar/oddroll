// Joins the source modules into one HTML file that works offline, and refreshes the agent skill.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDE, EXAMPLE } from "../src/core/prompt.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const ORDER = ["afteryou", "dog", "cheese", "socks", "whofirst", "twins", "ghosts", "dishes"];
const virtual = { "src/web/examples.js": `export const EXAMPLES = {${ORDER.filter((k) => fs.existsSync(path.join(root, `examples/${k}.json`))).map((k) => `${JSON.stringify(k)}: ${JSON.stringify(JSON.parse(read(`examples/${k}.json`)))}`).join(",\n")}};` };

// Every module becomes a function that returns its exports, so names never clash.
function bundle(entry) {
  const ids = new Map(), out = [];
  const visit = (file) => {
    if (ids.has(file)) return ids.get(file);
    const id = `m${ids.size}`; ids.set(file, id);
    const names = [];
    let code = (virtual[file] ?? read(file)).replace(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";?[ \t]*$/gm, (_, list, from) =>
      `const {${list.replace(/\s+as\s+/g, ": ")}} = ${visit(path.posix.join(path.posix.dirname(file), from))};`);
    if (/^import /m.test(code)) throw new Error(`unsupported import in ${file}`);
    code = code.replace(/^export\s+(const|let|class|async function|function\*?)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
    if (/^export\s+let /m.test(virtual[file] ?? read(file))) throw new Error(`"export let" would be frozen at its first value in ${file}`);
    if (/^export /m.test(code) || /^(const|let) [\w$]+ = [^;{(\n]*, [\w$]+ = /m.test(code.split("\n").filter((l) => names.some((n) => l.startsWith(`const ${n} =`))).join("\n"))) throw new Error(`unsupported export in ${file}`);
    out.push(`// ${file}\nconst ${id} = await (async () => {\n${code}\nreturn { ${names.join(", ")} };\n})();`);
    return id;
  };
  visit(entry);
  return out.join("\n");
}

const script = bundle("src/web/app.js").replace(/<\/script/gi, "<\\/script");
const html = read("src/web/index.html").replace("/*STYLE*/", () => read("src/web/style.css")).replace("/*SCRIPT*/", () => script);
const skill = `---
name: oddroll
description: Invent strange paper dice and a small game to go with them, with exact odds, as a page to play and print. Use when someone asks for custom dice, a dice game for a family, a classroom or a game night, a probability lesson, dice that beat each other in a loop, a fair way to decide who goes first, or the true odds of a dice game.
license: MIT
---

# oddroll

You describe the dice and the rules in a JSON recipe. The oddroll program counts the exact odds, checks what you claim, and makes a page to play on and to print the paper dice from. Don't work out odds yourself, and don't guess them: people can get wrong answers from you, but not from the program.

## Steps

1. Write the recipe to a file such as \`game.json\`, following the guide below.
2. Run \`node <oddroll folder>/bin/oddroll.mjs make game.json --picture\`. The oddroll folder is two levels above this file.
3. If it lists problems, fix the recipe and run it again. It also tells you the true odds, so you can see how far off the game is.
4. With \`--picture\` it also saves a PNG of every face. Look at it if you can.
5. Give the user the HTML page and tell them the odds that the program printed. For the paper dice: print at 100% on heavy paper, cut, fold and glue. Paper dice are never perfectly fair, so real rolls will differ a little.

## Recipe guide

${GUIDE}

## Example

\`\`\`json
${EXAMPLE}
\`\`\`
`;
const front = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>oddroll: strange dice with the true odds</title>
<meta property="og:title" content="Pick a die. I will politely take another.">
<meta property="og:description" content="Ask any AI for strange dice and the game that goes with them, with the true odds. Free, works with any chatbot.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://ravistakumar.github.io/oddroll/docs/page.png">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("oddroll.html" + location.hash)</script>
<a href="oddroll.html">Open oddroll</a>
</html>
`;
const files = { "oddroll.html": html, "index.html": front, "skills/oddroll/SKILL.md": skill };
let stale = 0;
for (const [f, body] of Object.entries(files)) {
  const old = fs.existsSync(path.join(root, f)) ? read(f) : null;
  if (process.argv.includes("--check")) { if (old !== body) { console.error(`${f} is out of date. Run: npm run build`); stale = 1; } }
  else { fs.writeFileSync(path.join(root, f), body); console.log(`${f}  ${(body.length / 1024).toFixed(0)} KB`); }
}
process.exitCode = stale;
