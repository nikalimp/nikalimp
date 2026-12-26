import test, { after } from "node:test";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Каждый файл API загружается целиком: php -l не видит повторного подключения одного файла,
// а на сервере это код 500 на любой запрос. Фатальная ошибка PHP — ненулевой код выхода.
// Копия во временной папке: API создаёт папку account/ на три уровня выше себя.
const root = mkdtempSync(join(tmpdir(), "nikalimp-api-"));
const api = join(root, "data", "www", "site", "api");
cpSync(fileURLToPath(new URL("../public/api/", import.meta.url)), api, { recursive: true });
after(() => rmSync(root, { recursive: true, force: true }));

for (const file of readdirSync(api).filter(name => name.endsWith(".php"))) {
  test(`${file} загружается без фатальной ошибки`, () => {
    execFileSync("php", ["-r", '$_SERVER["REQUEST_METHOD"] = "GET"; include $argv[1];', file], { cwd: api, stdio: "pipe" });
  });
}
