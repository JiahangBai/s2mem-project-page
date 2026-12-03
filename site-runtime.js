(() => {
  const video = document.querySelector('#hero-preview');
  const chapters = [...document.querySelectorAll('[data-inline-time]')];
  function updateChapter() {
    const current = chapters.findLast(button => Number(button.dataset.inlineTime) <= (window.s2memFilm?.getState().time ?? video.currentTime));
    chapters.forEach(button => {
      if (button === current) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }
  chapters.forEach(button => {
    button.addEventListener('click', () => {
      window.s2memFilm.seek(Number(button.dataset.inlineTime), {play: true});
      updateChapter();
    });
  });
  for (const event of ['timeupdate', 'filmqualitychange', 'loadedmetadata', 'seeking']) video.addEventListener(event, updateChapter);
  updateChapter();
})();

(() => {
  const scene = document.querySelector('#mechanism-scene');
  const link = document.querySelector('#mechanism-evidence-link');
  const experimentLinks = [
    'Inspect the write-timing experiment',
    'Inspect the historical identity probe',
    'Inspect the history-swap experiment'
  ];
  function updateLink() {
    link.textContent = experimentLinks[Number(scene.dataset.active)] || experimentLinks[0];
  }
  link.addEventListener('click', () => {
    document.querySelector('[data-lab="' + Number(scene.dataset.active) + '"]')?.click();
  });
  new MutationObserver(updateLink).observe(scene, { attributes: true, attributeFilter: ['data-active'] });
  updateLink();
})();
;
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const escapeHTML = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let gallery=[], simulations=[], results={}, currentSuite='robotwin', currentTask='', currentPlatform='', selected=null, details=false, currentResult='robotwin';
const taskOrder=['Press Button X Times','Reveal Blocks by Color','Find Hidden Target','Press Button Hard','Rearrange Blocks','Press Button X Times · OOD','Reveal Blocks by Color · OOD'];
const shorts={'Press Button X Times':'Button counting','Reveal Blocks by Color':'Reveal by color','Find Hidden Target':'Hidden target','Press Button Hard':'Button counting · Hard','Rearrange Blocks':'Rearrange blocks','Press Button X Times · OOD':'Buttons · OOD','Reveal Blocks by Color · OOD':'Cups · OOD'};
const player=$('#recording-player');
const rollouts = $('#rollouts');
const evidenceLab = $('#evidence-lab');
const fullViewTasks = new Set(['Find Hidden Target','Rearrange Blocks','Reveal Blocks by Color','Reveal Blocks by Color · OOD']);
let recordingGeneration = 0;
let recordingCleanup = () => {};
function cancelRecordingLoad() {
  recordingGeneration++;
  recordingCleanup();
  recordingCleanup = () => {};
}
function recordingURL(record) {
  const version = record.task.includes('Button') ? 'button-review-1' : fullViewTasks.has(record.task) && record.source_type === 'paced-demonstration' ? 'event-review-3' : '11.1';
  return record.video + '?v=' + version;
}
function syncRecordingSpeed() {
  const rate = player.playbackRate;
  if (!Number.isFinite(rate) || rate <= 0) return;
  player.dataset.presentationRate = String(rate);
  if (player.defaultPlaybackRate !== rate) player.defaultPlaybackRate = rate;
}
function setVideo(video, record, {immediate = false, time = 0, play = !reduceMotion} = {}) {
  const rate = Number(video.dataset.presentationRate || video.playbackRate || 1);
  const muted = video.muted;
  const volume = video.volume;
  cancelRecordingLoad();
  const generation = recordingGeneration;
  const isCurrent = () => generation === recordingGeneration;
  let loaded = false;
  let playRequested = false;
  let preloadObserver;
  let playObserver;
  let loadingTimer;
  let fallbackTimer;
  let fallbackRequest;
  let recordingObjectURL;
  let loading = $('#recording-loading');
  if (!loading) {
    loading = document.createElement('span');
    loading.id = 'recording-loading';
    loading.className = 'recording-loading';
    loading.textContent = 'Loading recording…';
    loading.setAttribute('role', 'status');
    loading.hidden = true;
    video.parentElement.append(loading);
  }
  const hideLoading = () => {
    if (!isCurrent()) return;
    clearTimeout(loadingTimer);
    clearTimeout(fallbackTimer);
    loading.hidden = true;
  };
  const restoreTime = () => {
    if (!isCurrent()) return;
    if (time > 0) video.currentTime = Number.isFinite(video.duration) ? Math.min(time, Math.max(0, video.duration - .05)) : time;
  };
  recordingCleanup = () => {
    preloadObserver?.disconnect();
    playObserver?.disconnect();
    clearTimeout(fallbackTimer);
    fallbackRequest?.abort();
    if (recordingObjectURL) URL.revokeObjectURL(recordingObjectURL);
    video.removeEventListener('loadedmetadata', restoreTime);
    for (const event of ['loadeddata', 'canplay', 'error', 'pause']) video.removeEventListener(event, hideLoading);
    clearTimeout(loadingTimer);
    loading.hidden = true;
  };
  video.pause();
  video.removeAttribute('autoplay');
  video.poster = record.poster ? record.poster + '?v=11.1' : '';
  video.dataset.recordingId = record.id;
  video.defaultPlaybackRate = rate;
  video.muted = muted;
  video.volume = volume;
  video.playbackRate = rate;
  syncRecordingSpeed();
  const requestPlay = () => {
    const bounds = video.getBoundingClientRect();
    if (!rollouts.open || !isCurrent() || !loaded || !play || playRequested || document.hidden) return;
    if (!immediate && (bounds.height <= 0 || bounds.bottom <= 0 || bounds.top >= innerHeight)) return;
    playRequested = true;
    playObserver?.disconnect();
    // A pending play() is cancelled by a user's pause; canplay never restarts it.
    video.play().catch(() => {});
  };
  const loadRecording = () => {
    if (!rollouts.open || !isCurrent() || loaded) return;
    loaded = true;
    preloadObserver?.disconnect();
    video.addEventListener('loadedmetadata', restoreTime, {once: true});
    for (const event of ['loadeddata', 'canplay', 'error', 'pause']) video.addEventListener(event, hideLoading, {once: true});
    video.preload = 'auto';
    video.src = recordingURL(record);
    video.playbackRate = Number(video.dataset.presentationRate || rate);
    loadingTimer = setTimeout(() => {
      if (isCurrent() && !video.paused && video.readyState < 2 && !video.error) loading.hidden = false;
    }, 800);
    requestPlay();
    if (currentSuite !== 'real') return;
    fallbackTimer = setTimeout(async () => {
      if (!rollouts.open || !isCurrent() || video.paused || video.readyState >= 2) return;
      fallbackRequest = new AbortController();
      try {
        const response = await fetch(recordingURL(record), {signal: fallbackRequest.signal, priority: 'high'});
        const bytes = Number(response.headers.get('content-length'));
        if (!response.ok || !bytes || bytes > 2_000_000) {
          await response.body?.cancel();
          return;
        }
        const blob = await response.blob();
        if (!rollouts.open || !isCurrent() || video.paused || video.readyState >= 2) return;
        recordingObjectURL = URL.createObjectURL(blob);
        video.src = recordingObjectURL;
        video.play().catch(() => {});
      } catch {
        // The original streaming request can still complete.
      }
    }, 1400);
  };
  if ('IntersectionObserver' in window) {
    preloadObserver = new IntersectionObserver(entries => {
      if (isCurrent() && entries.some(entry => entry.isIntersecting)) loadRecording();
    }, {rootMargin: '180px'});
    preloadObserver.observe(video);
    if (play) {
      playObserver = new IntersectionObserver(entries => {
        if (isCurrent() && entries.some(entry => entry.isIntersecting)) {
          loadRecording();
          requestPlay();
        }
      }, {threshold: .01});
      playObserver.observe(video);
    }
    if (immediate) loadRecording();
  } else {
    loadRecording();
  }
}

function suiteRecords(){return currentSuite==='real'?gallery:simulations.filter(r=>r.suite===currentSuite);}
function configRecords(){return suiteRecords().filter(r=>r.task===currentTask&&(!currentPlatform||r.platform===currentPlatform));}
function chooseSuite(suite, record) {
  currentSuite = suite;
  const panel = $('#gallery-panel');
  panel.dataset.real = suite === 'real';
  $$('[data-suite]').forEach(button => {
    const active = button.dataset.suite === suite;
    button.setAttribute('aria-selected', active);
    button.tabIndex = active ? 0 : -1;
  });
  panel.setAttribute('aria-labelledby', 'tab-' + suite);
  const records = suiteRecords();
  const names = suite === 'real'
    ? taskOrder.filter(task => records.some(item => item.task === task))
    : [...new Set(records.map(item => item.task))];
  $('#task-strip').innerHTML = names.map(task => `<button data-task="${escapeHTML(task)}" aria-pressed="false">${escapeHTML(shorts[task] || task)}</button>`).join('');
  if (record) chooseTask(record.task, record.platform, record.id);
  else if (names.length) window.showEpisodeOverview();
  else {
    $('#recording-title').textContent = 'Recordings are being prepared';
    $('#recording-setting').textContent = 'Please check back shortly.';
  }
}
function chooseTask(task, preferredPlatform, recordingId){window.closeEpisodeOverview?.();currentTask=task;const recs=suiteRecords().filter(r=>r.task===task);const platforms=[...new Set(recs.map(r=>r.platform))];currentPlatform=platforms.includes(preferredPlatform)?preferredPlatform:((platforms.includes('DOS W1'))?'DOS W1':platforms.includes(currentPlatform)?currentPlatform:platforms[0]);$$('[data-task]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.task===task));$('#platform-switch').innerHTML=platforms.length>1?platforms.map(p=>`<button data-platform="${escapeHTML(p)}" aria-pressed="${p===currentPlatform}">${escapeHTML(p)}</button>`).join(''):'';renderConfigs(recordingId);}
function renderConfigs(recordingId){const recs=configRecords();$('#config-count').textContent=recs.length+(recs.length===1?' recording':' recordings');const isMatrix=currentTask==='Press Button Hard';$('#config-grid').classList.toggle('is-matrix',isMatrix);$('#config-help').textContent=isMatrix?'Left button × middle button · 1–5 presses each':currentTask.includes('OOD')?'Choose a recorded object / instruction setting.':'Choose an instruction and configuration.';$('#config-grid').innerHTML=recs.map((r,i)=>`<button data-config="${i}" aria-pressed="false" title="${escapeHTML(r.label)}">${escapeHTML(isMatrix?r.label.replace('Left ','').replace(' · Middle ',' × '):r.label)}</button>`).join('');if(recs.length)chooseRecord(Math.max(0,recs.findIndex(r=>r.id===recordingId)));}
function chooseRecord(index){const recs=configRecords();const r=recs[index];if(!r)return;selected=r;applyRecordingFraming(r);$('#copy-recording').disabled=false;$('#copy-recording-status').textContent='';setVideo(player,r,{immediate:true,play:true});$('#video-fallback').hidden=true;$$('[data-config]').forEach((b,i)=>b.setAttribute('aria-pressed',i===index));$('#recording-suite').textContent=currentSuite==='real'?'Real world':currentSuite==='rmbench'?'RMBench':'RoboTwin-MeM';$('#recording-platform').textContent=r.platform||'';$('#recording-title').textContent=r.task;$('#recording-setting').textContent=r.label;syncRecordingSpeed();$('#recording-note').textContent=recordingNote(r);$('#config-details').innerHTML=`<b>${escapeHTML(r.platform||'Simulator')}</b>${currentSuite==='real'?'Front camera · RGB':'Full task recording'}`;$('#gallery-summary').textContent=currentSuite==='real'?`${gallery.length} recordings across seven task groups · ${gallery.filter(x=>!x.task.includes('OOD')).length} regular configurations + ${gallery.filter(x=>x.task.includes('OOD')).length} OOD recordings`:`${new Set(suiteRecords().map(r=>r.task)).size} tasks · ${suiteRecords().length} selected recordings`;}
$$('[data-suite]').forEach(b=>b.onclick=()=>chooseSuite(b.dataset.suite));$('#task-strip').onclick=e=>{const b=e.target.closest('[data-task]');if(b)chooseTask(b.dataset.task)};$('#platform-switch').onclick=e=>{const b=e.target.closest('[data-platform]');if(!b)return;currentPlatform=b.dataset.platform;$$('[data-platform]').forEach(x=>x.setAttribute('aria-pressed',x===b));renderConfigs()};$('#config-grid').onclick=e=>{const b=e.target.closest('[data-config]');if(b)chooseRecord(+b.dataset.config)};$('#next-recording').onclick=()=>{const recs=configRecords();if(recs.length)chooseRecord((recs.indexOf(selected)+1)%recs.length)};player.addEventListener('error',()=>{if(player.error && player.getAttribute('src'))$('#video-fallback').hidden=false});$('#retry-video').onclick=()=>{if(!selected)return;const time=Number.isFinite(player.currentTime)?player.currentTime:0;$('#video-fallback').hidden=true;setVideo(player,selected,{immediate:true,time,play:true})};
function renderResults(){if(window.renderTaskBreakdown)return window.renderTaskBreakdown();const d=results[currentResult];if(!d||!$('#mean-bars'))return;document.documentElement.style.setProperty('--result-tone',d.tone);document.documentElement.style.setProperty('--result-tint',d.tint);$$('[data-results]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.results===currentResult));$('#mean-bars').innerHTML=[['EventVLA',d.baseline,false],['S²Mem',d.ours,true]].map(([n,v,o])=>`<div class="mean-row ${o?'ours':''}"><span>${n}</span><div class="mean-track"><i style="--w:${v}%"></i></div><strong>${v.toFixed(1)}%</strong></div>`).join('');$('#gain-number').innerHTML='+'+d.gain.toFixed(1)+'<small>pp</small>';$('#gain-detail').textContent=`${d.ours.toFixed(1)}% mean task success on ${d.name}.`;$('#gain-label').textContent=currentResult==='rmbench'?'vs. EventVLA (VA only)':'vs. EventVLA';$('#board-title').textContent=d.name+' comparison';$('#board-head').innerHTML=`<tr><th>Rank</th><th>Method</th>${d.tasks.map(t=>`<th class="detail-col" ${details?'':'hidden'}>${escapeHTML(t)}</th>`).join('')}<th style="text-align:right">Mean (%)</th></tr>`;$('#board-body').innerHTML=d.rows.map((m,i)=>`<tr ${m.ours?'class="ours"':''}><td><span class="rank">${String(i+1).padStart(2,'0')}</span></td><th scope="row">${escapeHTML(m.name)}<span class="table-sub">${escapeHTML(m.protocol)}</span></th>${m.tasks.map(v=>`<td class="detail-col" ${details?'':'hidden'}>${v.toFixed(1)}</td>`).join('')}<td class="score">${m.mean.toFixed(1)}</td></tr>`).join('');$('#board-note').textContent=d.note;$('#table-toggle').setAttribute('aria-expanded',details);}
$$('[data-results]').forEach(b=>b.onclick=()=>{currentResult=b.dataset.results;renderResults()});$('#table-toggle').onclick=()=>{details=!details;renderResults()};
const mechanisms=[{tag:'MULTI-SCALE EVENT MEMORY',title:'Keep the decisive frame.',desc:'The visual–motion selector scores a candidate when it leaves the recent window. Motion observed after the frame helps identify the interaction; selected events remain in a bounded keyframe bank.',facts:[['16','bank slots'],['31 + 1','offset / no event']],html:`<div class="memory-flow"><div class="memory-windows"><span>Recent window</span><div class="motion-frames"><i></i><i></i><i></i></div></div><div class="flow-dots"><i></i><i></i><i></i></div><div class="memory-selector">Visual + motion selector</div><div class="bank-animation"><div class="bank-grid">${Array.from({length:16},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div><span>Keyframe bank</span></div></div>`},{tag:'REPRESENTATION-PRESERVING ADAPTATION',title:'Preserve historical readout.',desc:'Most action supervision is about what is visible now. Rank-16 LoRA limits how much fine-tuning changes the pretrained VLM, preserving its ability to read historical evidence while the action expert learns control.',facts:[['16','LoRA rank'],['93.0%','identity probe']],html:`<div class="reader-animation"><div class="reader-stack">Original VLM · frozen<b>Low-rank updates</b><div class="reader-layers">${Array.from({length:8},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div></div><div class="reader-action"><span>Layer-wise prefix KV</span><strong>Action expert</strong><span>Fully trainable</span></div></div>`},{tag:'MASKED PAST-EVENT RECONSTRUCTION',title:'Learn from the past event.',desc:'Routine actions rarely teach a query what to remember. MPE directly supervises queries with the frozen DINOv2 features of a past interaction. The target slot is masked, other context remains accessible, and the teacher is removed at deployment.',facts:[['DINOv2','frozen target'],['Training','only']],html:`<div class="prediction-animation"><div class="masked-frame">Masked event</div><div class="prediction-grid">${Array.from({length:16},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div><span class="prediction-label">Memory queries predict past-event features.</span></div>`}];
const mechanismPhases=[
 [['Recent observations','The interaction appears briefly in the visual window.'],['Score at eviction','The completed motion gives context to the candidate frame.'],['Retain the event','A confident event enters the bounded keyframe bank.'],['Keep it accessible','The bank can preserve evidence after it leaves the recent window.']],
 [['Start with a capable reader','The pretrained VLM already has high-level visual semantics.'],['Constrain the adaptation','LoRA limits updates to the language model during action fine-tuning.'],['Train the controller','The full-capacity action expert learns from layer-wise prefix context.'],['Preserve historical readout','The manuscript identity probe improves from 76.0% to 93.0%.']],
 [['Choose a past interaction','An annotated event provides the feature reconstruction target.'],['Block the direct shortcut','Queries cannot attend to the target recent slot or its separator.'],['Read the available history','Queries aggregate evidence from the remaining accessible context.'],['Supervise the representation','A frozen DINOv2 target trains the query prediction head.']]
];
let mechanismIndex=0,mechanismPhase=0,mechanismPlaying=!reduceMotion,mechanismVisible=false,mechanismStarted=performance.now(),mechanismFrame=0;
function setMechanismPhase(p){mechanismPhase=(p+4)%4;const [title,copy]=mechanismPhases[mechanismIndex][mechanismPhase];$('#mechanism-scene').dataset.phase=mechanismPhase;$('#mechanism-step').textContent=(mechanismPhase+1)+' / 4';const caption=$('#phase-caption');if(caption)caption.innerHTML='<b>'+title+'</b><span>'+copy+'</span>';mechanismStarted=performance.now();$('#mechanism-progress').style.width='0%';}
function runMechanism(now){cancelAnimationFrame(mechanismFrame);if(mechanismPlaying&&mechanismVisible){const p=Math.min(1,(now-mechanismStarted)/1800);$('#mechanism-progress').style.width=(p*100)+'%';if(p>=1)setMechanismPhase(mechanismPhase+1);mechanismFrame=requestAnimationFrame(runMechanism);}}
function showMechanism(i){const m=mechanisms[i];$('#mechanism-scene').dataset.active=i;$('#mechanism-tag').textContent=m.tag;$('#mechanism-title').textContent=m.title;$('#mechanism-description').textContent=m.desc;$('#mechanism-facts').innerHTML=m.facts.map(([a,b])=>`<span><b>${a}</b>${b}</span>`).join('');$('#mechanism-animation').innerHTML=m.html+'<div class="phase-caption" id="phase-caption"></div>';mechanismIndex=i;setMechanismPhase(0);const old=$('.claim-note');if(old)old.remove();if(i===1){const note=document.createElement('p');note.className='claim-note';note.textContent='No auxiliary history VQA pairs or subtask text labels. Preserve the pretrained reader; train it to use the right evidence.';$('.mechanism-copy').append(note)}$$('[data-mechanism]').forEach((b,k)=>{b.setAttribute('aria-selected',k===i);b.tabIndex=k===i?0:-1})}$$('[data-mechanism]').forEach(b=>b.onclick=()=>showMechanism(+b.dataset.mechanism));showMechanism(0);
const filmDialog=$('#film-dialog');function openFilm(){window.s2memFilm?.expand();}$$('[data-open-film]').forEach(b=>b.onclick=openFilm);const imageDialog=$('#image-dialog');$('#expand-architecture').onclick=()=>imageDialog.showModal();imageDialog.querySelector('.dialog-close').onclick=()=>imageDialog.close();imageDialog.onclick=e=>{if(e.target===imageDialog)imageDialog.close()};
const hero=$('#hero-preview'),wall=$('#wall-video');

document.addEventListener('play', event => {
  if (!(event.target instanceof HTMLVideoElement)) return;
  if (!rollouts.open && rollouts.contains(event.target)) {
    event.target.pause();
    return;
  }
  if (event.target === hero && !player.paused && !window.s2memFilm.getState().expanded) {
    // A metadata callback can request film playback just after a fragment jump.
    const bounds = hero.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= innerHeight) return;
  }
  if ([hero, wall, player].includes(event.target)) {
    [hero, wall, player].filter(video => video !== event.target && !video.paused).forEach(video => video.pause());
  } else if (!event.target.dataset.bakedSpeed) {
    event.target.playbackRate = 1.8;
  }
}, true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)$$('video').forEach(v=>v.pause())});
function addKeyboardTabs(selector,attribute){const tabs=$$(selector);tabs.forEach(b=>b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();let next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(tabs.indexOf(b)+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].focus();tabs[next].click()}));}addKeyboardTabs('[data-suite]');addKeyboardTabs('[data-mechanism]');addKeyboardTabs('[data-results]');addKeyboardTabs('[data-lab]');addKeyboardTabs('[data-leaderboard]');
if($('.token-field'))$('.token-field').innerHTML=Array.from({length:24},(_,i)=>`<i style="--i:${i}"/>`).join('');
if('IntersectionObserver'in window){document.body.classList.add('js-ready');const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08});$$('.reveal').forEach(el=>observer.observe(el));}
const paperNav = $('.nav');
const paperSections = $$('.nav-links a').map(link => ({link, target: $(link.hash)}));
let currentSection;
let scrollQueued = false;
function updateReadingPosition() {
  scrollQueued = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  const readingLine = paperNav.getBoundingClientRect().bottom + innerHeight * .12;
  const atPageEnd = max > 0 && scrollY >= max - 2;
  const current = atPageEnd ? paperSections.at(-1)
    : paperSections.findLast(section => section.target.getBoundingClientRect().top <= readingLine);
  document.documentElement.style.setProperty('--scroll', (max > 0 ? Math.min(100, Math.max(0, 100 * scrollY / max)) : 0) + '%');
  if (current === currentSection) return;
  currentSection?.link.removeAttribute('aria-current');
  current?.link.setAttribute('aria-current', 'location');
  currentSection = current;
}
function queueReadingPosition() {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(updateReadingPosition);
}
window.addEventListener('scroll', queueReadingPosition, {passive: true});
new ResizeObserver(queueReadingPosition).observe(document.body);
queueReadingPosition();
function readJSON(url) {
  return fetch(url).then(response => {
    if (!response.ok) throw new Error(url + ': ' + response.status);
    return response.json();
  });
}
let resultsRequest;
function loadResults() {
  return resultsRequest ??= readJSON('results-v5.json').catch(error => {
    resultsRequest = null;
    throw error;
  });
}
function showLoadRetry(container, message, load) {
  if (!container || container.querySelector('.section-load-retry')) return;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'button secondary section-load-retry';
  retry.textContent = message + ' · Retry';
  retry.onclick = () => { retry.remove(); load(); };
  container.prepend(retry);
}
let recordingsRequest;
let recordingsReady = false;
let galleryInitialized = false;
let pendingGalleryLink = null;

function updateGallery() {
  if (!rollouts.open) return;
  if (!recordingsReady) {
    loadRecordings();
    return;
  }
  const link = pendingGalleryLink;
  pendingGalleryLink = null;
  const real = link?.recording && gallery.find(item => item.id === link.recording);
  const record = real || (link?.recording && simulations.find(item => item.id === link.recording));
  const defaultSuite = galleryInitialized || simulations.length ? currentSuite : 'real';
  const suite = real ? 'real' : record?.suite || link?.suite || defaultSuite;
  const panel = $('#gallery-panel');
  const needsPlayer = link?.target && panel.contains(link.target);
  if (record || link?.suite || !galleryInitialized) {
    const first = needsPlayer && (suite === 'real' ? gallery[0] : simulations.find(item => item.suite === suite));
    chooseSuite(suite, record || first);
    galleryInitialized = true;
  }
  if (link?.target) {
    if (panel.hidden && needsPlayer) {
      const first = suiteRecords()[0];
      if (first) chooseTask(first.task, first.platform, first.id);
    } else if ($('#episode-overview').contains(link.target) && $('#episode-overview').hidden) {
      window.showEpisodeOverview();
    }
    if (link.target !== rollouts) link.target.scrollIntoView();
  }
}

function loadRecordings() {
  return recordingsRequest ??= Promise.allSettled([
    readJSON('gallery-v5.json?v=button-review-1'), readJSON('simulation-v5.json')
  ]).then(([real, sim]) => {
    if (real.status === 'fulfilled') {
      gallery = real.value.sort((a,b) => a.task === b.task && a.task === 'Press Button X Times · OOD' ? parseInt(a.label) - parseInt(b.label) : 0);
    }
    if (sim.status === 'fulfilled') simulations = sim.value;
    recordingsReady = true;
    if (real.status === 'rejected' || sim.status === 'rejected') {
      const failedLink = pendingGalleryLink;
      const failedURL = location.href;
      showLoadRetry(rollouts.querySelector('.experiment-fold-body'), 'Some recordings could not load', () => {
        recordingsRequest = null;
        recordingsReady = false;
        galleryInitialized = false;
        if (location.href === failedURL) pendingGalleryLink = failedLink;
        updateGallery();
      });
    }
    updateGallery();
  });
}
$$('.score-card').forEach((card,i)=>card.addEventListener('click',()=>{currentResult=['robotwin','rmbench','real'][i];renderResults()}));
if('IntersectionObserver'in window&&!reduceMotion){const numbers=new IntersectionObserver(entries=>entries.forEach(e=>{if(!e.isIntersecting)return;numbers.unobserve(e.target);const value=+e.target.dataset.count,start=performance.now();function tick(now){const progress=Math.min(1,(now-start)/1300);e.target.innerHTML=(value*(1-Math.pow(1-progress,3))).toFixed(1)+'<small>%</small>';if(progress<1)requestAnimationFrame(tick);}requestAnimationFrame(tick)}),{threshold:.7});$$('[data-count]').forEach(e=>numbers.observe(e));}

$('#mechanism-prev').onclick=()=>setMechanismPhase(mechanismPhase-1);$('#mechanism-next').onclick=()=>setMechanismPhase(mechanismPhase+1);$('#mechanism-play').onclick=()=>{mechanismPlaying=!mechanismPlaying;$('#mechanism-play').textContent=mechanismPlaying?'Pause walkthrough':'Play walkthrough';$('#mechanism-play').setAttribute('aria-pressed',mechanismPlaying);mechanismStarted=performance.now();if(mechanismPlaying)mechanismFrame=requestAnimationFrame(runMechanism)};if('IntersectionObserver'in window){new IntersectionObserver(entries=>{mechanismVisible=entries[0].isIntersecting;mechanismStarted=performance.now();if(mechanismVisible&&mechanismPlaying)mechanismFrame=requestAnimationFrame(runMechanism);else cancelAnimationFrame(mechanismFrame)},{threshold:.25}).observe($('#mechanism-animation'));}

function navigateResultPanels() {
  pendingGalleryLink = null;
  const url = new URL(location.href);
  let id;
  try { id = decodeURIComponent(url.hash.slice(1)); } catch { return; }
  let target = id && document.getElementById(id);
  if (id === 'analysis' && target) {
    evidenceLab.open = true;
    target.scrollIntoView();
    return;
  }
  const suite = ['real', 'rmbench', 'robotwin'].includes(id) ? id : null;
  const recording = !id || id === 'rollouts' ? url.searchParams.get('recording')
    : !target && id.startsWith('recording-') ? id.slice('recording-'.length) : null;
  if (suite || recording) target = rollouts;
  if (!target || (!rollouts.contains(target) && !evidenceLab.contains(target))) return;

  for (let fold = target.closest('details'); fold; fold = fold.parentElement.closest('details')) {
    fold.open = true;
  }
  if (recording) rollouts.scrollIntoView({behavior: 'instant'});
  if (rollouts.contains(target)) {
    pendingGalleryLink = {suite, recording, target};
    updateGallery();
  }
  if (!recording && (target === rollouts || !rollouts.contains(target))) target.scrollIntoView();
}

let lastPanelURL;
function onPanelNavigation() {
  if (lastPanelURL === location.href) return;
  lastPanelURL = location.href;
  navigateResultPanels();
}
window.addEventListener('hashchange', onPanelNavigation);
window.addEventListener('popstate', onPanelNavigation);
window.addEventListener('pageshow', event => {
  if (event.persisted) navigateResultPanels();
});
// Activating the current fragment again does not dispatch a hashchange.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.hash && link.href === location.href && (!link.target || link.target === '_self')) navigateResultPanels();
});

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
;
/* v6: visible playback, a continuous problem-to-method story, all benchmark boards. */
(()=>{
 const players = [
   [document.querySelector('#wall-video'), document.querySelector('#wall-toggle'), 'montage']
 ];
 const state = new Map();
 function sync(video, entry) {
   const expanded = rollouts.open && video.closest('.collection-wall').open;
   if (expanded && !video.hasAttribute('src') && video.dataset.src) {
     if (video.dataset.poster) video.poster = video.dataset.poster;
     video.src = video.dataset.src;
   }
   const active = expanded && entry.inView && !document.hidden && !document.querySelector('dialog[open]');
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
   for (const fold of [rollouts, video.closest('.collection-wall')]) {
     fold.addEventListener('toggle', () => sync(video, entry));
   }
   observer.observe(video);
   updateButton();
 }
 document.addEventListener('visibilitychange', () => state.forEach((entry, video) => sync(video, entry)));
 document.querySelector('#film-dialog').addEventListener('close', () => state.forEach((entry, video) => sync(video, entry)));
 document.querySelectorAll('[data-method-jump]').forEach(b=>b.onclick=()=>showMechanism(+b.dataset.methodJump));
 // Enter each issue in sequence; no transparent cover rectangles.
 const narrative=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)e.target.classList.add('narrative-active')}),{threshold:.18});document.querySelectorAll('.dual-card,.bottleneck-chain,.mechanism-scene').forEach(e=>narrative.observe(e));
})();
;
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

  document.querySelector('#table-toggle').setAttribute('aria-expanded',details);
  document.querySelector('#board-title').textContent=d.name+' · success rate (%)';
  document.querySelectorAll('[data-results]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.results===currentResult));
  const ours=d.rows.find(r=>r.ours);document.querySelector('#board-head').innerHTML=`<tr><th>Task</th><th>S²Mem</th><th>${escapeHTML(selected.name)}</th><th>Difference</th></tr>`;
  document.querySelector('#board-body').innerHTML=d.tasks.map((t,i)=>{let delta=ours.tasks[i]-selected.tasks[i];return `<tr><th scope="row">${escapeHTML(t)}</th><td class="our-task-value">${ours.tasks[i].toFixed(1)}</td><td>${selected.tasks[i].toFixed(1)}</td><td class="${delta>=0?'positive':'negative'}">${delta>0?'+':''}${delta.toFixed(1)} pp</td></tr>`}).join('')+`<tr class="task-mean"><th>Unweighted task mean</th><td class="our-task-value">${ours.mean.toFixed(1)}</td><td>${selected.mean.toFixed(1)}</td><td>${ours.mean-selected.mean>0?'+':''}${(ours.mean-selected.mean).toFixed(1)} pp</td></tr>`;
  document.querySelector('#board-note').textContent=selected.protocol+'. '+d.note;
 };
 document.querySelector('#compare-method').onchange=e=>{const r=results[currentResult].rows[+e.target.value];comparisonKey=r.name+'|'+r.protocol;window.renderTaskBreakdown()};
 function renderTaskResults() { loadResults().then(d=>{results=d;window.renderTaskBreakdown()}).catch(()=>showLoadRetry($('#results'), 'Results could not load', renderTaskResults)); }
 renderTaskResults();
 const labs=[
  {tag:'ACCESSIBILITY · WRITE TIMING',question:'Does waiting for the interaction help choose the evidence?',finding:'The candidate is scored when it leaves the recent window, after motion context has accumulated.',value:'90.0',unit:'%',detail:'Cover Blocks · 45 / 50 successful episodes',protocol:'Cover Blocks with the same bank capacity and frozen policy. Arrival-time selection reaches 38/50; eviction-time selection reaches 45/50. The comparison tests write timing.',bars:[['Arrival-time',76],['Eviction-time',90]],tone:'#54b4cc',foot:'Task success (%) · same bank capacity'},
  {tag:'DECODABILITY · ADAPTATION',question:'Does the reader still recognize historical content?',finding:'Rank-16 LoRA preserves stronger identity readout than full fine-tuning under the manuscript probe protocol.',value:'93.0',unit:'%',detail:'Layer-averaged identity probe · Full FT: 76.0%',protocol:'The layer-averaged identity probe in main-paper Table 6. These values are distinct from pooled and final-layer readout diagnostics in the supplement.',bars:[['Full fine-tuning',76],['LoRA-16',93]],tone:'#b99add',foot:'Layer-averaged identity accuracy (%)'},
  {tag:'BEHAVIORAL RELIANCE · HISTORY SWAP',question:'When only visual history changes, does the target change too?',finding:'The visual-only intervention holds current inputs and robot-state history fixed, then changes the historical visual evidence.',value:'92.0',unit:'%',detail:'Visual-only history swap · 46 / 50 correct target switches',protocol:'Visual-only paired history intervention from main-paper Table 7. Correct target-switch counts use 50 pairs as the denominator. The diagram illustrates the intervention; the rate is the reported experiment.',tone:'#db9cc9'}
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
;
(()=>{
 let benchmark='robotwin',data=null;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function draw(){
  if(!data)return;currentResult=benchmark;renderResults();const d=data[benchmark],rows=[...d.rows].sort((a,b)=>b.mean-a.mean);const box=document.querySelector('#all-benchmark-boards');
  const section=box.closest('#results');section.dataset.benchmark=benchmark;
  box.innerHTML=`<div class="rank-spotlight"><p class="eyebrow">S²Mem · <span>${esc(d.name)}</span></p><strong>${d.ours.toFixed(1)}<small>%</small></strong><span>mean task success</span><div class="rank-gain">+${d.gain.toFixed(1)} <small>percentage points</small></div><p>over EventVLA</p><div class="rank-reference" aria-label="Mean success comparison"><div><span>EventVLA</span><b>${d.baseline.toFixed(1)}%</b><i style="--value:${d.baseline}%"></i></div><div><span>S²Mem</span><b>${d.ours.toFixed(1)}%</b><i style="--value:${d.ours}%"></i></div></div><button class="rank-detail" data-rank-detail>Per-task results</button></div><div class="rank-comparison"><div class="rank-column-head"><span>Method · manuscript protocol</span><span>Mean success (%)</span></div><ol class="rank-list">${rows.map((r,i)=>`<li class="${r.ours?'is-ours':r.name==='EventVLA'&&!/reproduced/i.test(r.protocol)?'is-reference':''}" style="--delay:${i*45}ms"><span class="rank-position">${i+1}</span><div class="rank-method"><strong>${esc(r.name)}</strong><span>${esc(r.protocol)}</span></div><div class="rank-track"><i style="--score:${r.mean}%"></i></div><b class="rank-value">${r.mean.toFixed(1)}<small>%</small></b></li>`).join('')}</ol><p class="rank-note">${esc(d.note)}</p></div>`;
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
 function loadLeaderboard() { loadResults().then(r=>{data=r;draw()}).catch(()=>showLoadRetry($('#all-benchmark-boards'), 'Leaderboard could not load', loadLeaderboard)); }
 loadLeaderboard();
 const gallery=document.querySelector('#gallery-panel'),screen=document.querySelector('.recording-screen'),player=document.querySelector('#recording-player');
 screen.dataset.framing='workspace';
 document.querySelectorAll('[data-framing]').forEach(b=>b.onclick=()=>{screen.dataset.framing=b.dataset.framing;document.querySelectorAll('[data-framing]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
 player.addEventListener('ratechange', syncRecordingSpeed);
 syncRecordingSpeed();
})();
;
(()=>{
 const image=(src,alt,cls='')=>`<img class="${cls}" src="assets/${src}" alt="${alt}" loading="eager">`;
 const wave='<svg viewBox="0 0 220 56" aria-label="Motion context"><path d="M2 31 L18 31 L26 28 L34 36 L42 12 L51 46 L60 21 L69 34 L79 29 L94 30 L105 19 L115 39 L124 27 L134 30 L146 30 L156 10 L166 44 L177 22 L187 32 L199 29 L218 29"/></svg>';
 const cells=()=>Array.from({length:16},(_,i)=>`<i style="--cell:${i}"></i>`).join('');
 mechanisms[0].html=`<div class="method-theater mem-theater"><div class="theater-inputs"><div class="diagram-node recent-node"><span class="node-label">Recent visual window</span><div class="recent-photos">${image('evidence-f1.png','Earlier observation')}${image('evidence-f2.png','Candidate interaction','candidate-photo')}${image('evidence-f3.png','Another observation')}</div></div><div class="diagram-node motion-node"><span class="node-label">Motion history</span>${wave}<small>Context available at eviction</small></div></div><div class="diagram-route"><span></span><b>Visual + motion</b><span></span></div><div class="diagram-node selector-node"><span class="node-kicker">AT EVICTION</span><strong>Score and localize the event</strong><div class="selector-progress"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div><div class="diagram-arrow">↓</div><div class="diagram-node bank-node"><div class="node-heading"><strong>Keyframe bank</strong><span>16 slots · bounded memory</span></div><div class="theater-bank">${Array.from({length:16},(_,i)=>`<span>${i===0?image('evidence-f2.png','Retained interaction','retained-photo'):''}</span>`).join('')}</div><small>The event remains after leaving the recent window.</small></div></div>`;
 mechanisms[1].html=`<div class="method-theater rpa-theater"><div class="adaptation-layout"><div class="diagram-node frozen-node"><div class="node-heading"><strong>Pretrained VLM</strong><span class="frozen-chip">Base weights frozen</span></div><div class="vlm-layers"><span></span><span></span><span></span><span></span></div><small>Keep the pretrained visual semantics.</small></div><div class="diagram-node lora-node"><strong>LoRA</strong><span>Rank 16</span><div class="lora-bars"><i></i><i></i><i></i><i></i></div><small>Trainable low-rank updates</small></div></div><div class="prefix-flow"><span></span><b>Layer-wise prefix KV</b><span></span></div><div class="diagram-node expert-node"><strong>Action expert</strong><span>Full-capacity control learning</span><b class="trainable-chip">Trainable</b></div><div class="readout-node"><span>Historical evidence</span><div class="readout-trace"><i></i><i></i><i></i><i></i><i></i></div><strong>Preserved readout</strong></div></div>`;
 mechanisms[2].html=`<div class="method-theater mpe-theater"><div class="mpe-context"><div class="recent-supervision"><span class="node-label">Recent observations</span><div class="mpe-recent">${image('evidence-f1.png','Accessible recent context')}<div class="masked-slot">${image('evidence-f2.png','Selected past-event target')}<span class="slot-mask">Masked<br>target slot</span></div><i class="masked-separator" title="Trailing separator"></i>${image('evidence-f3.png','Remaining accessible context')}</div></div><div class="teacher-node"><span class="node-label">Training target</span>${image('evidence-f2.png','Past event provided to the frozen teacher')}<strong>Frozen DINOv2</strong></div></div><div class="mpe-paths"><div><div class="bank-context">${image('evidence-f1.png','Accessible bank frame')}<span>Bank + remaining recent context</span></div><span class="down-route">↓</span><div class="diagram-node query-node"><strong>Memory queries</strong><div class="query-dots"><i></i><i></i><i></i><i></i></div></div><span class="down-route">↓</span><div class="prediction-node"><span>Prediction head</span><div class="feature-grid">${cells()}</div></div></div><div class="teacher-path"><span class="down-route">↓</span><div class="target-features"><span>Teacher features</span><div class="feature-grid">${cells()}</div><small>Stop-gradient</small></div></div></div><div class="mpe-loss"><strong>Match predicted and teacher features</strong><span>Auxiliary supervision · training only</span></div></div>`;
 mechanisms[0].title='Keep the event, after the interaction.';
 mechanisms[0].desc='A candidate stays in the recent window while motion context accumulates. At eviction, the visual–motion selector decides which interaction to retain in the 16-slot bank.';
 mechanisms[1].title='Preserve the reader. Train the controller.';
 mechanisms[1].desc='LoRA constrains updates to the pretrained VLM. The action expert learns control with full capacity, conditioned on the layer-wise prefix representations.';
 mechanisms[2].title='Give queries a reason to read the past.';
 mechanisms[2].desc='Mask a past interaction from the queries and predict its frozen DINOv2 features from the available context. This adds historical supervision beyond routine action learning.';
 mechanismPhases[0]=[['Keep the recent context','The candidate interaction is still in the recent visual window.'],['Wait for the motion context','By eviction time, the relevant motion has already been observed.'],['Score the interaction','Visual appearance and motion context jointly identify the event.'],['Retain the evidence','The selected event enters the bounded keyframe bank.']];
 mechanismPhases[1]=[['Start with a capable reader','The pretrained VLM provides visual semantics.'],['Constrain the VLM updates','Rank-16 LoRA adapts the reader while keeping its base weights frozen.'],['Learn control with full capacity','The action expert receives layer-wise prefix context.'],['Preserve historical readout','The goal is to keep past evidence decodable during action adaptation.']];
 mechanismPhases[2]=[['Choose a past interaction','The selected event supplies the reconstruction target.'],['Mask the direct shortcut','The target recent slot and its trailing separator are hidden from queries.'],['Aggregate the available history','Bank frames and remaining recent observations stay accessible.'],['Supervise the query representation','The prediction head matches frozen teacher features; no teacher is used at deployment.']];
 const basePhase=setMechanismPhase;
 setMechanismPhase=function(p){basePhase(p);const el=document.querySelector('#phase-caption');if(el&&!reduceMotion)el.animate([{opacity:.2,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'})};
 showMechanism(0);
 // One family of logo colors across the benchmark, method, and video controls.
 const rank=document.querySelector('#all-benchmark-boards');
 const colorRank=()=>{const active=document.querySelector('[data-leaderboard][aria-selected=true]');if(active)rank.dataset.palette=active.dataset.leaderboard};
 new MutationObserver(colorRank).observe(rank,{childList:true});colorRank();
})();
;
(() => {
  const overview = document.querySelector('#episode-overview');
  const panel = document.querySelector('#gallery-panel');
  const overviewButton = document.querySelector('#show-episode-overview');
  let builtSuite;
  const visibleMedia = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!rollouts.open || !overview.contains(target) || !isIntersecting || overview.hidden || document.hidden) {
        target.pause();
        return;
      }
      if (!target.getAttribute('src')) target.src = target.dataset.source;
      if (!reduceMotion) target.play().catch(() => {});
    });
  }, {threshold: .35});

  let galleryNear = false;
  let previewsStarted = false;
  let previewRun = 0;
  let previewRequests;
  const previewObjectURLs = new Map();

  function stopPreviews() {
    previewsStarted = false;
    previewRun++;
    previewRequests?.abort();
    overview.querySelectorAll('video').forEach(video => {
      visibleMedia.unobserve(video);
      video.pause();
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
      const url = previewObjectURLs.get(video);
      if (url) URL.revokeObjectURL(url);
      previewObjectURLs.delete(video);
    });
  }

  function startPreviews() {
    if (previewsStarted || !rollouts.open || !galleryNear || overview.hidden || document.hidden || reduceMotion) return;
    previewsStarted = true;
    const videos = [...overview.querySelectorAll('video')];
    if (currentSuite !== 'real') {
      videos.forEach(video => visibleMedia.observe(video));
      return;
    }
    // Keep the first visible row from competing with the entire gallery for startup bandwidth.
    const run = ++previewRun;
    previewRequests = new AbortController();
    const {signal} = previewRequests;
    videos.sort((a, b) => {
      const distance = video => Math.abs(video.getBoundingClientRect().top - innerHeight / 2);
      return distance(a) - distance(b);
    });
    const startNext = async () => {
      while (run === previewRun && videos.length) {
        const video = videos.shift();
        try {
          const response = await fetch(video.dataset.source, {signal});
          if (!response.ok) throw new Error('Preview unavailable');
          const blob = await response.blob();
          if (signal.aborted || !rollouts.open) return;
          const url = URL.createObjectURL(blob);
          previewObjectURLs.set(video, url);
          video.src = url;
        } catch {
          if (signal.aborted || !rollouts.open) return;
          video.src = video.dataset.source;
        }
        video.play().catch(() => {});
      }
    };
    void startNext();
    void startNext();
  }

  const galleryVisibility = new IntersectionObserver(([entry]) => {
    galleryNear = entry.isIntersecting;
    if (galleryNear) startPreviews();
    else stopPreviews();
  }, {rootMargin: '180px'});
  galleryVisibility.observe(overview);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopPreviews();
    else startPreviews();
  });

  function overviewRecords() {
    const records = suiteRecords();
    if (currentSuite !== 'real') {
      return Array.from(new Map(records.map(record => [record.task, record])).values());
    }
    return ['Mobile ALOHA', 'DOS W1'].flatMap(platform =>
      taskOrder.map(task => records.find(record => record.platform === platform && record.task === task)).filter(Boolean)
    );
  }

  window.showEpisodeOverview = () => {
    cancelRecordingLoad();
    player.pause();
    document.querySelector('#wall-video').pause();
    panel.hidden = true;
    overview.hidden = false;
    overviewButton.setAttribute('aria-pressed', 'true');
    document.querySelectorAll('#task-strip button').forEach(button => button.setAttribute('aria-pressed', 'false'));
    stopPreviews();
    if (builtSuite === currentSuite) {
      startPreviews();
      return;
    }
    const records = overviewRecords();
    overview.replaceChildren();
    overview.setAttribute('aria-label', 'Episode overview');
    const grid = document.createElement('div');
    grid.className = 'episode-grid';
    for (const record of records) {
      const card = document.createElement('article');
      const video = document.createElement('video');
      video.addEventListener('loadeddata', () => card.classList.add('media-ready'));
      card.style.setProperty('--episode-poster', `url(${JSON.stringify(record.poster)})`);
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.poster = record.poster;
      video.dataset.source = `media/previews/${encodeURIComponent(record.id)}.mp4${currentSuite === "real" ? "?v=motion-20261203" : ""}`;
      video.dataset.bakedSpeed = 'true';
      video.preload = 'none';
      video.setAttribute('aria-label', record.task + ', ' + record.platform);
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'episode-open';
      open.title = record.task;
      const title = document.createElement('strong');
      title.textContent = shorts[record.task] || record.task;
      open.append(title);
      if (currentSuite === 'real') {
        const platform = document.createElement('small');
        platform.textContent = record.platform;
        open.append(platform);
      }
      open.addEventListener('click', () => {
        chooseTask(record.task, record.platform, record.id);
        const heading = document.getElementById('recording-title');
        heading.focus({preventScroll: true});
        const bounds = player.getBoundingClientRect();
        if (bounds.bottom < 80 || bounds.top > innerHeight - 100) {
          panel.scrollIntoView({block: 'start', behavior: reduceMotion ? 'instant' : 'smooth'});
        }
      });
      card.append(video, open);
      grid.append(card);
    }
    overview.append(grid);
    startPreviews();
    builtSuite = currentSuite;
  };

  window.closeEpisodeOverview = () => {
    stopPreviews();
    overview.hidden = true;
    panel.hidden = false;
    overviewButton.setAttribute('aria-pressed', 'false');
  };
  overviewButton.addEventListener('click', window.showEpisodeOverview);
  // Build the default-open gallery near the viewport so its posters do not compete with the film.
  let nearRollouts = false;
  const galleryApproach = new IntersectionObserver(([entry]) => {
    nearRollouts = entry.isIntersecting;
    if (nearRollouts && rollouts.open) updateGallery();
  }, {rootMargin: '450px'});
  galleryApproach.observe(rollouts);

  let resumeRecord;
  rollouts.addEventListener('toggle', () => {
    if (!rollouts.open) {
      resumeRecord = player.paused ? null : selected;
      player.pause();
      stopPreviews();
      return;
    }
    if (nearRollouts || recordingsRequest) updateGallery();
    if (resumeRecord && resumeRecord === selected && !panel.hidden && player.paused && !document.hidden) {
      player.play().catch(() => {});
    }
    resumeRecord = null;
    startPreviews();
  });

  const methodModes = Array.from(document.querySelectorAll('[data-method-mode]'));
  function methodMode(mode) {
    document.querySelector('#method-overview').hidden = mode !== 'overview';
    document.querySelector('#method-details').hidden = mode !== 'details';
    methodModes.forEach(button => button.setAttribute('aria-pressed', button.dataset.methodMode === mode));
  }
  methodModes.forEach(button => button.addEventListener('click', () => methodMode(button.dataset.methodMode)));
  document.querySelectorAll('[data-method-jump]').forEach(link => link.addEventListener('click', () => {
    methodMode('details');
    document.querySelector('[data-mechanism="' + link.dataset.methodJump + '"]').click();
  }));

  const cards = Array.from(document.querySelectorAll('.dual-card'));
  cards.forEach(card => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'trace-control';
    const evidence = card.classList.contains('evidence-sparse');
    button.textContent = evidence ? 'Trace the brief cue' : 'Highlight history-dependent actions';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-controls', card.querySelector('.sparsity-visual').id);
    button.addEventListener('click', () => {
      const active = card.classList.toggle('trace-active');
      button.setAttribute('aria-pressed', active);
    });
    card.append(button);
  });
})();


(() => {
  const explorer = document.querySelector('#motion-window-explorer');
  const slider = explorer.querySelector('input');
  const value = explorer.querySelector('output');
  const note = explorer.querySelector('#motion-window-note');
  const buttons = [...explorer.querySelectorAll('[data-window-index]')];
  const windows = [0, 2, 5, 10, 20];
  // Paired motion-window sweep in the supplement, 50 episodes per task.
  const sweep = [
    ['Cover Blocks', [4, 0, 40, 42, 46]],
    ['Pick the Unhidden Block', [23, 38, 48, 49, 49]],
    ['Pick Objects in Order', [37, 50, 50, 50, 50]],
    ['Reproduce Route', [24, 44, 42, 50, 50]]
  ];
  const rows = sweep.map(([task]) => {
    const row = document.createElement('div');
    row.className = 'motion-window-row';
    const label = document.createElement('span');
    label.textContent = task;
    const track = document.createElement('div');
    track.className = 'motion-window-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('i');
    track.append(fill);
    const score = document.createElement('strong');
    row.append(label, track, score);
    return {row, fill, score};
  });
  explorer.querySelector('.motion-window-bars').replaceChildren(...rows.map(({row}) => row));
  function render() {
    const index = Number(slider.value);
    const seconds = windows[index];
    value.textContent = seconds + ' s';
    slider.setAttribute('aria-valuetext', seconds + ' seconds');
    rows.forEach(({fill, score}, i) => {
      const successes = sweep[i][1][index];
      fill.style.width = successes * 2 + '%';
      score.textContent = successes * 2 + '%';
      score.title = successes + ' out of 50 successful episodes';
    });
    note.textContent = seconds === 0
      ? 'At 0 s, the selector scores a frame on arrival.'
      : seconds === 2
        ? 'At 2 s, Cover Blocks drops to 0/50. More context helps at later settings.'
        : 'Cover Blocks succeeds in ' + sweep[0][1][index] + ' of 50 episodes at ' + seconds + ' s.';
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  }
  slider.addEventListener('input', render);
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    slider.value = i;
    render();
  }));
  render();
})();
;
(() => {
  const root = document.documentElement;
  const button = document.querySelector('#theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    button.setAttribute('aria-pressed', String(dark));
    button.querySelector('span').textContent = dark ? 'Light' : 'Dark';
    button.querySelector('path').setAttribute('d', dark
      ? 'M12 4v2m0 12v2M4 12h2m12 0h2M6.34 6.34l1.42 1.42m8.48 8.48 1.42 1.42m0-11.32-1.42 1.42m-8.48 8.48-1.42 1.42M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'
      : 'M20.9 13.35a9 9 0 0 1-10.25-10.25 9 9 0 1 0 10.25 10.25Z');
    themeColor.content = dark ? '#161c24' : '#f8fafc';
  }
  apply(root.dataset.theme === 'dark');
  button.addEventListener('click', () => {
    const dark = root.dataset.theme !== 'dark';
    apply(dark);
    try { localStorage.setItem('s2mem-theme', dark ? 'dark' : 'light'); } catch {}
  });
})();
;
(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const sections = document.querySelectorAll([
    '.project-contributions', '#story', '#dual-sparsity',
    '#requirements', '#method',
    '#results', '#rollouts', '#evidence-lab', '#motion-window-explorer'
  ].join(','));
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      entry.target.classList.add('section-entered');
    }
  }, { rootMargin: '0px 0px -7% 0px', threshold: 0.025 });

  for (const section of sections) {
    const bounds = section.getBoundingClientRect();
    // Leave initially visible content and direct anchor targets immediately readable.
    if (bounds.top <= innerHeight && bounds.bottom > 0) continue;
    observer.observe(section);
  }
})();
;
(() => {
  const video = document.getElementById('hero-preview');
  const track = video.querySelector('track');
  const toSeconds = stamp => stamp.split(':').reduce((seconds, value) => seconds * 60 + Number(value), 0);
  let cues = [];
  let visible = true;
  let nativeFullscreen = false;
  let useNativeFallback = false;
  const expectedModes = new WeakMap();
  const rail = document.createElement('div');
  rail.className = 'film-caption-rail';
  rail.setAttribute('aria-label', 'English captions');
  video.parentElement.after(rail);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'CC';
  button.className = 'film-caption-toggle';
  button.setAttribute('aria-label', 'English captions');
  button.setAttribute('aria-pressed', 'true');
  document.querySelector('#hero-toggle').before(button);
  function isNativeFullscreen() {
    return nativeFullscreen || video.webkitDisplayingFullscreen ||
      document.fullscreenElement === video || document.webkitFullscreenElement === video;
  }
  function render() {
    const native = Array.from(video.textTracks).some(item => item.mode === 'showing');
    const cue = visible && !native && !isNativeFullscreen() &&
      cues.find(({start, end}) => video.currentTime >= start && video.currentTime < end);
    rail.textContent = cue ? cue.text : '';
    button.setAttribute('aria-pressed', String(visible));
  }
  function syncCaptions() {
    const native = isNativeFullscreen() || useNativeFallback;
    for (const item of video.textTracks) {
      const mode = visible ? (native ? 'showing' : 'hidden') : 'disabled';
      expectedModes.set(item, mode);
      if (item.mode !== mode) item.mode = mode;
    }
    render();
  }
  button.addEventListener('click', () => { visible = !visible; syncCaptions(); });
  for (const event of ['timeupdate', 'seeking', 'seeked']) video.addEventListener(event, render);
  for (const event of ['loadedmetadata', 'filmviewchange']) video.addEventListener(event, syncCaptions);
  video.textTracks.addEventListener('change', () => {
    const tracks = Array.from(video.textTracks);
    const externalChange = tracks.some(item => expectedModes.has(item) && item.mode !== expectedModes.get(item));
    if (externalChange && isNativeFullscreen()) {
      visible = tracks.some(item => item.mode === 'showing');
      syncCaptions();
    } else render();
  });
  video.textTracks.addEventListener('addtrack', syncCaptions);
  document.addEventListener('fullscreenchange', syncCaptions);
  document.addEventListener('webkitfullscreenchange', syncCaptions);
  video.addEventListener('webkitbeginfullscreen', () => { nativeFullscreen = true; syncCaptions(); });
  video.addEventListener('webkitendfullscreen', () => { nativeFullscreen = false; syncCaptions(); });
  fetch(track.src).then(response => {
    if (!response.ok) throw new Error('Caption track unavailable');
    return response.text();
  }).then(text => {
    cues = Array.from(text.matchAll(/^(\d{2}:\d{2}:\d{2}\.\d{3}) --> (\d{2}:\d{2}:\d{2}\.\d{3})[^\n]*\n([^\n]+)/gm),
      ([, start, end, line]) => ({ start: toSeconds(start), end: toSeconds(end), text: line }));
    syncCaptions();
  }).catch(() => { useNativeFallback = true; syncCaptions(); });
})();
;
// Keep native streaming: never fetch an entire second copy of the film on error.
(() => {
  const video = document.getElementById('hero-preview');
  const status = document.getElementById('film-status');
  const message = document.getElementById('film-status-message');
  const retry = document.getElementById('film-retry');
  if (!video || !status || !message || !retry) return;
  const lowerQuality = document.createElement('button');
  lowerQuality.type = 'button';
  lowerQuality.id = 'film-low-data';
  lowerQuality.textContent = 'Use 480p';
  lowerQuality.setAttribute('aria-label', 'Switch film to 480p');
  lowerQuality.hidden = true;
  retry.after(lowerQuality);
  let waiting;
  let longWaiting;
  let waitActive = false;
  let waitSource = video.getAttribute('src');
  let firstFrameRecorded = false;
  function stopWaiting() {
    clearTimeout(waiting);
    clearTimeout(longWaiting);
    waitActive = false;
  }
  function clearStatus() {
    stopWaiting();
    lowerQuality.hidden = true;
    // Pausing must not dismiss an actual media error or its recovery controls.
    if (video.error) return;
    status.hidden = true;
    retry.disabled = false;
  }
  function showStatus(text, offerLowerQuality = false) {
    if (message.textContent !== text) message.textContent = text;
    status.hidden = false;
    lowerQuality.hidden = !offerLowerQuality;
  }
  function isWaiting() {
    const state = window.s2memFilm?.getState();
    const wanted = state ? state.wanted : !video.paused;
    return !video.error && video.readyState < 3 && wanted &&
      (!video.paused || state?.switching || video.dataset.sourceSwitching === 'true');
  }
  function noteWait() {
    if (!isWaiting() || waitActive) return;
    waitActive = true;
    waiting = setTimeout(() => {
      if (!isWaiting()) { clearStatus(); return; }
      showStatus('The film is buffering. You can keep waiting or retry.');
    }, 2000);
    longWaiting = setTimeout(() => {
      if (!isWaiting()) { clearStatus(); return; }
      const quality = window.s2memFilm?.getState().quality || video.dataset.quality;
      const canLower = quality !== '480';
      showStatus(canLower
        ? 'Still buffering? Try 480p to use less data, or keep waiting.'
        : 'The film is still buffering. You can keep waiting or retry.', canLower);
    }, 6000);
  }
  video.addEventListener('error', () => {
    stopWaiting();
    retry.disabled = false;
    showStatus('The film could not load. Please retry or open the video directly.');
  });
  for (const event of ['waiting', 'stalled', 'play']) video.addEventListener(event, noteWait);
  video.addEventListener('loadstart', () => {
    const source = video.getAttribute('src');
    if (source !== waitSource) {
      waitSource = source;
      clearStatus();
    }
    noteWait();
  });
  video.addEventListener('playing', clearStatus);
  video.addEventListener('canplay', clearStatus);
  video.addEventListener('ended', clearStatus);
  video.addEventListener('pause', () => {
    const state = window.s2memFilm?.getState();
    if (!state?.switching || !state.wanted) clearStatus();
  });
  video.addEventListener('filmplaybackintent', event => {
    if (!event.detail.wanted) clearStatus();
    else noteWait();
  });
  retry.addEventListener('click', () => {
    stopWaiting();
    showStatus('Reloading the film…');
    const reload = window.s2memFilm?.retry();
    retry.disabled = !!reload;
    if (reload) reload.then(recovered => {
      if (recovered && !window.s2memFilm.getState().wanted) clearStatus();
    }).finally(() => { retry.disabled = false; });
    else { retry.disabled = false; showStatus('Please reload the page to retry the film.'); }
  });
  lowerQuality.addEventListener('click', () => {
    stopWaiting();
    lowerQuality.disabled = true;
    const change = window.s2memFilm?.setQuality('480');
    showStatus('Switching to 480p…');
    if (change) change.finally(() => { lowerQuality.disabled = false; });
    else { lowerQuality.disabled = false; showStatus('Choose 480p from the quality menu to continue.'); }
  });
  function recordFirstFrame() {
    if (firstFrameRecorded) return;
    firstFrameRecorded = true;
    performance.mark('s2mem-film-first-frame');
    video.dataset.firstFrameMs = String(Math.round(performance.now()));
  }
  if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(recordFirstFrame);
  else video.addEventListener('playing', recordFirstFrame, {once: true});
  if (video.error) showStatus('The film could not load. Please retry or open the video directly.');
  else if (video.readyState < 3) noteWait();
})();

// Give a visible project film its first frame before loading the decorative clip.
(() => {
  const backdrop = document.querySelector('.memory-backdrop');
  const clip = backdrop.querySelector('video');
  const film = document.getElementById('hero-preview');
  const motion = matchMedia('(min-width: 701px) and (prefers-reduced-motion: no-preference)');
  const connection = navigator.connection;
  let inView = false;

  function syncBackdrop() {
    const saveBandwidth = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType);
    if (!motion.matches || saveBandwidth || !inView || document.hidden) {
      clip.pause();
      return;
    }
    if (clip.ended || clip.error) return;
    if (!clip.hasAttribute('src')) {
      const filmOnscreen = film.getBoundingClientRect().top < innerHeight;
      if (filmOnscreen && !film.error && film.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      clip.src = clip.dataset.src;
    }
    if (clip.paused) clip.play().catch(() => {});
  }

  clip.addEventListener('playing', () => clip.classList.add('has-frames'), {once: true});
  clip.addEventListener('error', () => clip.classList.remove('has-frames'));
  film.addEventListener('loadeddata', syncBackdrop);
  film.addEventListener('error', syncBackdrop);
  motion.addEventListener('change', syncBackdrop);
  connection?.addEventListener('change', syncBackdrop);
  document.addEventListener('visibilitychange', syncBackdrop);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncBackdrop();
  }).observe(backdrop);
})();

onPanelNavigation();
