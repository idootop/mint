# COS 和 FTP 共用的增量部署流程。各自实现以下四个传输接口：
#   remote_get <远端路径> <本地文件>  下载清单。缺少清单返回非零，致命错误用 die 中止。
#   remote_push <上传列表> <数量>    发送一组资源或页面，每行一个文件。
#   remote_purge <待删列表>          删除旧清单中已过期的对象，每行一个 key。
#   remote_put <本地文件> <远端路径> <缓存头>  发布新清单。
# shellcheck shell=bash

MANIFEST="manifest.json"
META_NO_CACHE='Cache-Control:no-cache'

# all.sh 会并发部署多个目标，清单与批次文件按本次部署隔离。
TMP_DIR="$(mktemp -d "$TMP_DIR/deploy.XXXXXXXX")"
trap 'rm -rf "$TMP_DIR"' EXIT

# 一次比对生成两份互斥的上传列表和一份待删列表。
# 上传列表为 TSV：原始 key、编码后的路径、SHA256、缓存头。FTP 的缓存由 nginx 控制。
incremental_diff() {
  python3 - "$OUT_DIR" "$1" "$TMP_DIR" "$MANIFEST" "$META_NO_CACHE" "$2" <<'PY'
import json, re, sys
from pathlib import Path
from urllib.parse import quote

out, remote_path, tmp, manifest, no_cache, policy = sys.argv[1:]
root = Path(out).resolve()
immutable = "Cache-Control:public, max-age=31536000, immutable"
daily = "Cache-Control:public, max-age=86400"

def read_files(path, allow_invalid=False):
    try:
        with open(path, encoding="utf-8") as f:
            files = json.load(f)["files"]
        if not isinstance(files, dict):
            raise ValueError
    except (OSError, ValueError, KeyError, TypeError):
        if allow_invalid:
            print("远端清单不可用，本次全量上传")
            return {}
        sys.exit(f"无法读取部署清单：{path}")
    for key in files:
        if (not key or key == manifest or any(c in key for c in "\r\n\t\0")
                or any(part in ("", ".", "..") for part in key.split("/"))):
            sys.exit(f"清单包含非法文件路径：{key!r}")
    return files

local = read_files(root / manifest)
if "index.html" not in local:
    sys.exit("本地清单缺少 index.html，中止部署")
remote = {}
if Path(remote_path).exists():
    remote = read_files(remote_path, allow_invalid=policy == "--refresh-manifest")
    print(f"已读取远端清单（{len(remote)} 个文件）")

changed = 0
with open(Path(tmp) / "assets.tsv", "w", encoding="utf-8") as assets, \
     open(Path(tmp) / "pages.tsv", "w", encoding="utf-8") as pages:
    for key, digest in local.items():
        if not isinstance(digest, str) or not re.fullmatch(r"(?:sha256:)?[0-9a-f]{64}", digest):
            sys.exit(f"本地清单中的 SHA256 无效：{key!r}")
        if remote.get(key) == digest:
            continue
        path = root / key
        if root not in path.resolve().parents or not path.is_file():
            sys.exit(f"待上传文件无效：{key!r}")
        page = key.endswith((".html", ".txt", ".xml"))
        if key.startswith(("_next/static/chunks/", "_next/static/media/", "compressions/")):
            cache = immutable
        elif page or key.startswith("_next/static/"):
            cache = no_cache
        else:
            cache = daily
        batch = pages if page else assets
        batch.write(f"{key}\t{quote(key, safe='/')}\t{digest[-64:]}\t{cache}\n")
        changed += 1

# 只清理旧清单里有、本地清单里没有的 key。
with open(Path(tmp) / "stale.txt", "w", encoding="utf-8") as stale:
    for key in remote:
        if key not in local:
            stale.write(key + "\n")
print(f"需要上传 {changed} 个，未变化 {len(local) - changed} 个")
PY
}

incremental_push() {
  local list="$1" label="$2" count
  [ -s "$list" ] || return 0
  count="$(wc -l <"$list" | tr -d ' ')"
  info "上传${label}（${count} 个）…"
  remote_push "$list" "$count"
  ok "${label}已就位"
}

# FTP 原先会重建不可读的远端清单，并在内容未变化时刷新清单。
deploy_incremental() {
  local target="$1" policy="${2:-}" remote_manifest="$TMP_DIR/remote-manifest.json"
  local assets="$TMP_DIR/assets.tsv" pages="$TMP_DIR/pages.tsv" stale="$TMP_DIR/stale.txt"
  [ -f "$OUT_DIR/$MANIFEST" ] ||
    die "缺少 ${OUT_DIR}/${MANIFEST}，请先执行 pnpm build（会自动生成清单）"

  info "读取${target}上的清单…"
  if ! remote_get "/$MANIFEST" "$remote_manifest"; then
    rm -f "$remote_manifest"
    warn '远端没有可用的清单，本次全量上传'
  fi
  incremental_diff "$remote_manifest" "$policy"

  if [ ! -s "$assets" ] && [ ! -s "$pages" ] && [ ! -s "$stale" ] && [ "$policy" != --refresh-manifest ]; then
    ok '内容无变化，跳过部署'
    return 0
  fi

  # 页面会引用新资源，必须等资源全部就位后再覆盖。
  incremental_push "$assets" '静态资源'
  incremental_push "$pages" '页面文件'

  # 清理完成前保留旧清单，中途失败时重跑仍能定位所有待删对象。
  if [ -s "$stale" ]; then
    local count
    count="$(wc -l <"$stale" | tr -d ' ')"
    info "清理远端不再需要的旧文件（${count} 个）…"
    remote_purge "$stale"
    ok "已清理 ${count} 个旧文件"
  else
    ok '没有需要清理的旧文件'
  fi

  remote_put "$OUT_DIR/$MANIFEST" "$MANIFEST" "$META_NO_CACHE" || die '上传清单失败'
  ok "部署完成：${target}"
}
