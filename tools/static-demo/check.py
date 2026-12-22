"""Serve a built demo/ folder statically and check it in a browser.
Usage: python3 -I check.py <demo dir> <port> <form selector> [admin path]"""
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
d, port, form = sys.argv[1], int(sys.argv[2]), sys.argv[3]
admin = sys.argv[4] if len(sys.argv) > 4 else '/admin/'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port)], cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
base = f'http://localhost:{port}'
name = os.path.basename(os.path.dirname(os.path.abspath(d)))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = b.new_page(viewport={'width': 1280, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
        pg.on('response', lambda r: r.status >= 400 and errs.append(f'{r.status} {r.url}'))
        pg.goto(base + '/', wait_until='networkidle')
        print('title:', pg.title())
        f = pg.query_selector(form)
        for el in f.query_selector_all('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea'):
            n = (el.get_attribute('name') or '')
            if n in ('website', 'company_website', 'company', 'hn_trap') or not el.is_visible():
                continue
            t = el.get_attribute('type') or 'text'
            val = {'email': 'test@example.com', 'tel': '2075551234', 'date': '2027-03-14', 'number': '4', 'time': '10:00'}.get(t, 'Test Visitor')
            if 'phone' in n: val = '2075551234'
            if 'date' in n and t == 'text': val = '03/14/2027'
            try: el.fill(val)
            except Exception: pass
        for s in f.query_selector_all('select'):
            opts = [o for o in s.eval_on_selector_all('option', 'os => os.map(o => o.value)') if o]
            if opts and s.is_visible(): s.select_option(opts[0])
        for c in f.query_selector_all('input[type=checkbox], input[type=radio]'):
            if c.is_visible() and (c.get_attribute('required') is not None or c.get_attribute('type') == 'radio'):
                try: c.check()
                except Exception: pass
        f.evaluate('f => f.requestSubmit()')
        pg.wait_for_timeout(1200)
        print('after submit:', ' | '.join(t.strip()[:110] for t in f.evaluate("f => [...f.querySelectorAll('[role=status],.form-msg,.msg,.status,[aria-live],output')].map(e => e.innerText).filter(Boolean)") ))
        pg.screenshot(path=f'/home/claude/demo-kit/shots/{name}-form.png')
        pg.goto(base + admin, wait_until='networkidle'); pg.wait_for_timeout(800)
        print('admin text:', pg.inner_text('body')[:400].replace('\n', ' | '))
        pg.screenshot(path=f'/home/claude/demo-kit/shots/{name}-admin.png')
        print('errors:', errs[:8])
        b.close()
finally:
    srv.terminate()
