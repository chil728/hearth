import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

function report(message) {
  console.error(message);
  process.exitCode = 1;
}

// Check the working tree, including ignored files. Never print credential contents.
const privateFile = /^(?:\.env(?:\..*)?|.*\.env|.*(?:client_secret|credentials).*\.json|first-login-.*\.txt|(?:mongo|database|backup)\.json|.*\.(?:key|pem|hearth))$/i;
const documents = [];
function inspect(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, item.name);
    if (privateFile.test(item.name)) report(`請將密鑰或執行期資料移出專案（位於 ${dir}）。`);
    if (/\.log(?:\..*)?$|\.tsbuildinfo$/i.test(item.name)) report(`請清理工作產物 ${file}`);
    if (item.isSymbolicLink()) continue;
    if (item.isDirectory()) {
      if (![".git", ".next", "node_modules"].includes(item.name)) inspect(file);
      continue;
    }
    if (!item.name.endsWith(".md")) continue;
    if (dir === "docs" || dir.startsWith(join("docs", "skills")) || file === "README.md") documents.push(file);
    else if (file !== "AGENTS.md") report(`專案文件請放在 docs/ 內，發現 ${file}`);
  }
}
inspect(".");

for (const file of documents) {
  const text = readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const [, url] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(?:[a-z]+:|#|\/)/i.test(url)) continue;
    const target = decodeURIComponent(url.split("#")[0]);
    if (!existsSync(join(dirname(file), target))) report(`${file} 找不到連結目標 ${target}`);
  }
}
