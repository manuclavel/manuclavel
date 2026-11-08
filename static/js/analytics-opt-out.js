(() => {
  'use strict';
  const name = 'manuclavel_analytics_optout';
  const domain = location.hostname === 'manuclavel.com' || location.hostname.endsWith('.manuclavel.com')
    ? '; Domain=manuclavel.com' : '';
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  const attributes = `; Path=/; SameSite=Lax${domain}${secure}`;
  const status = document.getElementById('status');
  const include = document.getElementById('include');
  document.cookie = `${name}=1; Max-Age=34560000${attributes}`;
  const enabled = document.cookie.split(';').some(value => value.trim() === `${name}=1`);
  status.textContent = enabled
    ? 'This browser is excluded from audience analytics. You can browse the website normally.'
    : 'The preference could not be saved. Allow cookies for this site, then reload this page.';
  include.hidden = !enabled;
  include.addEventListener('click', () => {
    document.cookie = `${name}=; Max-Age=0${attributes}`;
    status.textContent = 'This browser will be included again when you return to the website.';
    include.hidden = true;
  });
})();
