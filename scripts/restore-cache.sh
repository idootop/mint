#!/usr/bin/env bash
set -euo pipefail

# 只信任本部署工作流的发版和主分支手动构建。缓存通过校验后即上传，
# 即使后续部署失败，也可以复用这次构建的结果。
runs=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/deploy.yml/runs?per_page=100" --jq '
  [.workflow_runs[] | select(
    (.event == "push" and (.head_branch | startswith("v"))) or
    (.event == "workflow_dispatch" and .head_branch == "main")
  ) | .id]')

restore_cache() {
  local dir=$1 name=$2 run fresh
  read -r run fresh < <(
    gh api "repos/$GITHUB_REPOSITORY/actions/artifacts?name=$name" |
      jq -r --argjson runs "$runs" '
        first(.artifacts[] | select(.expired == false and (.workflow_run.id | IN($runs[])))
          | [.workflow_run.id, ((.expires_at | fromdate) > now + 14 * 86400)] | @tsv) // ""'
  ) || run=''

  # 先下载到临时目录，避免中断时留下不完整的文件。
  if [[ -n "$run" ]] && gh run download "$run" --repo "$GITHUB_REPOSITORY" \
    --name "$name" --dir "$RUNNER_TEMP/$dir"; then
    mkdir -p .next/cache
    mv "$RUNNER_TEMP/$dir" ".next/cache/$dir"
    echo "$dir 缓存已从构建 $run 恢复"
    # 剩余有效期不超过两周时，即使媒体未变也重新上传，延长保留期。
    if [[ $dir == mint-media && $fresh == true ]]; then
      touch "$RUNNER_TEMP/media-restored"
    fi
  else
    echo "$dir 缓存未命中，将重新生成"
  fi
}

restore_cache mint-media mint-media
restore_cache turbopack "turbopack-$1"
