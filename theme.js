// Digital Health Pulse shared script. Loaded in <head> on every page.

// 1. Theme: light by default; dark only if the visitor chose it.
(function(){
  try { if (localStorage.getItem('dhpTheme') === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); } catch(e) {}
})();

// 2. First visit of the session: play the entrance (rules draw, text settles).
(function(){
  try {
    if (!sessionStorage.getItem('dhpIntroSeen')) {
      document.documentElement.classList.add('js-intro');
      sessionStorage.setItem('dhpIntroSeen', '1');
    }
  } catch(e) {}
})();

function dhpIsDark(){ return document.documentElement.getAttribute('data-theme') === 'dark'; }
function dhpSyncThemeBtn(){
  var b = document.getElementById('theme-btn');
  if (b) b.textContent = dhpIsDark() ? 'Light mode' : 'Dark mode';
}
function toggleTheme(){
  var next = dhpIsDark() ? 'light' : 'dark';
  if (next === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  try { localStorage.setItem('dhpTheme', next); } catch(e) {}
  dhpSyncThemeBtn();
}

document.addEventListener('DOMContentLoaded', function(){
  dhpSyncThemeBtn();
  // On pages without the volume picker, show the latest volume as a link back to the tracker.
  var link = document.getElementById('vol-link');
  if (link) {
    fetch('companies.json').then(function(r){ return r.json(); }).then(function(d){
      var v = (d.meta && d.meta.volumes) || []; var l = v[v.length - 1];
      if (l) link.textContent = 'Vol. ' + l.number + ', ' + l.label;
    }).catch(function(){});
  }
});

// Source links: wraps the numbers listed in companies.json ("sources") in a dotted underline
// that opens the page the number came from. Each number is linked once per block of text.
function dhpEsc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function dhpCite(text, sources){
  text = String(text || '');
  var list = [];
  (sources || []).forEach(function(s){ if (/^https:\/\//.test(s.url)) s.numbers.forEach(function(n){ list.push([n, s.url]); }); });
  var hits = [];
  list.sort(function(a, b){ return b[0].length - a[0].length; }).forEach(function(p){
    var at = -1;
    while ((at = text.indexOf(p[0], at + 1)) > -1) {
      var end = at + p[0].length;
      if (/\d/.test(text.charAt(end)) || /[\d$.,]/.test(text.charAt(at - 1)) || hits.some(function(h){ return at < h.end && end > h.at; })) continue;
      hits.push({ at: at, end: end, url: p[1] }); break;
    }
  });
  hits.sort(function(a, b){ return a.at - b.at; });
  var out = '', pos = 0;
  hits.forEach(function(h){
    var site = h.url.split('/')[2].replace(/^www\./, '');
    out += dhpEsc(text.slice(pos, h.at)) + '<a class="src" href="' + dhpEsc(h.url) + '" target="_blank" rel="noopener" title="Source: ' + dhpEsc(site) + '">' + dhpEsc(text.slice(h.at, h.end)) + '</a>';
    pos = h.end;
  });
  return out + dhpEsc(text.slice(pos));
}
