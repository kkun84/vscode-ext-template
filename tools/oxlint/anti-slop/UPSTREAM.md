# anti-slopの出どころ

oxlintのJSプラグイン[anti-slop](https://github.com/dmmulroy/anti-slop)を、このリポジトリに写したものです。npmのパッケージは無く、上流はコードを写して使う前提で作られています。

- 上流のコミット: `63dbb09f73438e550a6991dc6d778f979ffbf183`
- 写したもの: 上流の`skills/install-anti-slop/assets/anti-slop/`の全体と、上流のリポジトリ直下の`LICENSE`
  - `assets/anti-slop/`は、上流の`src/`から`*.test.ts`を除いたものと、このコミットでは中身が一致する
- 上流から変えたところ: 無し
- 入口: 汎用のルールは`index.ts`、Effect用のルールは`effect/index.ts`。どちらも`.oxlintrc.json`の`jsPlugins`から読み込む
- `vendor/eslint-stylistic/`は、上流がESLint Stylisticから写したコードで、出どころは同じディレクトリの`UPSTREAM.md`にある

このディレクトリは、このリポジトリのlint、整形、fallow、テスト、ミューテーションテスト、`.vsix`の対象から外しています。上流の書き方のまま持ち、更新のたびに上流との差分を読めるようにするためです。

## 更新の仕方

1. 上流を取得し、取り込むコミットを決める
2. 上流の`skills/install-anti-slop/references/update.md`の手順で、上の「上流のコミット」の版を基準にして、取り込む版との差分を読む
3. 差分を、このディレクトリに当てる。このリポジトリで変えたところがあれば、上の「上流から変えたところ」に書いておき、残す
4. `package.json`の`@oxlint/plugins`を、`oxlint`と同じ版にする
5. 新しいルールを`.oxlintrc.json`に足す。無効にするルールは、理由を`docs/lint-history.md`に書く
6. このファイルの「上流のコミット」と、`AGENTS.md`のコミットを書き換え、`pnpm check`を通す

上流のテスト（`*.test.ts`）は写していません。ルールを直すときは、上流のリポジトリでテストを動かして確かめます。
