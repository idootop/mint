import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const usage = `pnpm release [date|patch|minor|major] [--dry-run]

  pnpm release          默认按本地日期发版，等同于 pnpm release date
  pnpm release patch    8.3.4 → 8.3.5
  pnpm release minor    8.3.4 → 8.4.0
  pnpm release major    8.3.4 → 9.0.0

  --dry-run             仅根据本地信息预览，不修改文件、提交或推送
  -h, --help            显示帮助

日期标签如 v2027.01.01，同日再发依次追加 +2、+3。package.json 中月、日
不补零，如 2027.1.1。手动递增时以 package.json 中的当前版本为准。

请先提交工作区改动。脚本更新 package.json，提交 release: vX.X.X，
创建标签并执行 git push --tags，推送所有本地标签。v* 标签会触发部署。
如需同步当前分支，请另行执行 git push。`;

const git = (...args: string[]) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['inherit', 'pipe', 'inherit'],
  }).trim();

function nextRelease(current: string, mode: string, tags: Set<string>) {
  if (mode === 'date') {
    const now = new Date();
    const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
    // Git 标签保留前导零，package.json 的数字版本段不能补零。
    const base = parts.join('.');
    const tag = `v${parts.map((n) => String(n).padStart(2, '0')).join('.')}`;
    const [version, build] = current.split('+');
    let count = version === base ? Number(build ?? 1) + 1 : 1;
    while (true) {
      const suffix = count === 1 ? '' : `+${count}`;
      if (!tags.has(tag + suffix)) {
        return { version: base + suffix, tag: tag + suffix };
      }
      count++;
    }
  }

  const [major, minor, patch] = current.split('+')[0].split('.').map(Number);
  const version = {
    major: `${major + 1}.0.0`,
    minor: `${major}.${minor + 1}.0`,
    patch: `${major}.${minor}.${patch + 1}`,
  }[mode];
  return { version, tag: `v${version}` };
}

function release() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return console.log(usage);
  const [mode = 'date'] = positionals;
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
    if (git('status', '--porcelain')) {
      throw new Error('工作区有未提交的改动，请先提交或暂存到 stash 再发版。');
    }
    // 其他机器可能已经发过版，写入版本号前先检查远端标签。
    for (const line of git('ls-remote', '-q', '--tags', '--refs').split('\n')) {
      const tag = line.split('refs/tags/')[1];
      if (tag) tags.add(tag);
    }
  }

  const { version, tag } = nextRelease(current, mode, tags);
  if (tags.has(tag)) throw new Error(`标签 ${tag} 已存在，请检查版本号。`);
  const message = `release: ${tag}`;
  console.log(`package.json  ${current} → ${version}`);
  console.log(
    `git commit -m "${message}" -- package.json\ngit tag ${tag}\ngit push --tags`,
  );
  if (dryRun) return;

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
