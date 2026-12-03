(()=>{
 let benchmark='robotwin',data=null;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function draw(){
  if(!data)return;currentResult=benchmark;renderResults();const d=data[benchmark],rows=[...d.rows].sort((a,b)=>b.mean-a.mean);const box=document.querySelector('#all-benchmark-boards');
  const section=box.closest('#results');section.dataset.benchmark=benchmark;
  box.innerHTML=`<div class="rank-spotlight"><p class="eyebrow">S²MEM · ${esc(d.name)}</p><strong>${d.ours.toFixed(1)}<small>%</small></strong><span>mean task success</span><div class="rank-gain">+${d.gain.toFixed(1)} <small>percentage points</small></div><p>over EventVLA</p><div class="rank-reference" aria-label="Mean success comparison"><div><span>EventVLA</span><b>${d.baseline.toFixed(1)}%</b><i style="--value:${d.baseline}%"></i></div><div><span>S²Mem</span><b>${d.ours.toFixed(1)}%</b><i style="--value:${d.ours}%"></i></div></div><button class="rank-detail" data-rank-detail>Explore per-task results</button></div><div class="rank-comparison"><div class="rank-column-head"><span>Method · manuscript protocol</span><span>Mean success (%)</span></div><ol class="rank-list">${rows.map((r,i)=>`<li class="${r.ours?'is-ours':r.name==='EventVLA'&&!/reproduced/i.test(r.protocol)?'is-reference':''}" style="--delay:${i*45}ms"><span class="rank-position">${i+1}</span><div class="rank-method"><strong>${esc(r.name)}</strong><span>${esc(r.protocol)}</span></div><div class="rank-track"><i style="--score:${r.mean}%"></i></div><b class="rank-value">${r.mean.toFixed(1)}<small>%</small></b></li>`).join('')}</ol><p class="rank-note">${esc(d.note)}</p></div>`;
 document.querySelectorAll('[data-leaderboard]').forEach(b=>b.setAttribute('aria-selected',b.dataset.leaderboard===benchmark));
  box.querySelector('[data-rank-detail]').onclick=()=>{currentResult=benchmark;details=true;renderResults();document.querySelector('.task-breakdown').scrollIntoView({behavior:'smooth',block:'start'})};
  animateBars();
 }
  function animateBars(){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  document.querySelectorAll('.rank-track i').forEach((el,i)=>el.animate([{width:'0%'},{width:el.style.getPropertyValue('--score')}],{duration:1000,delay:i*40,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'}));
 }
 const seen=new Set();new IntersectionObserver(es=>{if(es[0].isIntersecting&&!seen.has(benchmark)){seen.add(benchmark);animateBars()}},{threshold:.15}).observe(document.querySelector('#all-benchmark-boards'));
 document.querySelectorAll('[data-leaderboard]').forEach(b=>b.onclick=()=>{benchmark=b.dataset.leaderboard;draw()});
 document.querySelectorAll('[data-benchmark-jump]').forEach(b=>b.onclick=()=>{benchmark=b.dataset.benchmarkJump;draw()});
 fetch('results-v5.json').then(r=>r.json()).then(r=>{data=r;draw()});
 const gallery=document.querySelector('#gallery-panel'),screen=document.querySelector('.recording-screen'),player=document.querySelector('#recording-player'),speed=document.querySelector('#playback-speed');
 screen.dataset.framing='workspace';
 document.querySelectorAll('[data-framing]').forEach(b=>b.onclick=()=>{screen.dataset.framing=b.dataset.framing;document.querySelectorAll('[data-framing]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
 speed.onchange=()=>{player.dataset.presentationRate=speed.value;player.defaultPlaybackRate=+speed.value;player.playbackRate=+speed.value;document.querySelector('#recording-kind').textContent=speed.value+'× playback'};
 // Preserve the user's speed even after returning from a background tab.
 player.addEventListener('play',()=>{player.playbackRate=+(player.dataset.presentationRate||1)});
})();
