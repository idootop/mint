#!/usr/bin/env bash
# COS 增量部署，依赖 curl 8.3+、Python 3 标准库、openssl 和 awk。
# 资源和页面分两轮并发 PUT，清理旧对象后才发布新清单。
# shellcheck source=common.sh
. "$(dirname "$0")/common.sh"
# shellcheck source=incremental.sh
. "$(dirname "$0")/incremental.sh"

check_out
need curl
need python3
need openssl

# curl 从环境展开凭据，避免密钥进入命令行参数或临时配置。
export COS_SECRET_ID="${COS_SECRET_ID:-${COS_SECRET:-}}"
export COS_SECRET_KEY="${COS_SECRET_KEY:-${COS_KEY:-}}"
[ -n "$COS_SECRET_ID" ] || die '缺少 COS_SECRET_ID'
[ -n "$COS_SECRET_KEY" ] || die '缺少 COS_SECRET_KEY'
[[ ${COS_BUCKET:-} =~ ^[a-z0-9-]+$ ]] || die '缺少或无效的 COS_BUCKET'
[[ ${COS_REGION:-} =~ ^[a-z0-9-]+$ ]] || die '缺少或无效的 COS_REGION'
BASE="https://$COS_BUCKET.cos.$COS_REGION.myqcloud.com"

cos_request() {
  curl -q -sS --connect-timeout 10 --max-time 60 --retry 2 \
    --aws-sigv4 "aws:amz:$COS_REGION:s3" --variable %COS_SECRET_ID --variable %COS_SECRET_KEY \
    --expand-user '{{COS_SECRET_ID}}:{{COS_SECRET_KEY}}' -w '%{http_code}' "$@"
}

# 直接读取清单。只有明确缺少对象时才允许首次全量部署。
remote_get() {
  local dest="$2" status
  status="$(cos_request -o "$dest" "$BASE$1")" || die '下载 COS 清单失败'
  case "$status" in
    200) return 0 ;;
    404)
      if grep -q '<Code>NoSuchKey</Code>' "$dest"; then
        return 1
      fi
      ;;
  esac
  die "读取 COS 清单失败（HTTP ${status}）"
}

# 增量流程最后单独上传 manifest.json。
remote_put() {
  local file="$1" key="$2" meta="$3" md5 status
  md5="$(openssl dgst -md5 -binary <"$file" | openssl base64 -A)" || return 1
  status="$(cos_request -X PUT --data-binary "@$file" -o /dev/null \
    -H 'Content-Type: application/json' -H "Content-MD5: $md5" -H "$meta" "$BASE/$key")" || return 1
  [ "$status" = 200 ] || die "上传 COS 清单失败（HTTP ${status}）"
  printf '  ↑ %s\n' "$key"
}

# 每阶段一个 curl 进程复用连接，next 会重置局部选项，每项都要指定签名和重试。
remote_push() {
  local list="$1" count="$2" config="$TMP_DIR/upload.curl"
  python3 - "$list" "$OUT_DIR" "$BASE" "$COS_REGION" >"$config" <<'PY'
import base64, hashlib, json, mimetypes, sys
from pathlib import Path

listing, out, base, region = sys.argv[1:]
root = Path(out).resolve()
types = {
    ".html": "text/html; charset=utf-8", ".txt": "text/plain; charset=utf-8",
    ".js": "application/javascript", ".mjs": "application/javascript",
    ".css": "text/css", ".xml": "application/xml", ".json": "application/json",
    ".svg": "image/svg+xml", ".webp": "image/webp", ".avif": "image/avif",
    ".mp3": "audio/mpeg", ".mp4": "video/mp4",
    ".woff": "font/woff", ".woff2": "font/woff2", ".wasm": "application/wasm",
}

def transfer(key, encoded, sha256, cache):
    path = root / key
    ext = path.suffix.lower()
    mime = types.get(ext) or mimetypes.types_map.get(ext, "application/octet-stream")
    md5 = hashlib.md5()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            md5.update(block)
    return f'''silent
show-error
fail
globoff
retry = 2
connect-timeout = 10
max-time = 120
aws-sigv4 = "aws:amz:{region}:s3"
variable = "%COS_SECRET_ID"
variable = "%COS_SECRET_KEY"
expand-user = "{{{{COS_SECRET_ID}}}}:{{{{COS_SECRET_KEY}}}}"
header = "{cache}"
header = "Content-Type: {mime}"
header = "Content-MD5: {base64.b64encode(md5.digest()).decode()}"
header = "x-amz-content-sha256: {sha256}"
upload-file = {json.dumps(str(path), ensure_ascii=False)}
url = "{base}/{encoded}"
output = "/dev/null"
write-out = "%{{http_code}} %{{exitcode}} {encoded}\\n"
'''

with open(listing, encoding="utf-8") as files:
    for index, line in enumerate(files):
        if index:
            print("next")
        print(transfer(*line.rstrip("\n").split("\t")), end="")
PY

  # curl 的退出码无法识别 3xx 等意外响应，还要检查每个 PUT 的状态及结果数量。
  curl -q --parallel --parallel-max 8 --fail-early --config "$config" |
    awk -v count="$count" '
      $1 == 200 && $2 == 0 { print "  ↑ " $3; next }
      { print "上传失败（HTTP " $1 "，curl " $2 "）" $3 > "/dev/stderr"; failed = 1 }
      END { if (failed || NR != count) exit 1 }
    ' || die 'COS 上传失败，保留旧清单'
}

# 同桶最多 1000 个 key 一批。https://cloud.tencent.com/document/product/436/8289
remote_purge() {
  local xml md5 reply status reason
  local result="$TMP_DIR/delete.xml"
  # Quiet 模式仅接受空 DeleteResult。部分失败也会返回 HTTP 200。
  local empty_result='^[[:space:]]*(<\?xml[^<>]*\?>[[:space:]]*)?<DeleteResult'
  empty_result+='([[:space:]]+xmlns="[^"<>]*")?[[:space:]]*(/>|>[[:space:]]*</DeleteResult>)[[:space:]]*$'
  local error_code='<Code>([a-zA-Z0-9_]+)</Code>'

  # 每行一批 XML，每批最多 1000 个 key。先转义 &，再处理尖括号。
  LC_ALL=C awk '
    length {
      if (!n) printf "<Delete><Quiet>true</Quiet>"
      gsub(/&/, "\\&amp;")
      gsub(/</, "\\&lt;")
      gsub(/>/, "\\&gt;")
      gsub(/\r/, "\\&#13;")
      printf "<Object><Key>%s</Key></Object>", $0
      if (++n == 1000) { print "</Delete>"; n = 0 }
    }
    END { if (n) print "</Delete>" }
  ' <"$1" | while IFS= read -r xml; do
    md5="$(printf '%s' "$xml" | openssl dgst -md5 -binary | openssl base64 -A)" ||
      die '无法计算 COS 批量删除请求的 Content-MD5'
    status="$(printf '%s' "$xml" | cos_request -o "$result" \
      -H 'Content-Type: application/xml' -H "Content-MD5: $md5" \
      --data-binary @- "$BASE/?delete=")" ||
      die 'COS 批量删除请求失败，保留旧清单'
    reply="$(<"$result")"
    if [[ "$status" != 200 || ! "$reply" =~ $empty_result ]]; then
      # 不打印原始响应，签名错误时其中可能含有认证信息。
      reason='响应异常'
      if [[ "$reply" =~ $error_code ]]; then
        reason="${BASH_REMATCH[1]}"
      fi
      die "COS 批量删除未确认成功（HTTP ${status}，${reason}），保留旧清单"
    fi
  done
}

deploy_incremental '存储桶根目录'
