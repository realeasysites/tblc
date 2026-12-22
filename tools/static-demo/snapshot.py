"""Turn a Real Easy Sites backend site into a free static demo.

Usage: python3 -I snapshot.py <config.json>

Runs the site's own server locally on a throwaway database, adds sample
leads through its real endpoints, logs into its admin, and saves every page
and data feed the browser loads into <repo>/demo/ (the static site). Then it
adds demo-mode.js to every page.
"""
import json, os, re, shutil, signal, subprocess, sys, tempfile, time, urllib.parse, urllib.request
from playwright.sync_api import sync_playwright

KIT = os.path.dirname(os.path.abspath(__file__))
cfg = json.load(open(sys.argv[1]))
repo = cfg['repo']
port = cfg.get('port', 4700)
base = f'http://localhost:{port}'
out = os.path.join(repo, 'demo')
tmp = tempfile.mkdtemp(prefix='demo-')

env = dict(os.environ, PORT=str(port), NODE_ENV='development', ADMIN_PASSWORD='demo-pass-2026',
           SESSION_SECRET='demo-secret-' + 'x' * 32, DB_PATH=os.path.join(tmp, 'site.db'), DATA_DIR=tmp,
           SITE_URL=cfg.get('site_url', ''))
env.update(cfg.get('env', {}))
for k in ('SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'NOTIFY_EMAIL', 'RESEND_API_KEY'):
    env.pop(k, None)

srv = subprocess.Popen(cfg.get('start', 'node server.js').split(), cwd=repo, env=env,
                       stdout=open(os.path.join(tmp, 'server.log'), 'w'), stderr=subprocess.STDOUT, start_new_session=True)
try:
    for _ in range(60):
        try:
            urllib.request.urlopen(base + '/', timeout=1); break
        except urllib.error.HTTPError:
            break
        except Exception:
            time.sleep(0.5)
    else:
        print(open(os.path.join(tmp, 'server.log')).read()); sys.exit('server did not start')

    # 1. Start from the site's own static folders.
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    for src, dest in cfg.get('copy', [['public', '/']]):
        shutil.copytree(os.path.join(repo, src), os.path.join(out, dest.strip('/')), dirs_exist_ok=True)

    saved = {}

    def save(resp):
        try:
            u = urllib.parse.urlparse(resp.url)
            if u.netloc != f'localhost:{port}' or resp.request.method != 'GET' or resp.status != 200:
                return
            if u.query and u.path in saved:
                return
            ctype = resp.headers.get('content-type', '')
            body = resp.body()
        except Exception:
            return
        path = urllib.parse.unquote(u.path)
        if 'text/html' in ctype and not path.endswith('.html'):
            path = path.rstrip('/') + '/index.html'
        elif path.endswith('/'):
            path += 'index.html'
        dest = os.path.join(out, path.lstrip('/'))
        if os.path.isdir(dest):
            dest = os.path.join(dest, 'index.html')
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        open(dest, 'wb').write(body)
        saved[u.path] = ctype.split(';')[0]

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 1280, 'height': 900})
        page = ctx.new_page()

        # 2. Sample leads, sent to the site's real endpoints.
        page.goto(base + '/', wait_until='domcontentloaded')
        for s in cfg.get('seed', []):
            r = page.evaluate("""async ([u, d]) => { const r = await fetch(u, {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'}, body: JSON.stringify(d)}); return r.status + ' ' + (await r.text()).slice(0, 160); }""", [s['url'], s['json']])
            print('seed', s['url'], r)

        page.on('response', save)

        # 3. Public pages, plus every same-site page linked from the home page.
        pages = list(cfg.get('public_pages', ['/']))
        page.goto(base + '/', wait_until='networkidle')
        for href in page.eval_on_selector_all('a[href]', 'els => els.map(e => e.getAttribute("href"))'):
            u = urllib.parse.urlparse(urllib.parse.urljoin(base + '/', href))
            if u.netloc == f'localhost:{port}' and not u.path.startswith('/admin') and u.path not in pages \
                    and not re.search(r'\.(pdf|jpe?g|png|webp|svg|mp4|zip)$', u.path, re.I):
                pages.append(u.path)
        for pth in pages:
            page.goto(base + pth, wait_until='networkidle')
            page.mouse.wheel(0, 20000); page.wait_for_timeout(600)

        # 4. Log in and capture the dashboard.
        if cfg.get('admin_login'):
            page.goto(base + cfg['admin_login'], wait_until='networkidle')
            user = page.query_selector('input[name=username], input[name=user], input[type=email], input[name=email]')
            if user:
                user.fill(cfg.get('admin_user', 'admin'))
            page.fill('input[type=password]', env['ADMIN_PASSWORD'])
            page.keyboard.press('Enter')
            page.wait_for_timeout(1500)
            for pth in cfg.get('admin_pages', ['/admin']):
                page.goto(base + pth, wait_until='networkidle')
                page.wait_for_timeout(800)
            for pth in cfg.get('admin_gets', []):
                r = page.request.get(base + pth)
                class R:  # adapt to save()
                    url = base + pth; status = r.status; headers = r.headers
                    request = type('Q', (), {'method': 'GET'})
                    def body(self): return r.body()
                save(R())
            page.screenshot(path=os.path.join(tmp, 'admin.png'))
        b.close()

    # 5. Add the demo script to every page; drop server-only leftovers.
    shutil.copy(os.path.join(KIT, 'demo-mode.js'), os.path.join(out, 'demo-mode.js'))
    n = 0
    for root, _, files in os.walk(out):
        for f in files:
            if not f.endswith('.html'):
                continue
            fp = os.path.join(root, f)
            s = open(fp, encoding='utf-8', errors='replace').read()
            for pat in cfg.get('strip', []):
                s = re.sub(pat, '', s, flags=re.S)
            if 'demo-mode.js' in s:
                open(fp, 'w', encoding='utf-8').write(s)
                continue
            tag = '<script src="/demo-mode.js"></script>'
            s, k = re.subn(r'(<head[^>]*>)', r'\1\n' + tag, s, count=1, flags=re.I)
            if not k:
                s = tag + s
            open(fp, 'w', encoding='utf-8').write(s)
            n += 1
    print(f'demo built: {out} | {len(saved)} captured responses | {n} pages tagged')
    print('captured:', ' '.join(sorted(k for k in saved if not re.search(r"\.(css|js|png|jpe?g|webp|svg|woff2?|ico|mp4|gif)$", k))))
    print('admin screenshot:', os.path.join(tmp, 'admin.png'))
finally:
    os.killpg(srv.pid, signal.SIGTERM)
