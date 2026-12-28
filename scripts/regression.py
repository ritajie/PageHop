"""Start a local PageHop regression run. Browser checks remain unchecked."""
from datetime import datetime
import json
from pathlib import Path
import subprocess
import tempfile


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


def main():
    base = Path('work/regression')
    base.mkdir(parents=True, exist_ok=True)
    now = datetime.now().astimezone()
    revision = git('rev-parse', '--short', 'HEAD')
    state = '含未提交改动' if git('status', '--porcelain') else '工作区干净'
    run = Path(tempfile.mkdtemp(dir=base, prefix=f'{now:%Y%m%d-%H%M%S}-{revision}-'))
    report = run / 'checklist.md'
    template = Path('docs/regression.md').read_text(encoding='utf-8')
    print(f'本轮记录 {report}', flush=True)
    with (run / 'checks.log').open('w', encoding='utf-8') as log:
        for target in ('check', 'preview-files'):
            print(f'make {target}', flush=True)
            result = subprocess.run(['make', target], stdout=subprocess.PIPE,
                                    stderr=subprocess.STDOUT, text=True)
            log.write(f'$ make {target}\n{result.stdout}\n退出码 {result.returncode}\n')
            print(result.stdout, end='')
            if result.returncode:
                break
    if result.returncode:
        status = f'make {target} 失败，暂停验收'
    else:
        version = json.loads(Path('work/home/version.json').read_text(encoding='utf-8'))['version']
        status = f'本地 {version} 检查与打包通过，人工项目待测'
    header = (f'> {now:%Y-%m-%d %H:%M:%S %z} · `{revision}` · {state}\n>\n'
              f'> {status} · [自动检查及包校验值](checks.log)\n\n')
    report.write_text(header + template, encoding='utf-8')
    print(f'{status} · {report}')
    return result.returncode


if __name__ == '__main__':
    raise SystemExit(main())
