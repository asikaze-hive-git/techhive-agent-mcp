# CLAUDE.md — techhive-agent-mcp（公開 MCP エッジ）

> このリポジトリは **公開エッジ**。MCP プロトコル終端 + OAuth + ツールスキーマ提示だけを担い、
> ツール実行は非公開バックエンド (`agents.techhive.bz`) の dispatch へ委譲する。
> **proprietary コード・秘密・runner はここに置かない。**

## 絶対ルール

1. **秘密を絶対にコミットしない。** 環境変数は `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`（公開値）、
   `FDE_DISPATCH_URL` / `FDE_DISPATCH_SECRET` のみ。`SERVICE_ROLE` / `ANTHROPIC_API_KEY` / `CREDENTIAL_ENCRYPTION_KEY` は
   非公開バックエンド側にのみ存在する。ここに足そうとしたら設計違反。
2. **ビジネスロジックを持ち込まない。** ツールの実装は apps 側の唯一の実装を dispatch 経由で呼ぶ。ここで DB を直接書かない。
   （将来の最適化として、純読み取りツールのみ Supabase 直読み RLS-as-user に短絡する余地はあるが、既定は委譲。）
3. **`fde/draft/` を push しない。** 実クライアントの機密・PII が入る。`.gitignore` + pre-commit + CI(gitleaks) の三重ガード。
4. **`pnpm ci:local` を push 前に通す。** `biome check .` + `tsc --noEmit` + `next build`。

## アーキテクチャ（thin-proxy MCP）

```
Claude ──OAuth2.1(Supabase, DCR/PKCE)──▶ /mcp (route.ts)
                                           │ verifyOAuthToken (JWKS 軽検証)
                                           │ createEdgeMcpServer(token)
                                           │   - tools/list → tools-manifest.json
                                           │   - tools/call → dispatchToolCall(...)
                                           ▼
                        POST FDE_DISPATCH_URL (+ Bearer, + x-fde-dispatch-secret)
                                           ▼
                        apps: /api/internal/fde/dispatch（Bearer 再検証 + 既存ハンドラ実行）
```

## ツールマニフェストの更新

`tools-manifest.json` は apps の権威レジストリのスナップショット（公開契約）。
エッジは manifest に無い道具を `tools/list` に出さず、呼び出しも断る。apps の本番と食い違うと、
本番に出た道具が使えない・apps から消えた道具を呼ぶと落ちる、のどちらかになる。
そろえるのは **apps の本番リリースが済んだ後**（本番に無い道具を先に出すと、呼び出しが落ちる）。

**作るのは非公開の本体リポジトリの道具 `manifest:public` で、このリポジトリでは作らない。**
本体のコードから manifest をメモリの中で作るだけで、本番の口を叩かず、秘密も要らない。
本体の apps パッケージで、本番に出ている版の作業ツリーに `pnpm install --frozen-lockfile` を済ませてから走らせる
（依存の版で入力スキーマの形が変わる）。

1. 本体で `pnpm manifest:public:check` を走らせ、ずれを確かめる（比べる先の既定はこのリポジトリの `main` の `tools-manifest.json`）。
   終了コードは 0 = ずれなし / 1 = ずれあり / 2 = 確かめられなかった（**2 は「ずれなし」ではない**）。0 なら何もしない。2 なら数分おいて取り直す
2. 1 なら、本体で `pnpm manifest:public -- --out <このリポジトリの作業ツリー>/tools-manifest.json` を走らせて書き出す
3. このリポジトリで `pnpm exec biome format --write tools-manifest.json` を掛け、`feat/manifest-sync-<日付>` のブランチで
   `main` 宛ての PR を出す。差分は `tools-manifest.json` だけにし、本文に作った本体の版（sha）・その版の本番デプロイ（GitHub の deployments の `Production` の記録）・check の一覧を書く
4. **取り込む直前に**、その時点で本番に出ている本体の版で
   `pnpm manifest:public:check -- --against <PR のブランチの tools-manifest.json>` を走らせ、0 を確かめてから取り込む。
   1 なら（PR を出した後に本体の本番が進んだ・戻った）、取り込まずに 2 から作り直す。2 なら取り込まずに、数分おいて確かめ直す

`tools-manifest.json` は手で書き換えない。`tools-manifest.json` を変える PR は、どれも取り込む前に 4 の check を通す。

**`pnpm generate:manifest`（`FDE_MANIFEST_URL` と `FDE_DISPATCH_SECRET` で本番の口を叩いて取ってくる）は使わない。**
共有シークレットを手元に持ち出すことになるため。上の道具なら秘密なしで作れる。

## 関連

- 上流の設計 SoT: 非公開の社内 monorepo 側の設計書
- 提案窓口の運用: [CONTRIBUTING.md](./CONTRIBUTING.md)
