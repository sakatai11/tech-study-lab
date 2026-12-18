#!/bin/sh
set -eu

unset CLAUDE_CODE_OAUTH_TOKEN
repo_root=$(git rev-parse --show-toplevel)
loader="$repo_root/.ai/scripts/load-secrets.sh"
review_wrapper="$repo_root/.ai/scripts/run-claude-review.sh"
test_dir=$(mktemp -d)
mock_bin="$test_dir/mock-bin"
empty_bin="$test_dir/empty-bin"
output_file="$test_dir/output"
fake_secret='sentinel-secret-value-for-tests'
export MOCK_CLAUDE_TOKEN="$fake_secret"
export MOCK_SECURITY_CALLED="$test_dir/security-called"
export MOCK_CLAUDE_CALLED="$test_dir/claude-called"

trap 'rm -rf "$test_dir"' EXIT
mkdir -p "$mock_bin" "$empty_bin"

cat > "$mock_bin/security" <<'MOCK_SECURITY'
#!/bin/sh
: > "$MOCK_SECURITY_CALLED"
[ "$#" -eq 6 ] && [ "$1" = find-generic-password ] &&
  [ "$2" = -s ] && [ "$3" = AI_CLAUDE_CODE_OAUTH_TOKEN ] &&
  [ "$4" = -a ] && [ "$5" = claude ] && [ "$6" = -w ] || exit 64
case ${MOCK_SECURITY_MODE:-success} in
  success) printf '%s' "$MOCK_CLAUDE_TOKEN" ;;
  missing) printf '%s' "$MOCK_CLAUDE_TOKEN" >&2; exit 44 ;;
  empty) exit 0 ;;
esac
MOCK_SECURITY
chmod +x "$mock_bin/security"

# Claude の認証で 1Password が呼ばれたら、その呼び出しを記録する。
export MOCK_OP_CALLED="$test_dir/op-called"
cat > "$mock_bin/op" <<'MOCK_OP'
#!/bin/sh
: > "$MOCK_OP_CALLED"
exit 64
MOCK_OP
chmod +x "$mock_bin/op"

export MOCK_REAL_NODE="$(command -v node)"
printf '%s\n' '#!/bin/sh' 'exec "$MOCK_REAL_NODE" "$@"' > "$mock_bin/node"
chmod +x "$mock_bin/node"
export MOCK_CLAUDE_PREFLIGHT="$test_dir/claude-preflight.sh"
cat > "$MOCK_CLAUDE_PREFLIGHT" <<'MOCK_PREFLIGHT'
# CLI の設定再適用後に選ばれた認証方式を返す。
mock_auth_status() {
  if [ "${MOCK_REQUIRE_CLEAN_AUTH:-0}" = 1 ]; then
    [ -z "${ANTHROPIC_API_KEY:-}${ANTHROPIC_AUTH_TOKEN:-}${ANTHROPIC_BASE_URL:-}" ] || exit 90
    [ -z "${CLAUDE_CODE_USE_BEDROCK:-}${CLAUDE_CODE_USE_VERTEX:-}${CLAUDE_CODE_USE_FOUNDRY:-}" ] || exit 91
  fi
  _first= _second= _third= _settings_seen=0
  for _arg in "$@"; do
    _first=$_second; _second=$_third; _third=$_arg
    if [ "$_arg" = "${MOCK_EXPECT_SETTINGS:-unset}" ]; then _settings_seen=1; fi
  done
  if [ "$_first" != auth ] || [ "$_second" != status ] || [ "$_third" != --json ]; then
    return 0
  fi
  if [ "${MOCK_EXPECT_SETTINGS+x}" = x ]; then [ "$_settings_seen" = 1 ] || exit 92; fi
  # 認証確認がレビュー用の標準入力を消費しないことも検証する。
  if IFS= read -r _unexpected_input; then exit 93; fi
  case ${MOCK_AUTH_MODE:-oauth} in
    oauth) printf '%s\n' '{"loggedIn":true,"authMethod":"oauth_token","apiProvider":"firstParty"}' ;;
    api_key) printf '%s\n' '{"loggedIn":true,"authMethod":"api_key","apiProvider":"firstParty"}' ;;
    cloud) printf '%s\n' '{"loggedIn":true,"authMethod":"oauth_token","apiProvider":"bedrock"}' ;;
    signed_out) printf '%s\n' '{"loggedIn":false,"authMethod":"oauth_token","apiProvider":"firstParty"}' ;;
    malformed) printf '%s\n' "$MOCK_CLAUDE_TOKEN" ;;
    nonzero) printf '%s\n' '{"loggedIn":true,"authMethod":"oauth_token","apiProvider":"firstParty"}'; exit 1 ;;
  esac
  exit 0
}
MOCK_PREFLIGHT

printf '%s\n' \
  '#!/bin/sh' \
  ': > "$MOCK_CLAUDE_CALLED"' \
  '. "$MOCK_CLAUDE_PREFLIGHT"' \
  'mock_auth_status "$@"' \
  'if [ "${1:-}" = --settings ]; then shift 2; fi' \
  '[ "$CLAUDE_CODE_OAUTH_TOKEN" = "$MOCK_CLAUDE_TOKEN" ] || exit 70' \
  '[ "${OP_SERVICE_ACCOUNT_TOKEN+x}" != x ] || exit 74' \
  '[ "$#" -eq 2 ] || exit 71' \
  '[ "$1" = "auth" ] || exit 72' \
  '[ "$2" = "status" ] || exit 73' \
  'printf "%s\n" "mock Claude invocation passed"' > "$mock_bin/claude"
chmod +x "$mock_bin/claude"

# SSH から継承した値を優先し、Keychain にはアクセスしない。
if ! CLAUDE_CODE_OAUTH_TOKEN="$fake_secret" MOCK_SECURITY_MODE=missing \
  PATH="$mock_bin:/usr/bin:/bin" /bin/sh -x "$review_wrapper" auth status > "$output_file" 2>&1; then
  printf '%s\n' 'inherited OAuth token case failed' >&2
  exit 1
fi
grep -F 'mock Claude invocation passed' "$output_file" >/dev/null
if [ -e "$MOCK_SECURITY_CALLED" ] || grep -F "$fake_secret" "$output_file" >/dev/null; then
  printf '%s\n' 'inherited OAuth token triggered Keychain access or leaked in output' >&2
  exit 1
fi

if ! PATH="$mock_bin:/usr/bin:/bin" \
  /bin/sh -c '. "$1"; [ "$CLAUDE_CODE_OAUTH_TOKEN" = "$MOCK_CLAUDE_TOKEN" ]' \
  sh "$loader" > "$output_file" 2>&1; then
  printf '%s\n' "success case failed" >&2
  exit 1
fi
if [ -s "$output_file" ]; then
  printf '%s\n' "success case unexpectedly wrote output" >&2
  exit 1
fi

if PATH="$empty_bin" /bin/sh -c '. "$1"' sh "$loader" > "$output_file" 2>&1; then
  printf '%s\n' 'missing security command case unexpectedly succeeded' >&2
  exit 1
fi
grep -F 'error: macOS security command is unavailable' "$output_file" >/dev/null

if ! PATH="$mock_bin:/usr/bin:/bin" \
  /bin/sh -c '
    set -x
    . "$1"
    set +x
    [ "$CLAUDE_CODE_OAUTH_TOKEN" = "$MOCK_CLAUDE_TOKEN" ]
  ' sh "$loader" > "$output_file" 2>&1; then
  printf '%s\n' "xtrace case failed" >&2
  exit 1
fi
if grep -F "$fake_secret" "$output_file" >/dev/null; then
  printf '%s\n' "token leaked while xtrace was enabled" >&2
  exit 1
fi

if ! CLAUDE_CODE_OAUTH_TOKEN= OP_SERVICE_ACCOUNT_TOKEN=unrelated-token \
  PATH="$mock_bin:/usr/bin:/bin" \
  "$review_wrapper" auth status > "$output_file" 2>&1; then
  printf '%s\n' "Claude review wrapper case failed" >&2
  exit 1
fi
grep -F 'mock Claude invocation passed' "$output_file" >/dev/null
if grep -F "$fake_secret" "$output_file" >/dev/null; then
  printf '%s\n' "Claude review wrapper leaked the token" >&2
  exit 1
fi

# 継承した API キー・別プロバイダー指定を専用 OAuth より優先させない。
if ! MOCK_REQUIRE_CLEAN_AUTH=1 \
  ANTHROPIC_API_KEY="$fake_secret" ANTHROPIC_AUTH_TOKEN=unrelated-token \
  ANTHROPIC_BASE_URL=https://unrelated.invalid \
  CLAUDE_CODE_USE_BEDROCK=1 CLAUDE_CODE_USE_VERTEX=1 CLAUDE_CODE_USE_FOUNDRY=1 \
  PATH="$mock_bin:/usr/bin:/bin" \
  "$review_wrapper" auth status > "$output_file" 2>&1; then
  printf '%s\n' 'competing credentials reached the Claude CLI' >&2
  exit 1
fi

# 設定からの API キー再注入や、認証確認自体の失敗ではレビューを開始しない。
for auth_mode in api_key cloud signed_out malformed nonzero; do
  if MOCK_AUTH_MODE="$auth_mode" PATH="$mock_bin:/usr/bin:/bin" \
    /bin/sh -x "$review_wrapper" auth status > "$output_file" 2>&1; then
    printf '%s\n' 'non-OAuth or failed preflight did not stop Claude' >&2
    exit 1
  fi
  grep -F 'error: Claude review requires' "$output_file" >/dev/null
  if grep -F 'mock Claude invocation passed' "$output_file" >/dev/null ||
    grep -F "$fake_secret" "$output_file" >/dev/null; then
    printf '%s\n' 'preflight failure started Claude or exposed raw output' >&2
    exit 1
  fi
done

# 呼び出し時の設定オプションも認証確認へ渡す。
fixture_settings='{"env":{"API_TIMEOUT_MS":"1000"}}'
if ! MOCK_EXPECT_SETTINGS="$fixture_settings" PATH="$mock_bin:/usr/bin:/bin" \
  "$review_wrapper" --settings "$fixture_settings" auth status > "$output_file" 2>&1; then
  printf '%s\n' 'settings were not included in the authentication preflight' >&2
  exit 1
fi
if MOCK_AUTH_MODE=api_key MOCK_EXPECT_SETTINGS="$fixture_settings" \
  PATH="$mock_bin:/usr/bin:/bin" \
  "$review_wrapper" --settings "$fixture_settings" auth status > "$output_file" 2>&1; then
  printf '%s\n' 'settings reinjection bypassed the OAuth check' >&2
  exit 1
fi

# 他のオプションの値を認証モードの切り替えと誤認した場合も停止する。
if PATH="$mock_bin:/usr/bin:/bin" \
  "$review_wrapper" --system-prompt --safe-mode auth status > "$output_file" 2>&1; then
  printf '%s\n' 'ambiguous mode option bypassed the authentication check' >&2
  exit 1
fi
grep -F 'error: Claude review requires' "$output_file" >/dev/null

# キーチェーンにアクセスできないか項目が空の場合は、フォールバックに失敗して停止する。
rm -f "$MOCK_CLAUDE_CALLED"
for security_mode in missing empty; do
  if ! MOCK_SECURITY_MODE="$security_mode" CLAUDE_CODE_OAUTH_TOKEN= \
    PATH="$mock_bin:/usr/bin:/bin" /bin/sh -c '
      if . "$1"; then exit 80; fi
      [ "${CLAUDE_CODE_OAUTH_TOKEN+x}" != x ]
    ' sh "$loader" > "$output_file" 2>&1; then
    printf '%s\n' 'Keychain failure did not clear the empty variable' >&2
    exit 1
  fi
  if MOCK_SECURITY_MODE="$security_mode" CLAUDE_CODE_OAUTH_TOKEN= \
    PATH="$mock_bin:/usr/bin:/bin" "$review_wrapper" auth status > "$output_file" 2>&1; then
    printf '%s\n' 'Claude started without a Keychain token' >&2
    exit 1
  fi
  case "$security_mode" in
    missing) expected_error='error: could not load Claude Code OAuth token from Keychain' ;;
    empty) expected_error='error: Claude Code OAuth token in Keychain is empty' ;;
  esac
  grep -F "$expected_error" "$output_file" >/dev/null
  if [ -e "$MOCK_CLAUDE_CALLED" ] ||
    grep -F "$fake_secret" "$output_file" >/dev/null; then
    printf '%s\n' 'Keychain failure leaked a token or invoked Claude' >&2
    exit 1
  fi
done

# レビュー引数と標準入力（diff）がそのまま Claude に渡る。
cat > "$mock_bin/claude" <<'MOCK_CLAUDE'
#!/bin/sh
. "$MOCK_CLAUDE_PREFLIGHT"
mock_auth_status "$@"
[ "$CLAUDE_CODE_OAUTH_TOKEN" = "$MOCK_CLAUDE_TOKEN" ] || exit 70
[ "${OP_SERVICE_ACCOUNT_TOKEN+x}" != x ] || exit 75
[ "$#" -eq 4 ] || exit 71
[ "$1" = "--model" ] && [ "$2" = "opus" ] || exit 72
[ "$3" = "-p" ] && [ "$4" = "review prompt with spaces" ] || exit 73
IFS= read -r diff
[ "$diff" = 'review diff' ] || exit 74
printf '%s\n' 'mock review passed'
MOCK_CLAUDE
if ! PATH="$mock_bin:/usr/bin:/bin" \
  /bin/sh -c 'printf "%s\n" "review diff" | "$1" --model opus -p "review prompt with spaces"' \
  sh "$review_wrapper" > "$output_file" 2>&1; then
  printf '%s\n' "review arguments or stdin were not preserved" >&2
  exit 1
fi
grep -F 'mock review passed' "$output_file" >/dev/null

if [ -e "$MOCK_OP_CALLED" ]; then
  printf '%s\n' 'Claude authentication called 1Password' >&2
  exit 1
fi

printf '%s\n' "load-secrets tests passed!"
