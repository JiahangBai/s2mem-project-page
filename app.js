'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escapeHTML = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let gallery=[], simulations=[], results={}, currentSuite='robotwin', currentTask='', currentPlatform='', selected=null, details=false, currentResult='robotwin';
const taskOrder=['Press Button X Times','Reveal Blocks by Color','Find Hidden Target','Press Button Hard','Rearrange Blocks','Press Button X Times · OOD','Reveal Blocks by Color · OOD'];
const shorts={'Press Button X Times':'Button counting','Reveal Blocks by Color':'Reveal by color','Find Hidden Target':'Hidden target','Press Button Hard':'Button counting · Hard','Rearrange Blocks':'Rearrange blocks','Press Button X Times · OOD':'Buttons · OOD','Reveal Blocks by Color · OOD':'Cups · OOD'};
const player=$('#recording-player');
const fullViewTasks = new Set(['Find Hidden Target','Rearrange Blocks','Reveal Blocks by Color','Reveal Blocks by Color · OOD']);
let recordingObserver;
function setVideo(video,record){
  recordingObserver?.disconnect();
  const rate = Number(document.querySelector('#playback-speed')?.value || 1);
  video.dataset.presentationRate = rate;
  const loadRecording = () => {video.pause();video.removeAttribute('src');video.poster=record.poster?record.poster+'?v=11.1':'';video.src=record.video+(record.task.includes('Button')?'?v=button-review-1':fullViewTasks.has(record.task)&&record.source_type==='paced-demonstration'?'?v=event-review-3':'?v=11.1');video.load();video.muted=true;const rate=+(document.querySelector('#playback-speed')?.value||1);video.dataset.presentationRate=rate;video.defaultPlaybackRate=rate;video.playbackRate=rate;video.setAttribute('autoplay','');video.addEventListener('canplay',()=>{const r=video.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)video.play().catch(()=>{})},{once:true});};
  recordingObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      recordingObserver.disconnect();
      loadRecording();
    }
  }, {rootMargin: '180px'});
  recordingObserver.observe(video);
}

function suiteRecords(){return currentSuite==='real'?gallery:simulations.filter(r=>r.suite===currentSuite);}
function configRecords(){return suiteRecords().filter(r=>r.task===currentTask&&(!currentPlatform||r.platform===currentPlatform));}
function chooseSuite(suite){currentSuite=suite;document.querySelector('#gallery-panel').dataset.real=suite==='real';$$('[data-suite]').forEach(b=>{const active=b.dataset.suite===suite;b.setAttribute('aria-selected',active);b.tabIndex=active?0:-1});$('#gallery-panel').setAttribute('aria-labelledby','tab-'+suite);const records=suiteRecords();const names=currentSuite==='real'?taskOrder.filter(t=>records.some(r=>r.task===t)):[...new Set(records.map(r=>r.task))];$('#task-strip').innerHTML=names.map(task=>`<button data-task="${escapeHTML(task)}" aria-pressed="false">${escapeHTML(shorts[task]||task)}</button>`).join('');if(names.length&&window.showEpisodeOverview)window.showEpisodeOverview();else if(names.length)chooseTask(names[0]);else{$('#recording-title').textContent='Recordings are being prepared';$('#recording-setting').textContent='Please check back shortly.'} }
function chooseTask(task, preferredPlatform){window.closeEpisodeOverview?.();currentTask=task;const recs=suiteRecords().filter(r=>r.task===task);const platforms=[...new Set(recs.map(r=>r.platform))];currentPlatform=platforms.includes(preferredPlatform)?preferredPlatform:((platforms.includes('DOS W1'))?'DOS W1':platforms.includes(currentPlatform)?currentPlatform:platforms[0]);$$('[data-task]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.task===task));$('#platform-switch').innerHTML=platforms.length>1?platforms.map(p=>`<button data-platform="${escapeHTML(p)}" aria-pressed="${p===currentPlatform}">${escapeHTML(p)}</button>`).join(''):'';renderConfigs();}
function renderConfigs(){const recs=configRecords();$('#config-count').textContent=recs.length+(recs.length===1?' recording':' recordings');const isMatrix=currentTask==='Press Button Hard';$('#config-grid').classList.toggle('is-matrix',isMatrix);$('#config-help').textContent=isMatrix?'Left button × middle button · 1–5 presses each':currentTask.includes('OOD')?'Choose a recorded object / instruction setting.':'Choose an instruction and configuration.';$('#config-grid').innerHTML=recs.map((r,i)=>`<button data-config="${i}" aria-pressed="false" title="${escapeHTML(r.label)}">${escapeHTML(isMatrix?r.label.replace('Left ','').replace(' · Middle ',' × '):r.label)}</button>`).join('');if(recs.length)chooseRecord(0);}
function chooseRecord(index){const recs=configRecords();const r=recs[index];if(!r)return;selected=r;applyRecordingFraming(r);$('#copy-recording').disabled=false;$('#copy-recording-status').textContent='';setVideo(player,r);$('#video-fallback').hidden=true;$$('[data-config]').forEach((b,i)=>b.setAttribute('aria-pressed',i===index));$('#recording-suite').textContent=currentSuite==='real'?'Real-world recording':currentSuite==='rmbench'?'RMBench':'RoboTwin-MeM';$('#recording-platform').textContent=r.platform||'';$('#recording-title').textContent=r.task;$('#recording-setting').textContent=r.label;$('#recording-kind').textContent=player.dataset.presentationRate+'× playback';$('#recording-note').textContent=recordingNote(r);$('#config-details').innerHTML=`<b>${escapeHTML(r.platform||'Simulator')}</b>${currentSuite==='real'?'Front camera · RGB':'Full task recording'}`;$('#gallery-summary').textContent=currentSuite==='real'?`${gallery.length} recordings across seven task groups · ${gallery.filter(x=>!x.task.includes('OOD')).length} regular configurations + ${gallery.filter(x=>x.task.includes('OOD')).length} OOD recordings`:`${new Set(suiteRecords().map(r=>r.task)).size} tasks · ${suiteRecords().length} selected recordings`;}
$$('[data-suite]').forEach(b=>b.onclick=()=>chooseSuite(b.dataset.suite));$('#task-strip').onclick=e=>{const b=e.target.closest('[data-task]');if(b)chooseTask(b.dataset.task)};$('#platform-switch').onclick=e=>{const b=e.target.closest('[data-platform]');if(!b)return;currentPlatform=b.dataset.platform;$$('[data-platform]').forEach(x=>x.setAttribute('aria-pressed',x===b));renderConfigs()};$('#config-grid').onclick=e=>{const b=e.target.closest('[data-config]');if(b)chooseRecord(+b.dataset.config)};$('#next-recording').onclick=()=>{const recs=configRecords();if(recs.length)chooseRecord((recs.indexOf(selected)+1)%recs.length)};player.addEventListener('error',()=>$('#video-fallback').hidden=false);$('#retry-video').onclick=()=>{player.load();player.play().catch(()=>{});$('#video-fallback').hidden=true};
function renderResults(){if(window.renderTaskBreakdown)return window.renderTaskBreakdown();const d=results[currentResult];if(!d||!$('#mean-bars'))return;document.documentElement.style.setProperty('--result-tone',d.tone);document.documentElement.style.setProperty('--result-tint',d.tint);$$('[data-results]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.results===currentResult));$('#mean-bars').innerHTML=[['EventVLA',d.baseline,false],['S²Mem',d.ours,true]].map(([n,v,o])=>`<div class="mean-row ${o?'ours':''}"><span>${n}</span><div class="mean-track"><i style="--w:${v}%"></i></div><strong>${v.toFixed(1)}%</strong></div>`).join('');$('#gain-number').innerHTML='+'+d.gain.toFixed(1)+'<small>pp</small>';$('#gain-detail').textContent=`${d.ours.toFixed(1)}% mean task success on ${d.name}.`;$('#gain-label').textContent=currentResult==='rmbench'?'vs. EventVLA (VA only)':'vs. EventVLA';$('#board-title').textContent=d.name+' comparison';$('#board-head').innerHTML=`<tr><th>Rank</th><th>Method</th>${d.tasks.map(t=>`<th class="detail-col" ${details?'':'hidden'}>${escapeHTML(t)}</th>`).join('')}<th style="text-align:right">Mean (%)</th></tr>`;$('#board-body').innerHTML=d.rows.map((m,i)=>`<tr ${m.ours?'class="ours"':''}><td><span class="rank">${String(i+1).padStart(2,'0')}</span></td><th scope="row">${escapeHTML(m.name)}<span class="table-sub">${escapeHTML(m.protocol)}</span></th>${m.tasks.map(v=>`<td class="detail-col" ${details?'':'hidden'}>${v.toFixed(1)}</td>`).join('')}<td class="score">${m.mean.toFixed(1)}</td></tr>`).join('');$('#board-note').textContent=d.note;$('#table-toggle').innerHTML=(details?'Hide per-task results':'Show per-task results')+' <span>'+(details?'−':'＋')+'</span>';$('#table-toggle').setAttribute('aria-expanded',details);}
$$('[data-results]').forEach(b=>b.onclick=()=>{currentResult=b.dataset.results;renderResults()});$('#table-toggle').onclick=()=>{details=!details;renderResults()};
const mechanisms=[{tag:'MULTI-SCALE EVENT MEMORY',title:'Keep the decisive frame.',desc:'The visual–motion selector scores a candidate when it leaves the recent window. Motion observed after the frame helps identify the interaction; selected events remain in a bounded keyframe bank.',facts:[['16','bank slots'],['31 + 1','offset / no event']],html:`<div class="memory-flow"><div class="memory-windows"><span>Recent window</span><div class="motion-frames"><i></i><i></i><i></i></div></div><div class="flow-dots"><i></i><i></i><i></i></div><div class="memory-selector">Visual + motion selector</div><div class="bank-animation"><div class="bank-grid">${Array.from({length:16},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div><span>Keyframe bank</span></div></div>`},{tag:'REPRESENTATION-PRESERVING ADAPTATION',title:'Preserve historical readout.',desc:'Most action supervision is about what is visible now. Rank-16 LoRA limits how much fine-tuning changes the pretrained VLM, preserving its ability to read historical evidence while the action expert learns control.',facts:[['16','LoRA rank'],['93.0%','identity probe']],html:`<div class="reader-animation"><div class="reader-stack">Original VLM · frozen<b>Low-rank updates</b><div class="reader-layers">${Array.from({length:8},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div></div><div class="reader-action"><span>Layer-wise prefix KV</span><strong>Action expert</strong><span>Fully trainable</span></div></div>`},{tag:'MASKED PAST-EVENT RECONSTRUCTION',title:'Learn from the past event.',desc:'Routine actions rarely teach a query what to remember. MPE directly supervises queries with the frozen DINOv2 features of a past interaction. The target slot is masked, other context remains accessible, and the teacher is removed at deployment.',facts:[['DINOv2','frozen target'],['Training','only']],html:`<div class="prediction-animation"><div class="masked-frame">Masked event</div><div class="prediction-grid">${Array.from({length:16},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div><span class="prediction-label">Memory queries predict past-event features.</span></div>`}];
const mechanismPhases=[
 [['Recent observations','The interaction appears briefly in the visual window.'],['Score at eviction','The completed motion gives context to the candidate frame.'],['Retain the event','A confident event enters the bounded keyframe bank.'],['Keep it accessible','The bank can preserve evidence after it leaves the recent window.']],
 [['Start with a capable reader','The pretrained VLM already has high-level visual semantics.'],['Constrain the adaptation','LoRA limits updates to the language model during action fine-tuning.'],['Train the controller','The full-capacity action expert learns from layer-wise prefix context.'],['Preserve historical readout','The manuscript identity probe improves from 76.0% to 93.0%.']],
 [['Choose a past interaction','An annotated event provides the feature reconstruction target.'],['Block the direct shortcut','Queries cannot attend to the target recent slot or its separator.'],['Read the available history','Queries aggregate evidence from the remaining accessible context.'],['Supervise the representation','A frozen DINOv2 target trains the query prediction head.']]
];
let mechanismIndex=0,mechanismPhase=0,mechanismPlaying=!reduceMotion,mechanismVisible=false,mechanismStarted=performance.now(),mechanismFrame=0;
function setMechanismPhase(p){mechanismPhase=(p+4)%4;const [title,copy]=mechanismPhases[mechanismIndex][mechanismPhase];$('#mechanism-scene').dataset.phase=mechanismPhase;$('#mechanism-step').textContent=(mechanismPhase+1)+' / 4';const caption=$('#phase-caption');if(caption)caption.innerHTML='<b>'+title+'</b><span>'+copy+'</span>';mechanismStarted=performance.now();$('#mechanism-progress').style.width='0%';}
function runMechanism(now){cancelAnimationFrame(mechanismFrame);if(mechanismPlaying&&mechanismVisible){const p=Math.min(1,(now-mechanismStarted)/5500);$('#mechanism-progress').style.width=(p*100)+'%';if(p>=1)setMechanismPhase(mechanismPhase+1);mechanismFrame=requestAnimationFrame(runMechanism);}}
function showMechanism(i){const m=mechanisms[i];$('#mechanism-scene').dataset.active=i;$('#mechanism-tag').textContent=m.tag;$('#mechanism-title').textContent=m.title;$('#mechanism-description').textContent=m.desc;$('#mechanism-facts').innerHTML=m.facts.map(([a,b])=>`<span><b>${a}</b>${b}</span>`).join('');$('#mechanism-animation').innerHTML=m.html+'<div class="phase-caption" id="phase-caption"></div>';mechanismIndex=i;setMechanismPhase(0);const old=$('.claim-note');if(old)old.remove();if(i===1){const note=document.createElement('p');note.className='claim-note';note.textContent='No auxiliary history VQA pairs or subtask text labels. Preserve the pretrained reader; train it to use the right evidence.';$('.mechanism-copy').append(note)}$$('[data-mechanism]').forEach((b,k)=>{b.setAttribute('aria-selected',k===i);b.tabIndex=k===i?0:-1})}$$('[data-mechanism]').forEach(b=>b.onclick=()=>showMechanism(+b.dataset.mechanism));showMechanism(0);
const filmDialog=$('#film-dialog'),fullFilm=$('#full-film');function openFilm(){filmDialog.showModal();$$('video').forEach(v=>{if(v!==fullFilm)v.pause()});if(!fullFilm.src)fullFilm.src=fullFilm.dataset.src;fullFilm.play().catch(()=>{});}$$('[data-open-film]').forEach(b=>b.onclick=openFilm);filmDialog.querySelector('.dialog-close').onclick=()=>filmDialog.close();filmDialog.addEventListener('close',()=>fullFilm.pause());filmDialog.addEventListener('click',e=>{if(e.target===filmDialog)filmDialog.close()});const imageDialog=$('#image-dialog');$('#expand-architecture').onclick=()=>imageDialog.showModal();imageDialog.querySelector('.dialog-close').onclick=()=>imageDialog.close();imageDialog.onclick=e=>{if(e.target===imageDialog)imageDialog.close()};
const hero=$('#hero-preview'),wall=$('#wall-video');

document.addEventListener('play',e=>{if(!(e.target instanceof HTMLVideoElement)||[hero,wall].includes(e.target))return;if(e.target!==fullFilm)e.target.playbackRate=e.target.id==='recording-player'?+(e.target.dataset.presentationRate||1):(e.target.dataset.bakedSpeed?1:1.8);},true);document.addEventListener('visibilitychange',()=>{if(document.hidden)$$('video').forEach(v=>v.pause())});
function addKeyboardTabs(selector,attribute){const tabs=$$(selector);tabs.forEach(b=>b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();let next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(tabs.indexOf(b)+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].focus();tabs[next].click()}));}addKeyboardTabs('[data-suite]');addKeyboardTabs('[data-mechanism]');addKeyboardTabs('[data-results]');
if($('.token-field'))$('.token-field').innerHTML=Array.from({length:24},(_,i)=>`<i style="--i:${i}"/>`).join('');
if('IntersectionObserver'in window){document.body.classList.add('js-ready');const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08});$$('.reveal').forEach(el=>observer.observe(el));}
let scrollQueued=false;window.addEventListener('scroll',()=>{if(scrollQueued)return;scrollQueued=true;requestAnimationFrame(()=>{const max=document.documentElement.scrollHeight-innerHeight;document.documentElement.style.setProperty('--scroll',max?100*scrollY/max+'%':'0%');scrollQueued=false})},{passive:true});
Promise.all([fetch('gallery-v5.json?v=button-review-1').then(r=>r.json()),fetch('simulation-v5.json').then(r=>r.ok?r.json():[]),fetch('results-v5.json').then(r=>r.json())]).then(([g,s,r])=>{gallery=g.sort((a,b)=>a.task===b.task&&a.task==='Press Button X Times · OOD'?parseInt(a.label)-parseInt(b.label):0);simulations=s;results=r;chooseSuite('robotwin');renderResults();if(!applyRecordingLink())applySuiteLink()}).catch(()=>{$('#recording-title').textContent='The recording library could not load.';$('#recording-setting').textContent='Please reload the page.'});
fetch('film-chapters.json?v=cadence-1').then(r=>r.ok?r.json():[]).then(chapters=>{$('#film-chapters').innerHTML=chapters.map(c=>`<button data-film-time="${c.seconds}">${escapeHTML(c.title)}</button>`).join('');$$('[data-film-time]').forEach(b=>b.onclick=()=>{fullFilm.currentTime=+b.dataset.filmTime;fullFilm.play().catch(()=>{})})}).catch(()=>{});
$$('.score-card').forEach((card,i)=>card.addEventListener('click',()=>{currentResult=['robotwin','rmbench','real'][i];renderResults()}));
if('IntersectionObserver'in window&&!reduceMotion){const numbers=new IntersectionObserver(entries=>entries.forEach(e=>{if(!e.isIntersecting)return;numbers.unobserve(e.target);const value=+e.target.dataset.count,start=performance.now();function tick(now){const progress=Math.min(1,(now-start)/1300);e.target.innerHTML=(value*(1-Math.pow(1-progress,3))).toFixed(1)+'<small>%</small>';if(progress<1)requestAnimationFrame(tick);}requestAnimationFrame(tick)}),{threshold:.7});$$('[data-count]').forEach(e=>numbers.observe(e));}

$('#mechanism-prev').onclick=()=>setMechanismPhase(mechanismPhase-1);$('#mechanism-next').onclick=()=>setMechanismPhase(mechanismPhase+1);$('#mechanism-play').onclick=()=>{mechanismPlaying=!mechanismPlaying;$('#mechanism-play').textContent=mechanismPlaying?'Pause walkthrough':'Play walkthrough';$('#mechanism-play').setAttribute('aria-pressed',mechanismPlaying);mechanismStarted=performance.now();if(mechanismPlaying)mechanismFrame=requestAnimationFrame(runMechanism)};if('IntersectionObserver'in window){new IntersectionObserver(entries=>{mechanismVisible=entries[0].isIntersecting;mechanismStarted=performance.now();if(mechanismVisible&&mechanismPlaying)mechanismFrame=requestAnimationFrame(runMechanism);else cancelAnimationFrame(mechanismFrame)},{threshold:.25}).observe($('#mechanism-animation'));}

function applySuiteLink(){const suite={'#real':'real','#rmbench':'rmbench'}[location.hash];if(suite&&gallery.length){chooseSuite(suite);$('#rollouts').scrollIntoView();}}
window.addEventListener('hashchange',applySuiteLink);

function applyRecordingLink() {
  const id = new URLSearchParams(location.search).get('recording');
  const real = gallery.find(record => record.id === id);
  const record = real || simulations.find(item => item.id === id);
  if (!record) return false;
  chooseSuite(real ? 'real' : record.suite);
  chooseTask(record.task, record.platform);
  chooseRecord(configRecords().indexOf(record));
  $('#rollouts').scrollIntoView();
  return true;
}

$('#copy-recording').addEventListener('click', async () => {
  if (!selected) return;
  const url = new URL(location.href);
  url.searchParams.set('recording', selected.id);
  url.hash = 'rollouts';
  const status = $('#copy-recording-status');
  try {
    await navigator.clipboard.writeText(url.href);
    status.textContent = 'Link copied.';
  } catch {
    const field = document.createElement('input');
    field.type = 'url';
    field.value = url.href;
    field.readOnly = true;
    field.setAttribute('aria-label', 'Recording link');
    status.replaceChildren(field);
    field.select();
  }
});

function recordingNote(record) {
  if (currentSuite !== 'real') return 'Simulator task recording';
  if (record.task === 'Press Button X Times · OOD') return 'Front camera · Recorded execution · Stationary tail trimmed.';
  switch (record.source_type) {
    case 'paced-demonstration':
      return 'Front camera · Brief pauses added for viewing.';
    case 'dataset_ground_truth_replay_with_live_model_inference':
      return 'Front camera · Action replay with live model inference.';
    default:
      return 'Front camera · Original recording timing.';
  }
}

function applyRecordingFraming(record) {
  player.loop = currentSuite !== 'real';
  const screen = $('.recording-screen');
  screen.dataset.framing = 'workspace';
  if (currentSuite !== 'real') {
    delete screen.dataset.workspaceCrop;
    return;
  }
  screen.dataset.workspaceCrop = record.task.includes('OOD')
    ? 'ood'
    : record.platform === 'DOS W1' ? 'dos' : 'aloha';
}
