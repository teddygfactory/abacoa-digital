(() => {
  // Optional profiles. Leave the last field empty until the address is confirmed.
  const profiles = [
    ['Instagram', 'instagram.com', ''],
    ['Facebook', 'facebook.com', ''],
    ['LinkedIn', 'linkedin.com', '']
  ];
  const footer = document.querySelector('footer .footer-meta');
  if (footer) for (const [label, domain, address] of profiles) {
    if (!address) continue;
    let url;
    try { url = new URL(address); } catch { continue; }
    if (url.protocol !== 'https:' || url.host.replace(/^www\./, '') !== domain ||
        url.username || url.password || url.pathname === '/' || url.search) continue;
    const link = document.createElement('a');
    link.href = url.href;
    link.textContent = label;
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    footer.appendChild(link);
  }

  const routes = {
    services:'/services', process:'/services',
    'service-voice':'/services', 'service-software':'/services', 'service-leads':'/services',
    'service-analytics':'/services', 'service-brand':'/services', 'service-workflows':'/services',
    work:'/work', pricing:'/', contact:'/', 'how-it-works':'/',
    'system-film':'/see-it-work', 'owner-dashboard':'/see-it-work', 'connected-tools':'/see-it-work',
    'start-here':'/see-it-work', 'automation-flow':'/see-it-work', 'app-workbench':'/see-it-work',
    'software-in-use':'/see-it-work', approach:'/see-it-work', 'assistant-demo':'/see-it-work',
    'demo-index':'/see-it-work'
  };
  function destination(hash) {
    let id; try { id=decodeURIComponent(hash.slice(1)); } catch { return; }
    if (!id || document.getElementById(id)) return;
    // Old bookmarks must land on an existing section, including on the demo page itself.
    if (id === 'deskPanel') return '/see-it-work#owner-dashboard';
    if (id === 'explore-more') return '/see-it-work#demo-index';
    if (Object.hasOwn(routes, id)) return routes[id] + hash;
  }
  const localLink = 'a[href^="#"]';
  function updateLink(link) {
    const next = destination(link.getAttribute('href'));
    if (next) link.setAttribute('href', next);
  }
  document.querySelectorAll(localLink).forEach(updateLink);
  // Typing, animation and the dashboards change text frequently. Inspect only new links.
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches(localLink)) updateLink(node);
        if (node.childElementCount) node.querySelectorAll(localLink).forEach(updateLink);
      }
    }
  }).observe(document.body, { childList:true, subtree:true });
  document.addEventListener('click',event=>{
    const link = event.target.closest(localLink);
    if (link) updateLink(link);
  },true);
  function followLegacyHash(){const next=destination(location.hash);if(next)location.replace(next);}
  window.addEventListener('hashchange',followLegacyHash);
  followLegacyHash();
})();
