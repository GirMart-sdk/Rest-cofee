import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Inventory only repository-owned files; never traverse ignored local data or dependencies.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "docs/evaluacion");
fs.mkdirSync(output, { recursive: true });
const outputs = [
  "inventario-archivos.csv",
  "inventario-carpetas.csv",
  "metricas.json",
];
for (const name of outputs)
  if (!fs.existsSync(path.join(output, name)))
    fs.writeFileSync(path.join(output, name), "");
const list = () =>
  [
    ...new Set(
      execFileSync(
        "git",
        ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
        { cwd: root },
      )
        .toString()
        .split("\0")
        .filter(Boolean),
    ),
  ]
    .filter((file) => fs.existsSync(path.join(root, file)))
    .sort();
const categories = (file) => {
  if (file.startsWith("docs/evaluacion/")) return "Informe e inventarios";
  if (/(^|\/)package-lock\.json$/.test(file)) return "Bloqueos de dependencias";
  if (/\.(md|pdf)$/i.test(file) || /(^|\/)(LICENSE|.*-OFL\.txt)$/.test(file))
    return "Documentación y licencias";
  if (/\.(png|jpe?g|webp|svg|ico|ttf|woff2?|mp[34]|wav)$/i.test(file))
    return "Recursos visuales y fuentes";
  if (/(^|\/)(tests?|e2e)(\/|\.)|\.(test|spec)\./.test(file))
    return "Pruebas y soporte de pruebas";
  if (file.startsWith("hostal-cofre/server/prisma/")) return "Base de datos";
  if (
    file.startsWith("hostal-cofre/server/scripts/") ||
    file.startsWith("scripts/")
  )
    return "Automatización y herramientas";
  if (file.startsWith("hostal-cofre/server/src/")) return "Backend";
  if (file.startsWith("hostal-cofre/client/src/")) return "Frontend";
  return "Infraestructura y configuración";
};
const docType = (file) => {
  if (file.includes("evaluacion/")) return ["Evaluación", "7c3aed"];
  if (file.includes("arquitectura/") || file === "02-TRD.md")
    return ["Arquitectura", "2563eb"];
  if (/PRIVACY|TERMS/.test(file)) return ["Legal", "64748b"];
  if (/SECURITY/.test(file)) return ["Seguridad", "b45309"];
  if (/REVIEW|CHECK|UPDATE/.test(file)) return ["Informe", "7c3aed"];
  if (file.startsWith("deploy/")) return ["Operación", "0369a1"];
  if (file.startsWith("e2e/")) return ["Pruebas", "0f766e"];
  if (/CONTRIBUTING|CODE_OF_CONDUCT/.test(file))
    return ["Colaboración", "64748b"];
  if (file.includes("VOICE-PILOT")) return ["Piloto aislado", "b45309"];
  return ["Documentación", "2563eb"];
};
if (process.argv.includes("--badges")) {
  for (const file of list().filter((file) => /\.md$/i.test(file))) {
    const absolute = path.join(root, file);
    let text = fs
      .readFileSync(absolute, "utf8")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n/g, "\n");
    text = text.replace(
      /\n<!-- coffee-th:badges:start -->[\s\S]*?<!-- coffee-th:badges:end -->\n/g,
      "\n",
    );
    const [type, color] = docType(file);
    const badge = (label, value, color) =>
      `https://img.shields.io/static/v1?label=${encodeURIComponent(label)}&message=${encodeURIComponent(value)}&color=${color}`;
    const block = `\n<!-- coffee-th:badges:start -->\n![Coffee TH](${badge("Coffee TH", "Proyecto", "166534")}) ![Tipo: ${type}](${badge("Tipo", type, color)})\n<!-- coffee-th:badges:end -->\n`;
    if (!/^# .+$/m.test(text)) throw new Error(`Falta título: ${file}`);
    text = text.replace(/^(# .+)$/m, "$1\n" + block).replace(/\n{3,}/g, "\n\n");
    fs.writeFileSync(absolute, text);
  }
}

const textExtensions = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".md",
  ".css",
  ".html",
  ".ps1",
  ".bat",
  ".yml",
  ".yaml",
  ".sql",
  ".prisma",
  ".toml",
  ".py",
  ".txt",
  ".example",
  ".csv",
  ".svg",
]);
const isText = (file) =>
  textExtensions.has(path.extname(file).toLowerCase()) ||
  /(^|\/)(LICENSE|Caddyfile|\.[^/]+|pre-commit)$/.test(file);
const csv = (header, rows) =>
  "\ufeff" +
  [header, ...rows]
    .map((row) =>
      row
        .map((value) => '"' + String(value ?? "").replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\n") +
  "\n";
const group = (rows, key) => {
  const map = new Map();
  for (const row of rows) {
    const value = key(row);
    const item = map.get(value) || {
      name: value,
      files: 0,
      textFiles: 0,
      lines: 0,
      nonblank: 0,
      bytes: 0,
    };
    item.files++;
    item.textFiles += row.lines === null ? 0 : 1;
    item.lines += row.lines || 0;
    item.nonblank += row.nonblank || 0;
    item.bytes += row.bytes;
    map.set(value, item);
  }
  return [...map.values()].sort(
    (a, b) => b.lines - a.lines || a.name.localeCompare(b.name),
  );
};

// Reconcile output sizes and the summary embedded in the report itself.
for (let iteration = 0; iteration < 8; iteration++) {
  const rows = list().map((file) => {
    const bytes = fs.statSync(path.join(root, file)).size;
    let lines = null,
      nonblank = null;
    if (isText(file)) {
      const text = fs.readFileSync(path.join(root, file), "utf8");
      const parts = text ? text.replace(/\r\n/g, "\n").split("\n") : [];
      if (parts.at(-1) === "") parts.pop();
      lines = parts.length;
      nonblank = parts.filter((line) => line.trim()).length;
    }
    return {
      file,
      category: categories(file),
      extension: path.extname(file).toLowerCase() || "(sin extensión)",
      bytes,
      lines,
      nonblank,
    };
  });
  const directories = new Map();
  for (const row of rows) {
    let dir = path.posix.dirname(row.file);
    while (true) {
      const item = directories.get(dir) || {
        directory: dir,
        files: 0,
        lines: 0,
        bytes: 0,
      };
      item.files++;
      item.lines += row.lines || 0;
      item.bytes += row.bytes;
      directories.set(dir, item);
      if (dir === ".") break;
      dir = path.posix.dirname(dir);
    }
  }
  const summary = {
    date: "2026-12-23",
    scope:
      "Archivos versionados y nuevos no ignorados por Git. Excluye dependencias, .local, compilaciones, respaldos y datos privados. Carpetas inferidas de los archivos, sin contar la raíz.",
    totals: {
      files: rows.length,
      directories: directories.size - 1,
      textFiles: rows.filter((row) => row.lines !== null).length,
      lines: rows.reduce((n, row) => n + (row.lines || 0), 0),
      nonblank: rows.reduce((n, row) => n + (row.nonblank || 0), 0),
      markdown: rows.filter((row) => /\.md$/i.test(row.file)).length,
    },
    categories: group(rows, (row) => row.category),
    extensions: group(rows, (row) => row.extension),
    largestSources: rows
      .filter((row) => ["Backend", "Frontend"].includes(row.category))
      .sort((a, b) => b.lines - a.lines)
      .slice(0, 10),
    counts: {
      prismaModels: (
        fs
          .readFileSync(
            path.join(root, "hostal-cofre/server/prisma/schema.prisma"),
            "utf8",
          )
          .match(/^model /gm) || []
      ).length,
      migrations: rows.filter((row) =>
        /prisma\/migrations\/[^/]+\/migration.sql$/.test(row.file),
      ).length,
      testFiles: rows.filter((row) =>
        /\.(test|spec)\.[cm]?[jt]sx?$/.test(row.file),
      ).length,
      diagrams: rows
        .filter(
          (row) =>
            row.file.startsWith("docs/arquitectura/anexos-tecnicos/") &&
            row.extension === ".md",
        )
        .reduce(
          (n, row) =>
            n +
            (
              fs
                .readFileSync(path.join(root, row.file), "utf8")
                .match(/^```mermaid/gm) || []
            ).length,
          0,
        ),
    },
  };
  fs.writeFileSync(
    path.join(output, "inventario-archivos.csv"),
    csv(
      [
        "archivo",
        "area",
        "extension",
        "bytes",
        "lineas_fisicas",
        "lineas_no_vacias",
      ],
      rows.map((row) => [
        row.file,
        row.category,
        row.extension,
        row.bytes,
        row.lines,
        row.nonblank,
      ]),
    ),
  );
  fs.writeFileSync(
    path.join(output, "inventario-carpetas.csv"),
    csv(
      [
        "carpeta",
        "archivos_recursivos",
        "lineas_recursivas",
        "bytes_recursivos",
      ],
      [...directories.values()]
        .sort((a, b) => a.directory.localeCompare(b.directory))
        .map((row) => [row.directory, row.files, row.lines, row.bytes]),
    ),
  );
  fs.writeFileSync(
    path.join(output, "metricas.json"),
    JSON.stringify(summary, null, 2) + "\n",
  );
  const report = path.join(output, "README.md");
  if (fs.existsSync(report)) {
    const table = (headers, values) => {
      const rows = [headers, ...values].map((row) => row.map(String));
      const widths = headers.map((_, index) =>
        Math.max(3, ...rows.map((row) => row[index].length)),
      );
      const format = (row) =>
        "| " +
        row.map((cell, index) => cell.padEnd(widths[index])).join(" | ") +
        " |";
      return [
        format(rows[0]),
        format(widths.map((width) => "-".repeat(width))),
        ...rows.slice(1).map(format),
      ].join("\n");
    };
    const content = `<!-- inventory:start -->\n\n${table(["Medida", "Cantidad"], Object.entries({ Archivos: summary.totals.files, "Carpetas (sin raíz)": summary.totals.directories, "Archivos de texto": summary.totals.textFiles, "Líneas físicas de texto": summary.totals.lines, "Líneas no vacías": summary.totals.nonblank, "Documentos Markdown con insignias": summary.totals.markdown, "Modelos Prisma": summary.counts.prismaModels, Migraciones: summary.counts.migrations, "Archivos de pruebas .test/.spec": summary.counts.testFiles, "Diagramas en anexos": summary.counts.diagrams }))}\n\n${table(
      ["Área", "Archivos", "Líneas físicas"],
      summary.categories.map((row) => [row.name, row.files, row.lines]),
    )}\n\n${table(
      ["Extensión", "Archivos", "Líneas físicas"],
      summary.extensions.map((row) => [
        row.name,
        row.files,
        row.textFiles ? row.lines : "Recurso binario",
      ]),
    )}\n\n<!-- inventory:end -->`;
    fs.writeFileSync(
      report,
      fs
        .readFileSync(report, "utf8")
        .replace(
          /<!-- inventory:start -->[\s\S]*?<!-- inventory:end -->/,
          content,
        ),
    );
  }
}
const result = JSON.parse(
  fs.readFileSync(path.join(output, "metricas.json"), "utf8"),
);
console.log(JSON.stringify(result.totals));
