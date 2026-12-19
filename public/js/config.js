// public/js/config.js
// Site mode switch.
//
// "demo" = static site (no backend). Forms show a success message and the
//          /admin dashboard runs on sample leads, so a prospect can try
//          everything for free. Submissions are kept in that browser tab only.
// "live" = real backend. When the site runs on server.js (a paying client),
//          the server answers this file with "live" automatically, so you
//          never have to edit it by hand.
window.SITE_MODE = 'demo';
