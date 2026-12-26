import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const usage = `pnpm release <date|next|patch|minor|major> [--dry-run]

  date, next   按日期发版（v2027.1.1、v2027.1.1+2）
  patch        8.3.4 → 8.3.5
  minor        8.3.4 → 8.4.0
  major        8.3.4 → 9.0.0
  --dry-run    仅预览

发版会推送当前分支和所有标签。`;

const remote = 'origin';
const pushArgs = ['push', '--atomic', '--tags', remote, 'HEAD'];
const pushCommand = `git ${pushArgs.join(' ')}`;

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
  if (!dryRun) {
    if (!git('branch', '--show-current')) {
      throw new Error('请先切换到要发布的分支。');
    }
    ensureCleanWorktree();
    // 其他机器可能已经发过版，写入版本号前先检查远端标签。
    const refs = git('ls-remote', '-q', '--tags', '--refs', remote);
    for (const line of refs.split('\n')) {
      const tag = line.split('refs/tags/')[1];
      if (tag) tags.add(tag);
    }
  }

  const version = nextVersion(current, mode, tags);
  const tag = `v${version}`;
  if (tags.has(tag)) throw new Error(`标签 ${tag} 已存在，请检查版本号。`);
  const message = `release: ${tag}`;
  console.log(
    `${dryRun ? '[预览] ' : ''}package.json  ${current} → ${version}`,
  );
  if (dryRun) {
    console.log(
      `git commit -m "${message}" -- package.json\ngit tag ${tag}\n${pushCommand}`,
    );
    return;
  }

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
      `版本已提交，请检查标签冲突后执行 git tag ${tag} 和 ${pushCommand}。`,
    );
  }
  try {
    git(...pushArgs);
  } catch {
    throw new Error(
      `本地提交和标签 ${tag} 已保留，修复推送问题后重试 ${pushCommand}。`,
    );
  }
  console.log(`已推送当前分支和标签 ${tag}。`);
}

try {
  release();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
