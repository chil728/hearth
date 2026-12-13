import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import ts from "typescript";

const entry = "@/components/ui";
const root = "src/app/layout.tsx";
const allowedCss = new Set(["src/app/tokens.css", "src/app/globals.css"]);

for (const path of readdirSync("src", { recursive: true })) {
  const file = "src/" + path.replaceAll("\\", "/");
  if (file.startsWith("src/components/ui/")) continue;
  if (/\.(css|scss|sass)$/.test(file) && !allowedCss.has(file)) {
    console.error(file, "請將元件樣式移到 src/components/ui。");
    process.exitCode = 1;
  }
  if (!/\.[jt]sx?$/.test(file)) continue;
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const external = new Set();

  function report(node, message) {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    console.error(`${file}:${line + 1} ${message}`);
    process.exitCode = 1;
  }

  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    const module = statement.moduleSpecifier;
    if (!module || !ts.isStringLiteral(module) || module.text === entry) continue;
    const name = module.text;
    const target = name.startsWith(".")
      ? posix.join(posix.dirname(file), name)
      : name.replace(/^@\//, "src/");
    if (/^src\/components\/ui(?:\/|$)/.test(target)) {
      report(module, `請從 ${entry} 公開入口匯入。`);
    }
    if (/\.(css|scss|sass)$/.test(name) && !(file === root && name === "./globals.css")) {
      report(module, "請在元件庫內匯入樣式。");
    }
    if (
      !ts.isImportDeclaration(statement) ||
      name.startsWith(".") ||
      name.startsWith("@/") ||
      name === "react"
    )
      continue;
    const clause = statement.importClause;
    if (clause?.name) external.add(clause.name.text);
    const bindings = clause?.namedBindings;
    if (!bindings) continue;
    if (ts.isNamespaceImport(bindings)) external.add(bindings.name.text);
    else for (const item of bindings.elements) external.add(item.name.text);
  }

  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source);
      const documentTag = file === root && (tag === "html" || tag === "body");
      if (!documentTag && (/^[a-z]/.test(tag) || external.has(tag.split(".")[0]))) {
        report(node, `請改用 ${entry} 的元件，勿直接使用 <${tag}>。`);
      }
      for (const attr of node.attributes.properties) {
        if (
          ts.isJsxAttribute(attr) &&
          ["className", "style", "dangerouslySetInnerHTML"].includes(attr.name.getText(source))
        ) {
          report(attr, "請使用元件提供的樣式與內容屬性。");
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
