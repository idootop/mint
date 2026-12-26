import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const usage = `pnpm release <date|next|patch|minor|major> [--dry-run]

  pnpm release          仅显示帮助
  pnpm release date     按本地日期发版，例如 v2027.1.1
  pnpm release next     等同于 pnpm release date
  pnpm release patch    8.3.4 → 8.3.5
  pnpm release minor    8.3.4 → 8.4.0
  pnpm release major    8.3.4 → 9.0.0

  --dry-run             仅根据本地信息预览，不修改文件、提交或推送
  -h, --help            显示帮助

月、日不补零，同日再发依次追加 +2、+3。手动递增时以 package.json
中的当前版本为准。

请先保存所有文件。Git 检测到未暂存、已暂存或未跟踪的改动时会取消发版。
脚本更新 package.json，提交 release: vX.X.X，
创建标签并执行 git push --tags，推送所有本地标签。v* 标签会触发部署。
如需同步当前分支，请另行执行 git push。`;

const git = (...args: string[]) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['inherit', 'pipe', 'inherit'],
  }).trimEnd();

function ensureCleanWorktree() {
  // 显式检查未跟踪文件和子模块，避免被本地 Git 的显示设置隐藏。
  const changes = git(
    'status',
    '--porcelain',
    '--untracked-files=normal',
    '--ignore-submodules=none',
  );
  if (changes) {
    throw new Error(
      `有未提交的改动，已取消发版。请先提交或用 git stash -u 暂存。\n${changes}`,
    );
  }
}

function nextVersion(current: string, mode: string, tags: Set<string>) {
  if (mode === 'date') {
    const now = new Date();
    const base = `${now.getFullYear()}.${now.getMonth() + 1}.${now.getDate()}`;
    const [version, build] = current.split('+');
    let count = version === base ? Number(build ?? 1) + 1 : 1;
    while (true) {
      const candidate = count === 1 ? base : `${base}+${count}`;
      if (!tags.has(`v${candidate}`)) return candidate;
      count++;
    }
  }

  const [major, minor, patch] = current.split('+')[0].split('.').map(Number);
  return {
    major: `${major + 1}.0.0`,
    minor: `${major}.${minor + 1}.0`,
    patch: `${major}.${minor}.${patch + 1}`,
  }[mode];
}

function release() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help || positionals.length === 0) return console.log(usage);
  const [command] = positionals;
  const mode = command === 'next' ? 'date' : command;
  if (
    positionals.length > 1 ||
    !['date', 'patch', 'minor', 'major'].includes(mode)
  ) {
    throw new Error(`用法：${usage}`);
  }

  const original = readFileSync('package.json', 'utf8');
  const pkg = JSON.parse(original);
  const current: string = pkg.version;
  if (!/^\d+\.\d+\.\d+(?:\+\d+)?$/.test(current)) {
    throw new Error(`无法递增当前版本 ${current}`);
  }

  const dryRun = values['dry-run'];
  const tags = new Set(git('tag', '--list', 'v*').split('\n'));
  if (dryRun) {
    console.log('仅预览本地发版计划，不修改文件或推送。');
  } else {
    ensureCleanWorktree();
    // 其他机器可能已经发过版，写入版本号前先检查远端标签。
    for (const line of git('ls-remote', '-q', '--tags', '--refs').split('\n')) {
      const tag = line.split('refs/tags/')[1];
      if (tag) tags.add(tag);
    }
  }

  const version = nextVersion(current, mode, tags);
  const tag = `v${version}`;
  if (tags.has(tag)) throw new Error(`标签 ${tag} 已存在，请检查版本号。`);
  const message = `release: ${tag}`;
  console.log(`package.json  ${current} → ${version}`);
  console.log(
    `git commit -m "${message}" -- package.json\ngit tag ${tag}\ngit push --tags`,
  );
  if (dryRun) return;

  // 查询远端标签可能耗时，写入版本前再检查一次。
  ensureCleanWorktree();
  pkg.version = version;
  writeFileSync('package.json', `${JSON.stringify(pkg, null, 2)}\n`);
  try {
    console.log(git('commit', '-m', message, '--', 'package.json'));
  } catch (error) {
    writeFileSync('package.json', original);
    throw error;
  }
  try {
    git('tag', tag);
  } catch {
    throw new Error(
      `版本已提交，请检查标签冲突后执行 git tag ${tag} 和 git push --tags。`,
    );
  }
  try {
    git('push', '--tags');
  } catch {
    throw new Error(
      `本地提交和标签 ${tag} 已保留，修复推送问题后重试 git push --tags 即可。`,
    );
  }
  console.log(`已推送 ${tag}，请在 GitHub Actions 查看部署进度。`);
}

try {
  release();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
