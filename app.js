// What the home-screen version adds: works offline, stays awake while you drive, sound even with the silent switch on, and tells you how to add it.
const quiet = p => { if (p && p.catch) p.catch(() => {}); };
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iOS */ }
const own = matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone === true;
let lock = null; const awake = async () => { if (lock || document.hidden || !navigator.wakeLock) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; } };
addEventListener('pointerup', awake, { passive: true });
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
if ('serviceWorker' in navigator) addEventListener('load', () => quiet(navigator.serviceWorker.register('sw.js')));
const seen = () => { try { return localStorage.getItem('patrol.a2h') === '1'; } catch { return false; } };
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (ios && !own && !seen()) {
  const p = document.createElement('p'), s = document.createElement('span'), b = document.createElement('button'); p.id = 'a2h'; b.textContent = 'فهمت';
  s.textContent = 'عشان تلعب بشاشة كاملة: اضغط زر المشاركة، وبعدها «إضافة إلى الشاشة الرئيسية».';
  b.onclick = () => { p.remove(); try { localStorage.setItem('patrol.a2h', '1'); } catch { /* private tab */ } }; p.append(s, b); document.getElementById('menu').prepend(p);
}
