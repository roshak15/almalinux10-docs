import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CSS_FILES = [
  'css/tokens.css',
  'css/components.css'
];

const JS_FILES = [
  'js/data-chapters-1.js',
  'js/data-chapters-2.js',
  'js/tools.js',
  'js/terminal.js',
  'js/dashboards.js',
  'js/app.js'
];

function readRequiredFile(relPath) {
  const absPath = path.join(__dirname, relPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Chybějící vstupní soubor: ${absPath}`);
  }
  return fs.readFileSync(absPath, 'utf8');
}

function escapeCssForInline(css) {
  return css.replace(/<\/style/gi, '<\\/style');
}

function escapeJsForInline(js) {
  return js.replace(/<\/script/gi, '<\\/script');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripLocalAssetTag(html, relPath, type) {
  const escapedPath = escapeRegex(relPath);
  if (type === 'css') {
    const linkRe = new RegExp(
      `<link\\b[^>]*href=["'](?:\\.\\/)?${escapedPath}["'][^>]*>\\s*`,
      'gi'
    );
    return html.replace(linkRe, '');
  }
  const scriptRe = new RegExp(
    `<script\\b[^>]*src=["'](?:\\.\\/)?${escapedPath}["'][^>]*>\\s*<\\/script>\\s*`,
    'gi'
  );
  return html.replace(scriptRe, '');
}

function checkExternalAssets(standaloneHtml) {
  // Nejprve zkontrolujeme samotné inline <script> bloky jen tak, aby se neprohledávaly stringy s příklady (např. curl https://...)
  // Externí <script src="http..."> ale zachovat pro kontrolu!
  const htmlWithoutInlineScriptBodies = standaloneHtml.replace(
    /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi,
    ''
  );

  const issues = [];

  const externalTagRe = /<(?:link|script|img)\b[^>]*\b(?:href|src)=["'](https?:\/\/[^"']+)["'][^>]*>/gi;
  let match;
  while ((match = externalTagRe.exec(htmlWithoutInlineScriptBodies)) !== null) {
    issues.push(`Externí HTML tag: ${match[0]} (${match[1]})`);
  }

  const styleBlockRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  while ((match = styleBlockRe.exec(htmlWithoutInlineScriptBodies)) !== null) {
    const cssText = match[1];
    const cssExtRe = /(?:@import\s+(?:url\()?["']?|url\(["']?)(https?:\/\/[^"')\s]+)/gi;
    let cssMatch;
    while ((cssMatch = cssExtRe.exec(cssText)) !== null) {
      issues.push(`Externí CSS odkaz: ${cssMatch[1]}`);
    }
  }

  return issues;
}

function build() {
  let html = readRequiredFile('index.html');

  const cssContents = CSS_FILES.map((rel) => ({
    rel,
    content: escapeCssForInline(readRequiredFile(rel))
  }));

  const jsContents = JS_FILES.map((rel) => ({
    rel,
    content: escapeJsForInline(readRequiredFile(rel))
  }));

  for (const cssFile of CSS_FILES) {
    html = stripLocalAssetTag(html, cssFile, 'css');
  }
  for (const jsFile of JS_FILES) {
    html = stripLocalAssetTag(html, jsFile, 'js');
  }

  const combinedStyles = cssContents
    .map(({ rel, content }) => `  <style data-source="${rel}">\n${content}\n  </style>`)
    .join('\n');

  const combinedScripts = jsContents
    .map(({ rel, content }) => `  <script data-source="${rel}">\n${content}\n  </script>`)
    .join('\n');

  if (!/<\/head>/i.test(html)) {
    throw new Error('V index.html nebyl nalezen uzavírací tag </head>.');
  }
  if (!/<\/body>/i.test(html)) {
    throw new Error('V index.html nebyl nalezen uzavírací tag </body>.');
  }

  // Použití callbacku zabrání speciální interpretaci $& / $$ v replacement řetězci
  html = html.replace(/<\/head>/i, () => `${combinedStyles}\n</head>`);
  html = html.replace(/<\/body>/i, () => `${combinedScripts}\n</body>`);

  const externalIssues = checkExternalAssets(html);
  if (externalIssues.length > 0) {
    for (const issue of externalIssues) {
      console.error(`[CHYBA] Nalezen externí odkaz: ${issue}`);
    }
    throw new Error(`Build selhal: nalezeno ${externalIssues.length} externích odkazů na CSS/JS/fonty.`);
  }

  const distDir = path.join(__dirname, 'dist');
  fs.mkdirSync(distDir, { recursive: true });
  const outPath = path.join(distDir, 'almalinux-10-docs.html');
  fs.writeFileSync(outPath, html, 'utf8');

  const stats = fs.statSync(outPath);
  const sizeKb = (stats.size / 1024).toFixed(1);
  console.log(`Vytvořeno: ${outPath} (${stats.size} B / ${sizeKb} KB)`);
}

build();
