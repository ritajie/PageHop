"""Build PageHop, run isolated browsers and keep the evidence for one run together."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


def execute(run, key, cmd, env):
    with (run / (key + '.log')).open('w', encoding='utf-8') as log:
        try:
            result = subprocess.run(cmd, stdout=log, stderr=subprocess.STDOUT, env=env)
            status = {0: 'passed', 2: 'blocked'}.get(result.returncode, 'failed')
        except OSError as exc:
            print(exc, file=log)
            status = 'blocked'
    if key == 'posthog' and '--sql-only' in cmd and status == 'passed':
        status = 'pending'
    print(key, status, flush=True)
    return status


def browsers(run, channels, live):
    jobs = {}
    env = {k: v for k, v in os.environ.items() if k != 'PAGEHOP_POSTHOG_READ_KEY'}
    env.update(PAGEHOP_PYTHON=sys.executable, PAGEHOP_BROWSERS=','.join(channels))
    for name in channels:
        if name == 'firefox':
            jobs[name] = [sys.executable, 'scripts/regression_firefox.py', run]
        else:
            jobs[name] = ['node', 'scripts/regression_browser.cjs', run, name]
    if {'chrome', 'msedge'} & set(channels):
        jobs['install'] = ['node', 'scripts/regression_install.cjs', run]
    if live:
        name = next(c for c in channels if c != 'firefox')
        jobs[name + '-live'] = ['node', 'scripts/regression_browser.cjs', run, name, '--live']
        for channel in channels:
            if channel in ('chrome', 'msedge'):
                jobs[channel + '-delivery'] = [
                    'node', 'scripts/regression_browser.cjs', run, channel, '--delivery']
    # Each process owns its profile, ports and output filenames.
    with ThreadPoolExecutor(max_workers=4) as pool:
        pending = {key: pool.submit(execute, run, key, cmd, env) for key, cmd in jobs.items()}
        results = {key: future.result() for key, future in pending.items()}
    if live and (run / 'events.json').exists():
        cmd = [sys.executable, 'scripts/regression_posthog.py', run / 'events.json',
               '--sql', run / 'posthog.sql']
        if not os.getenv('PAGEHOP_POSTHOG_READ_KEY'):
            cmd.append('--sql-only')
        status = execute(run, 'posthog', cmd, os.environ)
        results['posthog'] = status
    return results


def summary(run, results):
    states = {'passed': '通过', 'failed': '失败', 'blocked': '受阻', 'pending': '待核对入库'}
    lines = ['## 独立浏览器实测', '', '| 任务 | 状态 | 证据 |', '| --- | --- | --- |']
    for key, status in results.items():
        files = [f'[{p.suffix[1:]}]({p.name})' for p in sorted(run.glob(key + '.*'))]
        lines.append(f'| {key} | {states[status]} | {" · ".join(files)} |')
        if key == 'install' and (run / 'install.json').exists():
            for row in json.loads((run / 'install.json').read_text())['results']:
                lines.append(f'| {row["channel"]} / {row["method"]} | {states[row["status"]]} | '
                             f'{row.get("reason") or row["browserVersion"]} |')
    lines += ['', '仅覆盖各 JSON 中列出的操作。商店安装、实体拖放、原生工具栏和网页试玩分别记录。']
    if results.get('posthog') == 'pending':
        lines.append('用已连接的 PostHog 执行 [本轮只读查询](posthog.sql)，再核对 [请求清单](events.json)。')
    return '\n'.join(lines) + '\n\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='also exercise the published site and send real events')
    args = parser.parse_args()
    channels = list(dict.fromkeys(x.strip() for x in os.getenv(
        'PAGEHOP_BROWSERS', 'chrome,msedge,firefox').split(',')))
    if set(channels) - {'chrome', 'msedge', 'chromium', 'firefox'}:
        parser.error('PAGEHOP_BROWSERS must be a comma-separated list of chrome,msedge,chromium,firefox')
    if args.live and channels == ['firefox']:
        parser.error('--live needs a Chromium channel')
    base = Path('work/regression')
    base.mkdir(parents=True, exist_ok=True)
    now = datetime.now().astimezone()
    revision = git('rev-parse', '--short', 'HEAD')
    state = '含未提交改动' if git('status', '--porcelain') else '工作区干净'
    run = Path(tempfile.mkdtemp(dir=base, prefix=f'{now:%Y%m%d-%H%M%S}-{revision}-'))
    report = run / 'checklist.md'
    template = Path('docs/regression.md').read_text(encoding='utf-8')
    template = template.replace('](browser-regression.md)', '](../../../docs/browser-regression.md)')
    header = f'> {now:%Y-%m-%d %H:%M:%S %z} · `{revision}` · {state} · [自动检查及包校验值](checks.log)\n\n'
    report.write_text(header + template, encoding='utf-8')
    print(f'本轮记录 {report}', flush=True)
    with (run / 'checks.log').open('w', encoding='utf-8') as log:
        for target in ('check', 'preview-files'):
            print(f'make {target}', flush=True)
            result = subprocess.run(['make', target], stdout=subprocess.PIPE,
                                    stderr=subprocess.STDOUT, text=True,
                                    env={k: v for k, v in os.environ.items() if k != 'PAGEHOP_POSTHOG_READ_KEY'})
            log.write(f'$ make {target}\n{result.stdout}\n退出码 {result.returncode}\n')
            print(result.stdout, end='')
            if result.returncode:
                report.write_text(header + f'> make {target} 失败，暂停验收\n\n' + template, encoding='utf-8')
                return result.returncode
    results = browsers(run, channels, args.live)
    version = json.loads(Path('work/home/version.json').read_text(encoding='utf-8'))['version']
    header += f'> 本地 {version} 检查与打包通过，人工项目待测\n\n'
    report.write_text(header + summary(run, results) + template, encoding='utf-8')
    print(f'本轮记录 {report}', flush=True)
    if 'failed' in results.values():
        return 1
    if 'blocked' in results.values() or 'pending' in results.values():
        print('覆盖不完整，请按清单补测受阻与待核对项。')
        if os.getenv('PAGEHOP_STRICT') == '1':
            return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
