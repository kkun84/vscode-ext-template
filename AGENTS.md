# AGENTS.md

Effect v4で書くVS Code拡張機能の雛形です。設計は[docs/design.md](docs/design.md)にあります。

## 環境

- Node.jsの版は`.node-version`に、pnpmの版は`package.json`の`packageManager`に固定しています。Nixがあれば`nix develop`で揃います。
- 版が合っているかは`pnpm check-env`で確かめます。

## 完了の条件

変更を終える前に、次の2つを実行し、両方が成功することを確かめます。

- `pnpm check`: lint、型検査、テストとカバレッジ、ビルド、サイズの上限、`.vsix`の中身
- `pnpm test:e2e`: 実際のエディタを起動するE2Eテスト。Linuxでは`nix develop .#e2e`の中で`xvfb-run -a pnpm test:e2e`

`src/core`か`src/services`かそのテストを変えたら、`pnpm mutation:diff`の結果も見直します。テストが検出できないミュータント（生き残りと、テストの届かないもの）があっても失敗にはなりません。テストを弱めた変更（変わっていないコードについて、前は検出できたミュータントを今は検出できない）と、それを確かめられない場合は、pre-pushとCIで失敗します。最後の`判定の結果: エラーN件、警告M件`のエラーが1件でもあれば失敗です。

- 検出できないミュータントは、テストが足りないのか、コードが要らないのかを判断します
- テストを足すときは、呼び出す側から見える振る舞いを確かめます。ミュータントを落とすためだけに実装をなぞるテストは書きません
- 「テストが弱くなった」で失敗したら、弱めたアサーションや消したテストを戻すか、同じ振る舞いを確かめるテストを足します。比べる相手は`origin/main`との分岐点のコミットで毎回作り直すので、`.mutator`を消しても、ブランチを切り替えても結果は変わりません
- 「テストを弱めて、設定で比べる対象から外した」で失敗したら、同じように直します。テストを弱めていないなら、mutatorかテストの設定（`mutator.config.*`、`tsconfig*.json`、`vitest.config.*`、`setupFiles`、`globalSetup`）の変更を別のPRに分けます
- 「比較の基準を作れなかった」で失敗したら、表示された原因を直します。多くは、分岐点のテストが今の依存や設定で落ちるときです
- 「テストファイルを集めなくなった」「ミューテーションテストの対象から外れた」で失敗したら、`vitest.config.*`か`mutator.config.*`の`include`と`exclude`を戻します。テストやコードが要らないなら、設定で外さずにファイルごと消します
- 「判定と合わないmutatorの設定」で失敗したら、挙げられた項目を`mutator.config.*`から外します
- 「実行し直しの結果が想定外」「設定で外れたミュータントを確かめられなかった」「実行しなかったミュータントがある」「ミューテーションテストの結果を読めなかった」で失敗したら、上に表示されたmutatorの出力から原因を直します。黙って通す変更はしません
- テストの設定と準備のファイル（`vitest.config.*`、`setupFiles`、`globalSetup`）、TypeScriptの設定（`tsconfig*.json`）、mutatorの設定、`mutator.accepted.json`、判定のスクリプト（`scripts/mutation-diff.ts`、`scripts/mutation-report.ts`）、それを呼ぶ`package.json`の`scripts`、`lefthook.yml`、`.github/workflows`を変えたPRは、人が確かめます。テストを弱めずに判定を外せるためです。PRの概要欄に、変えた理由を書きます
- 何も検出しない新しいテストは、手元でもCIでも警告します
- 消したテストも警告します。他のテストが同じミュータントを検出していれば失敗にならないので、意図した削除かを確かめます
- 手順は`node_modules/@mizchi/mutator/skills/mutation-test-loop/SKILL.md`に従います
- 等価ミュータントだけを`pnpm exec mutator accept <key> --reason <理由>`で`mutator.accepted.json`に記録します。キーは`pnpm exec mutator --reporter agent`の`gaps[].key`にあります。テストを弱めた変更を通すために記録してはいけません。ミューテーションテストから外すものは、コメントではなく`mutator.config.json`の`exclude`に書きます。PRで`mutator.config.*`か`mutator.accepted.json`を変えると、CIが警告を出します

## 層の分け方

- `src/core`: 純粋な関数。VS Code、Node.js、Effectのサービスに依存しない
- `src/services`: 拡張機能の手順。外部とのやりとりは`ports.ts`のサービスを通す
- `src/layers`: サービスの実装。`vscode`はVS CodeのAPI、`node`と`web`は実行環境ごとの差分、`test`はテスト用
- `src/entrypoints`: `activate`とコマンドの登録だけを書く

境界はfallowが検査します。Node.jsの組み込みモジュールは`src/layers/node`の中でだけ使えます。Web版でも動かすため、ファイルの読み書きは`vscode.workspace.fs`を使います。

## 守ること

- lintや型検査の警告を、抑止コメントで黙らせてはいけません。`no-suppress`が検出します。警告が誤りだと考えるなら、設定を変える理由を[docs/lint-history.md](docs/lint-history.md)に書いてから設定を直します。
- 規則に掛かる名前を、角括弧のアクセスなど別の書き方で避けてはいけません。
- 型検査は`pnpm typecheck`で行います。`tsc`はEffectの診断を出さないので、`tsc`が通っても完了ではありません。
- 型付きのエラーを手順の中で握りつぶしてはいけません。サービスの関数はエラーをそのまま返し、通知に変えるのは`src/entrypoints/shared/commands.ts`だけです。
- `Date.now`と`Math.random`は`src/core`と`src/services`で使えません。時刻は`Clock`から取ります。
- `pnpm-workspace.yaml`の供給網対策の設定を緩めてはいけません。コマンドの引数で上書きすることも禁止です。インストールが通らないときは、緩めずに報告します。
- 依存関係は版を完全に固定します。

## oxlintのプラグインanti-slop

`tools/oxlint/anti-slop/`は、[dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop)のコミット`63dbb09f73438e550a6991dc6d778f979ffbf183`から写したoxlintのプラグインです。npmのパッケージではなく、このリポジトリのコードとして持ちます。

- ルールを直すときは、このディレクトリを直接書き換え、変えたところを[UPSTREAM.md](tools/oxlint/anti-slop/UPSTREAM.md)に書きます。
- 上流を取り込む手順はUPSTREAM.mdにあります。取り込んだら、こことUPSTREAM.mdのコミットを書き換えます。
- `@oxlint/plugins`は、`oxlint`と同じ版にします。

## テスト

- 単体テストと結合テストはVitestで、`src`の各ファイルの隣に置きます。サービスのテストは`src/layers/test`の層を使います。
- E2EテストはPlaywrightで、`e2e/`に置きます。操作と確認はすべてUIを通します。起動前の準備だけは、設定ファイルやワークスペースのファイルを書いて行います。
