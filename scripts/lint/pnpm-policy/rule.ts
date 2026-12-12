// 経緯と、許可したパッケージの理由は./README.mdにある。
// pnpmの供給網対策の設定が、消されたり緩められたりしていないかを判定する。
// ファイルを読むのはcli.tsで、ここは文字列を受け取って違反を返すだけにする。
import { Option, Schema } from "effect"
import { parse } from "yaml"

/** インストールスクリプトを動かしてよいパッケージ。増やすときはREADME.mdに理由を書く。 */
const ALLOWED_BUILDS: ReadonlySet<string> = new Set(["lefthook"])

const MINIMUM_RELEASE_AGE = 10_080

const REQUIRED: ReadonlyArray<readonly [key: string, ok: Schema.Top, expected: string]> = [
  ["minimumReleaseAge", Schema.Finite.check(Schema.isGreaterThanOrEqualTo(MINIMUM_RELEASE_AGE)), `>= ${MINIMUM_RELEASE_AGE}`],
  ["engineStrict", Schema.Literal(true), "true"],
  ["trustPolicy", Schema.Literal("no-downgrade"), "no-downgrade"],
  ["blockExoticSubdeps", Schema.Literal(true), "true"]
]

// 方針の例外を作る設定。どこにも書かせない。
const FORBIDDEN_KEYS: ReadonlyArray<string> = [
  "minimumReleaseAgeExclude",
  "trustPolicyExclude",
  "trustPolicyIgnoreAfter",
  "dangerouslyAllowAllBuilds",
  "onlyBuiltDependencies"
]

// コマンドラインで上の設定を上書きする書き方。
const POLICY_KEYS: ReadonlyArray<string> = [...REQUIRED.map(([key]) => key), ...FORBIDDEN_KEYS, "allowBuilds"]

const kebab = (key: string): string => key.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`)

const FORBIDDEN_OPTIONS: ReadonlyArray<string> = [
  ...POLICY_KEYS.flatMap((key) => [`--config.${key}`, `--config.${kebab(key)}`, `--${kebab(key)}`, `--no-${kebab(key)}`]),
  "--no-frozen-lockfile"
]

// 値の検査はREQUIREDのSchemaで行うので、ここではキーと値の組としてだけ読む。
const Mapping = Schema.Record(Schema.String, Schema.Unknown)

type Mapping = typeof Mapping.Type

const decodeMapping = Schema.decodeUnknownOption(Mapping)

const emptyMapping = (): Mapping => ({})

/** pnpm-workspace.yamlの中身を検査する。 */
export const checkWorkspace = (source: string): ReadonlyArray<string> => {
  const config = Option.getOrElse(decodeMapping(parse(source)), emptyMapping)

  const required = REQUIRED.flatMap(([key, ok, expected]) =>
    Schema.is(ok)(config[key]) ? [] : [`pnpm-workspace.yaml: ${key} must be ${expected}`]
  )

  const forbidden = FORBIDDEN_KEYS.flatMap((key) => (key in config ? [`pnpm-workspace.yaml: ${key} is not allowed`] : []))
  const builds = Object.entries(Option.getOrElse(decodeMapping(config["allowBuilds"]), emptyMapping))

  const unexpectedBuilds = builds.flatMap(([name, allowed]) =>
    allowed !== false && !ALLOWED_BUILDS.has(name) ? [`pnpm-workspace.yaml: allowBuilds must not enable ${name}`] : []
  )

  return [...required, ...forbidden, ...unexpectedBuilds]
}

/** package.jsonにpnpmの設定が無いことを検査する。設定はpnpm-workspace.yamlだけに置く。 */
export const checkPackageJson = (source: string): ReadonlyArray<string> =>
  "pnpm" in Option.getOrElse(decodeMapping(JSON.parse(source)), emptyMapping)
    ? ['package.json: move the "pnpm" settings to pnpm-workspace.yaml']
    : []

/** .npmrcで方針の設定を上書きしていないことを検査する。 */
export const checkNpmrc = (source: string): ReadonlyArray<string> =>
  source
    .split("\n")
    .map((line) => line.split("=")[0]?.trim() ?? "")
    .flatMap((key) =>
      POLICY_KEYS.some((policy) => key === policy || key === kebab(policy))
        ? [`.npmrc: ${key} must be set only in pnpm-workspace.yaml`]
        : []
    )

/** スクリプトやworkflowの本文に、方針を上書きするオプションが無いことを検査する。 */
export const checkCommands = (file: string, source: string): ReadonlyArray<string> =>
  source
    .split("\n")
    .flatMap((line, index) =>
      FORBIDDEN_OPTIONS.flatMap((option) =>
        new RegExp(`${option.replaceAll(".", "\\.")}(?![\\w-])`, "u").test(line)
          ? [`${file}:${index + 1}: ${option} overrides the pnpm supply-chain policy`]
          : []
      )
    )
