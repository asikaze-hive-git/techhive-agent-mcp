/**
 * ツールマニフェスト（公開契約）。
 *
 * 実装は apps 側に据え置き、公開エッジは「ツールの名前 / 説明 / 入力スキーマ（JSON Schema）」
 * だけを持つ。この JSON は apps の権威レジストリから作って commit するスナップショット
 * （freee-mcp の generate:references と同じ発想）。
 *
 * 作り直すのは非公開の本体リポジトリの道具 `manifest:public` で、apps の本番リリースの後にそろえる。
 * 手順は CLAUDE.md「ツールマニフェストの更新」。`pnpm generate:manifest` は使わない。
 */
import manifestJson from "../../../tools-manifest.json" with { type: "json" }

export interface ManifestTool {
  name: string
  description: string
  /** MCP `tools/list` がそのまま返す JSON Schema（object 型）。 */
  inputSchema: Record<string, unknown>
}

export interface ToolManifest {
  /** apps 側レジストリのスナップショット時刻（ISO）。ドリフト検知の目印。 */
  generatedAt: string
  /** apps 側 createFdeMcpServer の version。 */
  sourceVersion: string
  tools: ManifestTool[]
}

export const toolManifest = manifestJson as ToolManifest
