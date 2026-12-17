// PHP-тесты кабинета (specs/studio.md §13). Ищет PHP 8.x: PATH, затем Homebrew php@8.2.
// Нет PHP — проверка падает: тесты не пропускаются молча.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const candidates = [process.env.PHP_BIN, "php", "/opt/homebrew/opt/php@8.2/bin/php", "/usr/local/opt/php@8.2/bin/php"].filter(Boolean);
const php = candidates.find((bin) => {
  try {
    execFileSync(bin, ["-r", "exit(PHP_MAJOR_VERSION === 8 && extension_loaded('pdo_sqlite') && extension_loaded('mbstring') ? 0 : 1);"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
});
if (!php) {
  console.error("PHP-тесты: нет PHP 8 с pdo_sqlite и mbstring. Поставьте: brew install php@8.2");
  process.exit(1);
}
let failed = false;
for (const file of fs.readdirSync(here).filter((f) => f.endsWith(".test.php")).sort()) {
  console.log(`— ${file}`);
  const r = spawnSync(php, [path.join(here, file)], { stdio: "inherit" });
  if (r.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
