import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import ts from "typescript";

const entry = "@/components/ui";
const ui = "src/components/ui/";
const layers = ["foundations", "primitives", "composites", "patterns", "workspaces"];
const root = "src/app/layout.tsx";
const dependencies = {
  domain: ["domain"],
  server: ["domain", "server"],
  components: ["domain", "components"],
  features: ["domain", "components", "features"],
};
const serverDependencies = {
  auth: ["db"],
  db: [],
  services: ["auth", "db"],
};
const allowedCss = new Set(["src/app/tokens.css", "src/app/globals.css"]);
const assets = new Set(
  readdirSync("public/ui", { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => posix.join(item.parentPath.replaceAll("\\", "/"), item.name).slice("public".length)),
);
const usedAssets = new Set();

function checkAsset(file, url) {
  const [path] = url.split(/[?#]/);
  if (!path.startsWith("/ui/")) return;
  if (!assets.has(path)) {
    console.error(file, "找不到素材", path);
    process.exitCode = 1;
  }
  usedAssets.add(path);
}

for (const path of readdirSync("src", { recursive: true })) {
  const file = "src/" + path.replaceAll("\\", "/");
  const internal = file.startsWith(ui);
  const scope = file.split("/")[1];
  const layer = file.slice(ui.length).split("/")[0];
  if (internal && file !== ui + "index.ts" && /\.(tsx?|css)$/.test(file) && !layers.includes(layer)) {
    console.error(file, "請將元件和樣式放在對應的 UI 層級。");
    process.exitCode = 1;
  }
  if (!internal && /\.(css|scss|sass)$/.test(file) && !allowedCss.has(file)) {
    console.error(file, "請將元件樣式移到 src/components/ui。");
    process.exitCode = 1;
  }
  if (file.endsWith(".css")) {
    const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, url] of css.matchAll(/url\(\s*["']?([^"'\s)]+)/g)) checkAsset(file, url);
    if (internal && ["patterns", "workspaces"].includes(layer)) {
      for (const [, selector] of css.matchAll(/([^{}]+)\{/g)) {
        if (/\[data-(?:size|variant|circle|layout|stepper|hide-label)\b|\.react-aria-|(?:^|[\s>+~,(])(?:label|input|select|textarea|kbd)(?![\w-])|\[role=["']?(?:switch|radiogroup|radio|checkbox|combobox|searchbox)\b/i.test(selector)) {
          console.error(file, "請透過共用元件的 props 調整欄位和控制項，不要改寫內部選擇器。", selector.trim());
          process.exitCode = 1;
        }
      }
    }
    continue;
  }
  if (!/\.(?:mjs|[jt]sx?)$/.test(file)) continue;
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
    if (!module || !ts.isStringLiteral(module)) continue;
    const name = module.text;
    const target = name.startsWith(".")
      ? posix.join(posix.dirname(file), name)
      : name.replace(/^@\//, "src/");
    if (/^(?:\.next|build|out|dist|test-results|playwright-report|coverage|docs\/archive)\//.test(target)) {
      report(module, "原始碼不可引用建置產物、測試輸出或封存檔。");
    }
    const dependency = target.split("/")[1];
    if (scope === "server" && target.startsWith("src/server/")) {
      const group = file.split("/")[2];
      const required = target.split("/")[2];
      if (required in serverDependencies && group !== required && !serverDependencies[group]?.includes(required)) {
        report(module, `server/${group} 不可反向依賴 server/${required}。`);
      }
    }
    const typeOnly = ts.isImportDeclaration(statement)
      ? statement.importClause?.isTypeOnly
      : statement.isTypeOnly;
    if (
      target.startsWith("src/") &&
      dependencies[scope] &&
      !dependencies[scope].includes(dependency) &&
      !(scope === "features" && dependency === "server" && typeOnly)
    ) {
      report(module, `${scope} 不可直接依賴 ${dependency}。`);
    }
    if (internal) {
      if (name === entry || target === ui + "index") {
        report(module, "庫內請直接匯入實作，避免透過公開入口循環引用。");
      } else if (target.startsWith(ui) && file !== ui + "index.ts") {
        const dependency = target.slice(ui.length).split("/")[0];
        if (layers.indexOf(dependency) > layers.indexOf(layer)) {
          report(module, `${layer} 不可反向依賴 ${dependency}。`);
        }
      }
      continue;
    }
    if (name === entry) continue;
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
    if (ts.isStringLiteralLike(node)) checkAsset(file, node.text);
    if (file !== ui + "foundations/use-appearance.ts" && ts.isPropertyAccessExpression(node)
      && /^(?:theme|scale)$/.test(node.name.text) && node.expression.getText(source).endsWith("dataset")
      && ((ts.isBinaryExpression(node.parent) && node.parent.left === node &&
        node.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) || ts.isDeleteExpression(node.parent))) {
      report(node, "請由 useAppearance 統一更新主題與縮放。");
    }
    if (internal) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = node.tagName.getText(source);
        if (["patterns", "workspaces"].includes(layer) && ["input", "textarea", "select"].includes(tag)) {
          report(node, "請使用共用欄位元件，新增輸入類型時先在 primitives 或 components 實作。");
        }
        if (["button", "Trigger", "a", "NextLink"].includes(tag) && ts.isJsxElement(node.parent)) {
          const children = node.parent.children.filter(child =>
            !(ts.isJsxText(child) && !child.text.trim()) &&
            !(ts.isJsxSelfClosingElement(child) && child.tagName.getText(source) === "Tooltip")
          );
          if (children.length === 1 && ts.isJsxSelfClosingElement(children[0]) &&
              children[0].tagName.getText(source) === "Icon") {
            report(node, "純圖示操作請使用 IconButton 或 AriaIconButton。");
          }
        }
      }
      ts.forEachChild(node, visit);
      return;
    }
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

for (const asset of assets) {
  if (!usedAssets.has(asset)) {
    console.error("未使用的公開素材", asset);
    process.exitCode = 1;
  }
}
