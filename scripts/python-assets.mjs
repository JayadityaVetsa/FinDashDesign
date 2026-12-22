import { copyFile, mkdir } from "node:fs/promises";
const target = "public/runtime/0.29.3";
await mkdir(target, { recursive: true });
for (const file of [
  "pyodide.js",
  "pyodide.asm.js",
  "python_stdlib.zip",
  "pyodide.asm.wasm",
  "pyodide-lock.json",
]) {
  await copyFile("node_modules/pyodide/" + file, target + "/" + file);
}
