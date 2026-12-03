/* v6: visible playback, a continuous problem-to-method story, all benchmark boards. */
(()=>{
 const players = [
   [document.querySelector('#hero-preview'), document.querySelector('#hero-toggle'), 'film'],
   [document.querySelector('#wall-video'), document.querySelector('#wall-toggle'), 'montage']
 ];
 const state = new Map();
 function sync(video, entry) {
   const active = entry.inView && !document.hidden && !document.querySelector('dialog[open]');
   if (active && entry.wanted && !video.ended) {
     video.play().catch(() => {});
   } else if (!active && !video.paused) {
     entry.autoPauses++;
     video.pause();
   }
 }

 const observer = new IntersectionObserver(entries => {
   for (const {target: video, isIntersecting} of entries) {
     const entry = state.get(video);
     entry.inView = isIntersecting;
     sync(video, entry);
   }
 }, {threshold: .12});

 for (const [video, button, label] of players) {
   const entry = {inView: false, wanted: !reduceMotion, autoPauses: 0};
   state.set(video, entry);
   const updateButton = () => {
     const name = (video.paused ? 'Play ' : 'Pause ') + label;
     button.textContent = name;
     button.setAttribute('aria-label', name);
   };
   video.addEventListener('play', () => { entry.wanted = true; updateButton(); });
   video.addEventListener('pause', () => {
     if (entry.autoPauses) entry.autoPauses--;
     else if (entry.inView && !document.hidden && !document.querySelector('dialog[open]')) entry.wanted = false;
     updateButton();
   });
   video.addEventListener('ended', updateButton);
   button.addEventListener('click', () => {
     if (video.paused) video.play().catch(() => {});
     else video.pause();
   });
   observer.observe(video);
   updateButton();
 }
 document.addEventListener('visibilitychange', () => state.forEach((entry, video) => sync(video, entry)));
 document.querySelector('#film-dialog').addEventListener('close', () => state.forEach((entry, video) => sync(video, entry)));
 document.querySelectorAll('[data-method-jump]').forEach(b=>b.onclick=()=>showMechanism(+b.dataset.methodJump));
 // Enter each issue in sequence; no transparent cover rectangles.
 const narrative=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)e.target.classList.add('narrative-active')}),{threshold:.18});document.querySelectorAll('.dual-card,.bottleneck-chain,.mechanism-scene').forEach(e=>narrative.observe(e));
})();
