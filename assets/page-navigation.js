(() => {
  const routes = {
    services:'/services', process:'/services',
    'service-voice':'/services', 'service-software':'/services', 'service-leads':'/services',
    'service-analytics':'/services', 'service-brand':'/services', 'service-workflows':'/services',
    work:'/work', pricing:'/', contact:'/', 'how-it-works':'/',
    'system-film':'/see-it-work', 'owner-dashboard':'/see-it-work', deskPanel:'/see-it-work',
    'start-here':'/see-it-work', 'automation-flow':'/see-it-work', 'app-workbench':'/see-it-work',
    'software-in-use':'/see-it-work', approach:'/see-it-work', 'assistant-demo':'/see-it-work',
    'explore-more':'/see-it-work'
  };
  function destination(hash) {
    let id; try { id=decodeURIComponent(hash.slice(1)); } catch { return; }
    if (!id || document.getElementById(id) || !routes[id]) return;
    return routes[id]+hash;
  }
  function updateLinks() {
    document.querySelectorAll('a[href^="#"]').forEach(link => {
      const next=destination(link.getAttribute('href'));
      if(next) link.setAttribute('href',next);
    });
  }
  updateLinks();
  new MutationObserver(updateLinks).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#"]');
    if(link){const next=destination(link.getAttribute('href'));if(next)link.setAttribute('href',next);}
  },true);
  function followLegacyHash(){const next=destination(location.hash);if(next)location.replace(next);}
  window.addEventListener('hashchange',followLegacyHash);
  followLegacyHash();
})();
