/**
 * tools-manifest.json 再生成スクリプト（旧手順。通常は使わない）。
 *
 * バックエンドの権威レジストリ (`GET .../manifest`) から、ツールの名前 / 説明 /
 * 入力スキーマ（JSON Schema）を取得して書き出す。共有シークレットで本番の口を叩くため、
 * いまは使わない。manifest は非公開の本体リポジトリの道具 `manifest:public` で作る
 * （手順は CLAUDE.md「ツールマニフェストの更新」）。
 *
 * 使い方（旧）:
 *   FDE_MANIFEST_URL=... FDE_DISPATCH_SECRET=... pnpm generate:manifest
 */
import { writeFile } from "node:fs/promises"
import { join } from "node:path"

const OUT = join(process.cwd(), "tools-manifest.json")

async function main() {
  const url = process.env.FDE_MANIFEST_URL
  const secret = process.env.FDE_DISPATCH_SECRET
  if (!url || !secret) {
    throw new Error("FDE_MANIFEST_URL と FDE_DISPATCH_SECRET を環境変数で渡してください")
  }

  const res = await fetch(url, { headers: { "x-fde-dispatch-secret": secret } })
  if (!res.ok) {
    throw new Error(`manifest 取得に失敗 (${res.status}): ${await res.text()}`)
  }

  const manifest = (await res.json()) as { tools?: unknown[] }
  await writeFile(OUT, `${JSON.stringify(manifest, null, 2)}\n`, "utf8")
  console.log(`wrote ${manifest.tools?.length ?? 0} tools → ${OUT}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
