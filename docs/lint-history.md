# lintの設定と、その経緯

この雛形のlintの設定のうち、既定から変えたものと、その理由を記録します。カスタムlintの経緯は、各ルールのREADME.mdにあります。

- [ja-space](../scripts/lint/ja-space/README.md)
- [no-suppress](../scripts/lint/no-suppress/README.md)
- [pnpm-policy](../scripts/lint/pnpm-policy/README.md)

設定を変えるときは、ここに理由を書き足します。lintに掛かる書き方を別の書き方で避けるのではなく、設定を変えるべきかをここで判断します。

## oxlint（[.oxlintrc.json](../.oxlintrc.json)）

### `typescript/prefer-readonly-parameter-types`: off

VS CodeやEffectの型は読み取り専用ではないため、この規則を満たすには、`vscode.ExtensionContext`の代わりの独自型や、層を作る関数を余計に作る必要があります。回り道のコードを生むだけなので、規則を外しました。

### `no-underscore-dangle`: `_tag`と`_meta`を許す

Effectのタグ付きの型は`_tag`で判別するので、この名前は避けられません。許さないと、`notice["_tag"]`のように角括弧で書いて規則を避けるコードが生まれます。

### `dot-notation`: error

上の角括弧の書き方を、規則で塞ぎました。名前が規則に掛かるなら、角括弧で避けるのではなく、設定で許すかどうかを決めます。

### anti-slop

oxlintのJSプラグイン[anti-slop](../tools/oxlint/anti-slop/UPSTREAM.md)の汎用とEffect用のルールを、すべて`error`で有効にしました。上流が組み合わせて使うよう勧める`oxc/no-accumulating-spread`も有効にしました。プラグインは上流から写したコードなので、このリポジトリのlintと整形の対象から外しています。

`require-safety-comment-for-type-assertion`は有効のままにしました。`as`による型の主張の直前に、それが成り立つ理由を`// SAFETY: 理由`の形で書かせる規則です。コードから読めない不変条件を書くコメントなので、コメントの方針と合います。

次のファイルでは、一部のルールを外しました。

- `src/entrypoints/shared/commands.ts`: `anti-slop/no-unknown-parameters`。VS Codeのコマンドは他の拡張やキー割り当てから任意の値で呼ばれるので、引数は`unknown`で受け、すぐにSchemaでdecodeします。このファイルがその境界です。
- `scripts/check-env.ts`: `anti-slop/no-runtime-typeof`、`anti-slop/no-unknown-parameters`、`anti-slop/no-unsafe-dictionary-type`。CIでは依存を入れる前に動くので、`effect`のSchemaで`package.json`を読めません。

## fallow（[.fallowrc.json](../.fallowrc.json)）

### `ignoreDependencies`

`@effect/language-service`、`@effect/tsgo`、`@oxlint/plugins`だけを入れています。1つ目はtsconfigのプラグイン、2つ目は`scripts/typecheck.ts`が実行ファイルとして呼ぶので、importの解析では使用を検出できません。3つ目は、fallowの対象から外した`tools/oxlint/anti-slop`だけが読み込みます。

ここに依存を足すと未使用の依存を見逃すので、importで検出できないものだけを入れます。

### `duplicates.ignore`: テストファイル

テストは、前提を揃えるために似た準備を並べます。共通化すると、個々のテストが何を確かめているかが読みにくくなるので、重複の検出から外しました。

## 型検査

型検査は`tsc`ではなく`@effect/tsgo`で行います。`tsc`はEffectの診断（エラー型にbrandが無い、など）を出さないので、`tsc`が通っても`pnpm typecheck`で落ちることがあります。

## アーキテクチャの規則（[architecture.rules.json](../architecture.rules.json)）

`ARCH-EXTERNAL-001`は`src/core`から外部パッケージを使うことを禁じます。`src/core`のテストはvitestを使うので、テストファイルは除外しました。
