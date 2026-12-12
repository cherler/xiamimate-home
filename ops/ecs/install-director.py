"""Install the gallery director on the Beijing ECS host."""
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

source = Path(__file__).resolve().parents[2]
root = Path('/opt/xiamimate-home-cards')
unit = 'xiamimate-home-cards.service'
locations = 'xiamimate-home-cards.locations'
vhost = Path('/etc/nginx/conf.d/chaoshengli-npc.conf')


def publish(path, data, mode=0o644):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
        out.write(data)
        os.fchmod(out.fileno(), mode)
    os.replace(out.name, path)


original = vhost.read_bytes()
include = ('include /etc/nginx/' + locations + ';').encode()
edited = original
if include not in original:
    edited, count = re.subn(rb'(?m)^(\s*server_name[ \t]+api\.xiamimate\.com;[ \t]*)$',
                            rb'\1\n    ' + include, original)
    if count != 1:
        raise SystemExit('Expected one named API vhost')
for relative in ('director/server.mjs', 'director/minimax.mjs', 'director/roster.mjs',
                 'assets/card-score.mjs', 'assets/characters.mjs', 'index.html'):
    publish(root / relative, (source / relative).read_bytes())
subprocess.run(['/opt/xiamimate-llm/node', str(root / 'director/roster.mjs')], check=True)
shutil.copyfile(source / 'ops/ecs' / unit, Path('/etc/systemd/system') / unit)
subprocess.run(['systemctl', 'daemon-reload'], check=True)
subprocess.run(['systemctl', 'enable', unit], check=True)
subprocess.run(['systemctl', 'restart', unit], check=True)
subprocess.run(['curl', '--noproxy', '*', '-fsS', '--retry', '5', '--retry-connrefused',
                '--retry-delay', '1', 'http://127.0.0.1:7863/api/home/cards/status'], check=True)
route = Path('/etc/nginx') / locations
old_route = route.read_bytes() if route.exists() else None
publish(route, (source / 'ops/ecs' / locations).read_bytes())
mode = vhost.stat().st_mode & 0o777
if edited != original:
    publish(vhost, edited, mode)
try:
    subprocess.run(['nginx', '-t'], check=True)
    subprocess.run(['systemctl', 'reload', 'nginx'], check=True)
except subprocess.CalledProcessError:
    if edited != original:
        publish(vhost, original, mode)
    if old_route is None:
        route.unlink()
    else:
        publish(route, old_route)
    raise
