// public/js/demo-mode.js
// Makes the site fully clickable with no backend, for free static demos.
// Only runs when window.SITE_MODE === 'demo' (see config.js). In live mode
// this file does nothing and the real server handles every request.
//
// How it works: it answers the site's own /api/* and /admin/api/* calls in
// the browser. Quote requests and applications a prospect submits show up in
// the demo dashboard at /admin (kept in that browser tab only, never sent
// anywhere), next to a handful of sample leads.
(function () {
  if (window.SITE_MODE !== 'demo') return;

  const KEY = 'demo-data-v1';
  const pad = (n) => String(n).padStart(2, '0');
  // Same text format SQLite uses for created_at ("YYYY-MM-DD HH:MM:SS", UTC).
  const stamp = (hoursAgo) => {
    const d = new Date(Date.now() - hoursAgo * 3600 * 1000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  };

  // Sample data: edit these to fit each new client's trade.
  function seed() {
    return {
      nextId: 100,
      leads: [
        { id: 6, created_at: stamp(2), name: 'Sarah Michaud', phone: '(207) 555-0142', email: 'sarah.m@example.com', address: '14 Ferry Rd, Saco', service: 'mowing', property_size: 'small', message: 'Weekly mowing starting in May. Corner lot.', status: 'new' },
        { id: 5, created_at: stamp(20), name: 'Dave Pelletier', phone: '(207) 555-0187', email: '', address: '88 Buxton Rd, Saco', service: 'hardscape', property_size: 'medium', message: 'Looking for a quote on a paver patio, roughly 16x20.', status: 'new' },
        { id: 4, created_at: stamp(46), name: 'Linda Ouellette', phone: '(207) 555-0119', email: 'linda.o@example.com', address: '3 Bay View Dr, Biddeford', service: 'seasonal-cleanup', property_size: 'medium', message: 'Fall cleanup and leaf removal.', status: 'contacted' },
        { id: 3, created_at: stamp(80), name: 'Mike Thibodeau', phone: '(207) 555-0173', email: '', address: '221 Main St, Old Orchard Beach', service: 'snow-removal', property_size: 'small', message: 'Seasonal plow contract for a long driveway.', status: 'scheduled' },
        { id: 2, created_at: stamp(130), name: 'Karen Dubois', phone: '(207) 555-0156', email: 'kdubois@example.com', address: '57 Flag Pond Rd, Saco', service: 'pruning', property_size: 'medium', message: 'Overgrown hedges along the front.', status: 'closed' },
        { id: 1, created_at: stamp(200), name: 'Tom Gagnon', phone: '(207) 555-0108', email: '', address: '9 Pine St, Scarborough', service: 'mowing', property_size: 'small', message: '', status: 'closed' },
      ],
      applications: [
        { id: 2, created_at: stamp(30), name: 'Jake Morin', phone: '(207) 555-0164', email: 'jake.morin@example.com', town: 'Biddeford', position: 'lawn-crew', experience: '1-3', drivers_license: 'yes', start_date: 'April 1', about: 'Two seasons on a mowing crew. Reliable, have my own ride.', status: 'new' },
        { id: 1, created_at: stamp(150), name: 'Ryan Cote', phone: '(207) 555-0131', email: '', town: 'Saco', position: 'snow-plow-driver', experience: '3-plus', drivers_license: 'yes', start_date: 'Right away', about: 'Plowed commercial lots for 4 winters.', status: 'interview' },
      ],
    };
  }

  // Storage can be unavailable (private mode, some embeds): fall back to memory.
  let data;
  try { data = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { data = null; }
  if (!data) data = seed();
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* memory only */ } };

  const json = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json' },
  }));
  const bodyOf = (init) => { try { return JSON.parse((init && init.body) || '{}'); } catch (e) { return {}; } };
  const blank = (v) => typeof v !== 'string' || v.trim() === '';
  const digits = (v) => String(v || '').replace(/\D/g, '').length;

  function route(method, path, query, init) {
    // ---- Public forms ----
    if (method === 'POST' && path === '/api/quote') {
      const b = bodyOf(init);
      if (!blank(b.company_website)) return json({ ok: true });
      if (blank(b.name)) return json({ ok: false, error: 'Please enter your name.' }, 400);
      if (digits(b.phone) < 7) return json({ ok: false, error: 'Please enter a valid phone number.' }, 400);
      data.leads.unshift({
        id: data.nextId++, created_at: stamp(0), name: b.name.trim(), phone: b.phone.trim(),
        email: b.email || '', address: b.address || '', service: b.service || '',
        property_size: b.property_size || '', message: b.message || '', status: 'new',
      });
      save();
      return json({ ok: true, message: 'Thanks! We\u2019ll be in touch shortly.' }, 201);
    }
    if (method === 'POST' && path === '/api/apply') {
      const b = bodyOf(init);
      if (!blank(b.company_website)) return json({ ok: true });
      if (blank(b.name)) return json({ ok: false, error: 'Please enter your name.' }, 400);
      if (digits(b.phone) < 7) return json({ ok: false, error: 'Please enter a valid phone number.' }, 400);
      data.applications.unshift({
        id: data.nextId++, created_at: stamp(0), name: b.name.trim(), phone: b.phone.trim(),
        email: b.email || '', town: b.town || '', position: b.position || '', experience: b.experience || '',
        drivers_license: b.drivers_license || '', start_date: b.start_date || '', about: b.about || '', status: 'new',
      });
      save();
      return json({ ok: true, message: 'Thanks for applying! We\u2019ll be in touch soon.' }, 201);
    }

    // ---- Demo admin dashboard ----
    if (method === 'GET' && path === '/admin/api/stats') {
      const weekAgo = stamp(24 * 7);
      return json({ ok: true, stats: {
        total: data.leads.length,
        new: data.leads.filter((l) => l.status === 'new').length,
        thisWeek: data.leads.filter((l) => l.created_at >= weekAgo).length,
        newApplications: data.applications.filter((a) => a.status === 'new').length,
      } });
    }
    if (method === 'GET' && path === '/admin/api/leads') {
      const s = query.get('status');
      return json({ ok: true, leads: s ? data.leads.filter((l) => l.status === s) : data.leads });
    }
    if (method === 'GET' && path === '/admin/api/applications') {
      return json({ ok: true, applications: data.applications });
    }
    let m = path.match(/^\/admin\/api\/(leads|applications)\/(\d+)$/);
    if (m) {
      const list = data[m[1]];
      const i = list.findIndex((x) => String(x.id) === m[2]);
      if (i < 0) return json({ ok: false, error: 'Not found.' }, 404);
      if (method === 'PATCH') { list[i].status = bodyOf(init).status || list[i].status; save(); return json({ ok: true }); }
      if (method === 'DELETE') { list.splice(i, 1); save(); return json({ ok: true }); }
    }
    return null;
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (url.origin === location.origin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin/api/'))) {
      const method = ((init && init.method) || 'GET').toUpperCase();
      const answer = route(method, url.pathname, url.searchParams, init);
      if (answer) return answer;
      return json({ ok: false, error: 'Not available in the demo.' }, 404);
    }
    return realFetch(input, init);
  };

  // Demo dashboard extras: a banner, and CSV export built in the browser.
  if (location.pathname.startsWith('/admin')) {
    document.addEventListener('DOMContentLoaded', () => {
      const bar = document.createElement('div');
      bar.textContent = 'Demo dashboard \u2014 sample leads. Submit the quote form on the site and it shows up here.';
      bar.style.cssText = 'background:#9C3B1E;color:#fff;text-align:center;padding:8px 12px;font:600 0.85rem -apple-system,Segoe UI,sans-serif;';
      document.body.prepend(bar);

      const exportLink = document.querySelector('a.export');
      if (exportLink) exportLink.addEventListener('click', (e) => {
        e.preventDefault();
        const cols = ['id', 'created_at', 'name', 'phone', 'email', 'address', 'service', 'property_size', 'message', 'status'];
        const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
        const csv = [cols.join(',')].concat(data.leads.map((l) => cols.map((c) => esc(l[c])).join(','))).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = 'demo-leads.csv';
        a.click();
      });
    });
  }
})();
