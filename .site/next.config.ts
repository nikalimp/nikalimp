import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import type { NextConfig } from "next";

// Статический экспорт: папка out/ заливается на любой хостинг в РФ
// (Timeweb Cloud, REG.RU, Yandex Object Storage). Vercel из РФ работает нестабильно.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // Номер сборки записан в каждый HTML и txt. Случайный номер менял бы все файлы при каждой выкладке,
  // и rsync перезаписывал бы весь сайт. Номер зависит только от кода и пакетов: новая статья его не меняет.
  generateBuildId: () =>
    createHash("sha256")
      .update(execFileSync("git", ["rev-parse", "HEAD:./src", "HEAD:./package-lock.json"]))
      .digest("hex")
      .slice(0, 20),
};

export default nextConfig;
