(()=>{
 const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 window.escapeHTML=escapeHTML;
 let comparisonKey='';
 window.renderTaskBreakdown=()=>{
  const d=results[currentResult];if(!d)return;
  const candidates=d.rows.map((r,i)=>({...r,index:i})).filter(r=>!r.ours);
  let selected=candidates.find(r=>r.name+'|'+r.protocol===comparisonKey)||candidates.find(r=>r.name==='EventVLA'&&Math.abs(r.mean-d.baseline)<.01)||candidates[0];
  comparisonKey=selected.name+'|'+selected.protocol;
  const sel=document.querySelector('#compare-method');sel.innerHTML=candidates.map(r=>`<option value="${r.index}" ${r.index===selected.index?'selected':''}>${escapeHTML(r.name+' · '+r.protocol)}</option>`).join('');
  document.querySelector('#task-breakdown-body').hidden=!details;
  document.querySelector('#table-toggle').innerHTML=(details?'Close detailed results':'Explore detailed results')+' <span>'+(details?'−':'＋')+'</span>';
  document.querySelector('#table-toggle').setAttribute('aria-expanded',details);
  document.querySelector('#board-title').textContent=d.name+' · success rate (%)';
  document.querySelectorAll('[data-results]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.results===currentResult));
  const ours=d.rows.find(r=>r.ours);document.querySelector('#board-head').innerHTML=`<tr><th>Task</th><th>S²Mem</th><th>${escapeHTML(selected.name)}</th><th>Difference</th></tr>`;
  document.querySelector('#board-body').innerHTML=d.tasks.map((t,i)=>{let delta=ours.tasks[i]-selected.tasks[i];return `<tr><th scope="row">${escapeHTML(t)}</th><td class="our-task-value">${ours.tasks[i].toFixed(1)}</td><td>${selected.tasks[i].toFixed(1)}</td><td class="${delta>=0?'positive':'negative'}">${delta>0?'+':''}${delta.toFixed(1)} pp</td></tr>`}).join('')+`<tr class="task-mean"><th>Unweighted task mean</th><td class="our-task-value">${ours.mean.toFixed(1)}</td><td>${selected.mean.toFixed(1)}</td><td>${ours.mean-selected.mean>0?'+':''}${(ours.mean-selected.mean).toFixed(1)} pp</td></tr>`;
  document.querySelector('#board-note').textContent=selected.protocol+'. '+d.note;
 };
 document.querySelector('#compare-method').onchange=e=>{const r=results[currentResult].rows[+e.target.value];comparisonKey=r.name+'|'+r.protocol;window.renderTaskBreakdown()};
 fetch('results-v5.json').then(r=>r.json()).then(d=>{if(!Object.keys(results).length)results=d;window.renderTaskBreakdown()});
 const labs=[
  {tag:'ACCESSIBILITY · WRITE TIMING',question:'Does waiting for the interaction help choose the evidence?',finding:'The candidate is scored when it leaves the recent window, after motion context has accumulated.',value:'90.0',unit:'%',detail:'45 / 50 successful episodes',protocol:'Cover Blocks with the same bank capacity and frozen policy. Arrival-time selection reaches 38/50; eviction-time selection reaches 45/50. The comparison tests write timing.',bars:[['Arrival-time',76],['Eviction-time',90]],tone:'#54b4cc',foot:'Task success (%) · same bank capacity'},
  {tag:'DECODABILITY · ADAPTATION',question:'Does the reader still recognize historical content?',finding:'Rank-16 LoRA preserves stronger identity readout than full fine-tuning under the manuscript probe protocol.',value:'93.0',unit:'%',detail:'LoRA identity probe · Full FT: 76.0%',protocol:'The layer-averaged identity probe in main-paper Table 6. These values are distinct from pooled and final-layer readout diagnostics in the supplement.',bars:[['Full fine-tuning',76],['LoRA-16',93]],tone:'#b99add',foot:'Layer-averaged identity accuracy (%)'},
  {tag:'BEHAVIORAL RELIANCE · HISTORY SWAP',question:'When only visual history changes, does the target change too?',finding:'The visual-only intervention holds current inputs and robot-state history fixed, then changes the historical visual evidence.',value:'92.0',unit:'%',detail:'46 / 50 correct target switches',protocol:'Visual-only paired history intervention from main-paper Table 7. Correct target-switch counts use 50 pairs as the denominator. The diagram illustrates the intervention; the rate is the reported experiment.',tone:'#db9cc9'}
 ];let currentLab=0,swap=0;
 function plotBars(d){return `<div class="lab-chart-title">${d.foot}</div><div class="lab-bars">${d.bars.map(([n,v],i)=>`<div class="lab-bar-row"><div class="bar-row-label"><span>${n}</span><strong>${v.toFixed(1)}%</strong></div><div class="lab-bar-track"><i class="${i?'tested':'reference'}" style="--target:${v}%"></i></div></div>`).join('')}</div><div class="lab-axis"><span>0</span><span>25</span><span>50</span><span>75</span><span>100%</span></div>`}
 function swapGraphic(){return `<div class="swap-conditions">Current observation · state history · instruction fixed</div><div class="swap-test" data-history="${swap}"><div class="history-pair"><div class="history-token ${swap===0?'selected':''}"><i></i><i></i><i></i><b>History A</b></div><div class="history-token history-b ${swap===1?'selected':''}"><i></i><i></i><i></i><b>History B</b></div></div><div class="swap-path"><i></i></div><div class="target-output"><span>Selected target</span><b>Target ${swap?'B':'A'}</b></div></div><button id="switch-history" class="switch-history">Switch visual history</button>`}
 function drawLab(){
  const motion=document.querySelector('#motion-details'); motion.hidden=currentLab!==0; if(motion.hidden)motion.open=false;
  const d=labs[currentLab],panel=document.querySelector('#lab-panel');panel.style.setProperty('--lab-tone',d.tone);document.querySelector('#lab-kicker').textContent=d.tag;document.querySelector('#lab-question').textContent=d.question;document.querySelector('#lab-finding').textContent=d.finding;document.querySelector('#lab-metric').innerHTML=`<strong>${d.value}<small>${d.unit}</small></strong><span>${d.detail}</span>`;document.querySelector('#lab-protocol-text').textContent=d.protocol;document.querySelector('#lab-viz').innerHTML=d.bars?plotBars(d):swapGraphic();
  document.querySelectorAll('[data-lab]').forEach((b,i)=>{b.setAttribute('aria-selected',i===currentLab);b.tabIndex=i===currentLab?0:-1});
  panel.animate([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:340,easing:'cubic-bezier(.22,.61,.36,1)'});
  document.querySelectorAll('.lab-bar-track i').forEach((el,i)=>el.animate([{width:'0%'},{width:el.style.getPropertyValue('--target')}],{duration:900,delay:i*120,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'}));
  const sw=document.querySelector('#switch-history');if(sw)sw.onclick=()=>{swap=1-swap;drawLab()};
 }
 document.querySelectorAll('[data-lab]').forEach(b=>b.onclick=()=>{currentLab=+b.dataset.lab;drawLab()});document.querySelector('#lab-replay').onclick=drawLab;drawLab();
 let labSeen=false;new IntersectionObserver(es=>{if(es[0].isIntersecting&&!labSeen){labSeen=true;drawLab()}},{threshold:.3}).observe(document.querySelector('#lab-panel'));

})();
