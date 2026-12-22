# Static demo kit

Turns any Real Easy Sites backend site into a free static pitch demo:
the full site plus a dashboard full of sample leads, no server needed.

1. `npm ci` in the site's repo.
2. Write `sites/<name>.json`: repo path, admin login page, dashboard pages,
   the dashboard's data URLs (`admin_gets`), and sample leads (`seed`) sent to
   the site's real form endpoints. Copy an existing one as a starting point.
3. `python3 -I snapshot.py sites/<name>.json` builds `<repo>/demo/`.
4. `python3 -I check.py <repo>/demo 8800 '#formId'` tests the form and dashboard.
5. Commit `demo/` on a `static-demo` branch and create a Render **Static Site**:
   branch `static-demo`, build command `echo "static demo"`, publish directory `demo`.
   Then move it into the **Pitch Demos (Free)** environment of the Real Easy Sites
   project on Render (Move existing services).

When the client pays: deploy `main` as a Web Service on Starter with a disk,
and suspend the static demo.
