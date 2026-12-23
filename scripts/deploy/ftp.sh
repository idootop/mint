#!/usr/bin/env bash
# FTP 部署：按清单增量上传（先资源 → 最后页面）→ 清理旧文件。
#
# 增量部署顺序由 incremental.sh 统一控制，FTP 按清单分批上传并复用连接。
#
# 部署目标固定为 FTP 登录后的根目录（也就是网站根目录），不提供配置项。
#
# 环境变量：
#   FTP_URL         FTP 地址，带协议和端口，如 ftp://xxx.xxx.xxx.xxx:21（必填）
#   FTP_USER        FTP 用户（必填）
#   FTP_PASSWORD    FTP 密码
#
# shellcheck source=common.sh
. "$(dirname "$0")/common.sh"

need curl
need python3
check_out

FTP_URL="${FTP_URL:-}"
FTP_USER="${FTP_USER:-}"
FTP_PASSWORD="${FTP_PASSWORD:-}"

[ -n "$FTP_URL" ] || die '缺少 FTP_URL，例如 ftp://192.0.2.1:21'
[ -n "$FTP_USER" ] || die '缺少 FTP_USER'
case "$FTP_URL" in
  ftp://* | ftps://*) ;;
  *) die 'FTP_URL 必须以 ftp:// 或 ftps:// 开头' ;;
esac

AUTH="$FTP_USER:$FTP_PASSWORD"
BASE="${FTP_URL}"
# 实测参数（服务器单核 + argon2id 登录约 1.8s/次）：
#   每批 30 个文件 + 并发 8 → 300 个小文件 31 秒（其它组合 35~138 秒）
# 批次太小（20）会退化，太大（300+）无法利用多核并行；
# 并发上限受服务器 MaxClientsPerIP=10 约束。
FILE_BATCH="${FTP_BATCH:-30}"
CONCURRENCY="${FTP_CONCURRENCY:-8}"
# 删除时每个连接串多少个 DELE 命令
PURGE_BATCH="${FTP_PURGE_BATCH:-500}"

# ── 传输原语 ─────────────────────────────────────────────────────────

# 单文件读写仅用于固定路径的 manifest.json。
remote_get() {
  curl -sS --fail -u "$AUTH" "$BASE$1" -o "$2" 2>/dev/null
}

# FTP 没有 per-file 的元数据写入能力，缓存头统一在 nginx 侧配置
# （见 scripts/nginx/nginx.conf），所以这里的 meta 参数不用。
# shellcheck disable=SC2317
remote_put() {
  local file="$1" key="$2"
  curl -sS --fail --globoff -u "$AUTH" --ftp-create-dirs -T "$file" "$BASE/${key#/}" >/dev/null
}

# 沿用每批一个 curl 连接、批次间并发的传输方式。直接切分清单，不再暂存和扫描目录。
remote_push() {
  local list="$1" total="$2"
  local err_file="$TMP_DIR/.push-err-$$" batch_dir="$TMP_DIR/.push-batch-$$"
  : >"$err_file"
  mkdir -p "$batch_dir"
  split -l "$FILE_BATCH" -a 5 "$list" "$batch_dir/batch."
  info "分 $(((total + FILE_BATCH - 1) / FILE_BATCH)) 批上传（每批最多 ${FILE_BATCH} 个，并发 ${CONCURRENCY}）"

  # 批处理脚本写进临时文件，交给 xargs 并发执行
  local worker="$TMP_DIR/.push-worker-$$"
  cat >"$worker" <<'WORKER'
#!/usr/bin/env bash
set -uo pipefail
auth="$1" base="$2" err_file="$3" out="$4" batch="$5"

# 某些 FTP 服务端要求 Next.js 路径中的 $ 保留原样。
args=()
while IFS=$'\t' read -r key encoded _; do
  [ "${#args[@]}" -eq 0 ] || args+=(--next)
  args+=(--globoff -u "$auth" --ftp-create-dirs -T "$out/$key" "$base/${encoded//%24/\$}")
done <"$batch"

# --next 默认只返回最后一项的结果，确保批内任何失败都能触发原有重试。
if curl -sS --fail --fail-early "${args[@]}" -o /dev/null 2>&1; then
  while IFS=$'\t' read -r key _; do
    printf '  ↑ %s\n' "$key" >&2
  done <"$batch"
  exit 0
fi

# 整批失败时逐个重试，定位到具体哪个文件出错
while IFS=$'\t' read -r key encoded _; do
  if e=$(curl -sS --fail --globoff -u "$auth" --ftp-create-dirs -T "$out/$key" "$base/${encoded//%24/\$}" -o /dev/null 2>&1); then
    printf '  ↑ %s\n' "$key" >&2
  else
    printf '%s\t%s\n' "$key" "${e:-批内失败}" >>"$err_file"
  fi
done <"$batch"
WORKER
  chmod +x "$worker"

  find "$batch_dir" -type f -print0 | xargs -0 -r -n 1 -P "$CONCURRENCY" \
    "$worker" "$AUTH" "$BASE" "$err_file" "$OUT_DIR"

  local failed
  failed="$(wc -l <"$err_file" | tr -d ' ')"
  rm -rf "$batch_dir" "$worker"
  if [ "$failed" -gt 0 ]; then
    warn "有 ${failed}/${total} 个文件上传失败："
    head -3 "$err_file" | sed 's/^/    /' >&2
    [ "$failed" -le 3 ] || echo "    …（共 ${failed} 个）" >&2
    rm -f "$err_file"
    return 1
  fi
  rm -f "$err_file"
  return 0
}

# 批量删除，同一个会话里依次执行 DELE。
remote_purge() {
  local list="$1"

  # 删除也走「分批 + 并发」：一批 = 一条连接里串 N 个 DELE。
  # 单条连接串行删 300 个文件实测要 42 秒，并发后能压到十几秒。
  # FTP 的 DELE 只是控制命令，不用建数据连接，所以每批可以放很多。
  local quote_file="$TMP_DIR/.ftp-quote"
  local batch_dir="$TMP_DIR/.purge-batch-$$"
  : >"$quote_file"
  rm -rf "$batch_dir"
  mkdir -p "$batch_dir"

  split -l "$PURGE_BATCH" "$list" "$batch_dir/batch."

  # 每条连接批量 DELE，最后删掉载体文件。
  for bf in "$batch_dir"/batch.*; do
    (
      q=()
      while IFS= read -r key; do
        [ -n "$key" ] || continue
        q+=(-Q "DELE /$key")
      done <"$bf"
      q+=(-Q "DELE /.ftp-quote")
      # 删除不存在的文件会返回 550，沿用原有容错行为。
      curl -sS -u "$AUTH" -T "$quote_file" "$BASE/.ftp-quote" \
        "${q[@]}" >/dev/null 2>&1 || true
    ) &
    while [ "$(jobs -r | wc -l)" -ge "$CONCURRENCY" ]; do
      wait -n 2>/dev/null || wait
    done
  done
  wait

  rm -rf "$batch_dir" "$quote_file"
}


# shellcheck source=incremental.sh
. "$(dirname "$0")/incremental.sh"

deploy_incremental 'FTP 根目录' --refresh-manifest
