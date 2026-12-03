const screens = [...document.querySelectorAll('.screen')];
let currentPage = null;
let finishTransition = null;
const main = document.querySelector('main');
// Keep one shadow against one backdrop; never blend inside the moving character.
const sharedShadow = document.querySelector('#me .shadow').cloneNode();
sharedShadow.className = 'shared-shadow';
main.prepend(sharedShadow);
let pullProgress = 0;
let gesture = null;
let suppressClickUntil = 0;
const PULL_THRESHOLD = 100;

function setPullProgress(value) {
  pullProgress = value;
  main.style.setProperty('--zaizai-progress', value);
  sharedShadow.style.top = (507.56 + 149 * value) + 'px';
}
function prepareZaizaiTransition() {
  main.classList.add('zaizai-transition');
  screens.forEach(screen => {
    screen.hidden = !['me', 'zaizai'].includes(screen.id);
    screen.inert = true;
  });
}
function settlePage(page) {
  sharedShadow.style.top = (page === 'chat-input' ? 396.56 : page === 'zaizai' ? 656.56 : 507.56) + 'px';
  main.classList.remove('zaizai-transition');
  main.style.removeProperty('--zaizai-progress');
  pullProgress = 0;
  screens.forEach(screen => {
    screen.hidden = screen.id !== page;
    screen.inert = screen.hidden;
  });
}
function animateZaizai(from, to, page, duration = 500) {
  prepareZaizaiTransition();
  setPullProgress(from);
  let frame;
  let done = false;
  const start = performance.now();
  const complete = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    settlePage(page);
    finishTransition = null;
  };
  finishTransition = complete;
  const tick = now => {
    if (done) return;
    const elapsed = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - elapsed, 3);
    setPullProgress(from + (to - from) * eased);
    if (elapsed < 1) frame = requestAnimationFrame(tick);
    else complete();
  };
  frame = requestAnimationFrame(tick);
}
const inputBottom = document.querySelector('#zaizai .chat-bottom').cloneNode(true);
inputBottom.classList.add('input-bottom');
document.querySelector('#chat-input').append(inputBottom);
let typingFrame;
function appendMessage(text, own = true) {
  document.querySelectorAll('.messages').forEach(list => {
    const row = document.createElement('div');
    row.className = own ? 'message-row own' : 'message-row reply';
    const bubble = document.createElement('p');
    bubble.textContent = text;
    row.append(bubble);
    list.append(row);
    const offset = Number(list.dataset.offset || 0) + (own ? 52 : 76);
    list.dataset.offset = offset;
    if (!own) list.dataset.hasReply = 'true';
    const isMe = list.closest('.screen').id === 'me';
    const replySpace = list.dataset.hasReply ? 22 : 0;
    list.style.marginTop = (-offset + (isMe ? 0 : replySpace)) + 'px';
    if (isMe) list.style.setProperty('--message-travel', (137 + replySpace) + 'px');
    if (!own && !list.closest('.screen').hidden) {
      row.animate([{opacity:0, transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:250, easing:'ease-out'});
    }
  });
}
function animateInput(opening) {
  cancelAnimationFrame(typingFrame);
  const input = document.getElementById('chat-input');
  const text = input.querySelector('.input-composer p');
  if (opening) text.textContent = '';
  screens.forEach(screen => {
    screen.hidden = screen !== input;
    screen.inert = screen.hidden;
  });
  main.classList.add('input-transition');
  const start = performance.now();
  let frame;
  let done = false;
  const update = progress => {
    main.style.setProperty('--input-progress', progress);
    sharedShadow.style.top = (656.56 - 260 * progress) + 'px';
  };
  update(opening ? 0 : 1);
  const complete = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    main.classList.remove('input-transition');
    main.style.removeProperty('--input-progress');
    settlePage(opening ? 'chat-input' : 'zaizai');
    finishTransition = null;
    if (opening && currentPage === 'chat-input') {
      const started = performance.now();
      const fill = now => {
        if (currentPage !== 'chat-input') return;
        const count = Math.min(6, Math.floor((now - started) / 65));
        text.textContent = '讲个冷笑话吧'.slice(0, count);
        if (count < 6) typingFrame = requestAnimationFrame(fill);
      };
      typingFrame = requestAnimationFrame(fill);
    }
  };
  finishTransition = complete;
  const tick = now => {
    const t = Math.min(1, (now - start) / 500);
    const eased = 1 - Math.pow(1 - t, 3);
    update(opening ? eased : 1 - eased);
    if (t < 1) frame = requestAnimationFrame(tick);
    else complete();
  };
  frame = requestAnimationFrame(tick);
}
function navigate(page) {
  history.pushState(null, '', '#' + page);
  showPage(page);
}

function showPage(page) {
  if (!screens.some(screen => screen.id === page)) page = 'me';
  if (page === currentPage) return;
  if (finishTransition) finishTransition();
  gesture = null;
  const previousPage = currentPage;
  currentPage = page;
  document.title = '多闪 · ' + ({me:'我',zaizai:'仔仔主页',works:'作品','chat-input':'仔仔对话-输入'}[page]);
  resize();
  if (previousPage === 'zaizai' && page === 'chat-input' || previousPage === 'chat-input' && page === 'zaizai') {
    animateInput(page === 'chat-input');
    return;
  }
  const enteringWorks = previousPage === 'me' && page === 'works';
  const leavingWorks = previousPage === 'works' && page === 'me';
  const settle = () => settlePage(page);
  if (previousPage === 'me' && page === 'zaizai') {
    animateZaizai(pullProgress, 1, page, 500 * (1 - pullProgress));
    return;
  }
  if (previousPage === 'zaizai' && page === 'me') {
    animateZaizai(1, 0, page);
    return;
  }
  if (!enteringWorks && !leavingWorks) {
    settle();
    return;
  }
  const works = document.getElementById('works');
  screens.forEach(screen => {
    screen.hidden = !['me', 'works'].includes(screen.id);
    screen.inert = true;
  });
  works.style.zIndex = '20';
  const animation = works.animate(
    enteringWorks
      ? [{transform:'translateX(100%)'}, {transform:'translateX(0)'}]
      : [{transform:'translateX(0)'}, {transform:'translateX(100%)'}],
    {duration:500, easing:'cubic-bezier(0.22, 1, 0.36, 1)', fill:'both'}
  );
  const complete = () => {
    animation.onfinish = null;
    animation.cancel();
    works.style.zIndex = '';
    settle();
    finishTransition = null;
  };
  finishTransition = complete;
  animation.onfinish = complete;
}
function resize() {
  const height = 844;
  const scale = Math.min(1, innerWidth / 390, innerHeight / height);
  const main = document.querySelector('main');
  main.style.zoom = scale;
  main.style.height = height + 'px';
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-page]');
  if (performance.now() < suppressClickUntil) {
    event.preventDefault();
    return;
  }
  if (currentPage === 'chat-input') {
    if (event.target.closest('.send-message')) {
      if (finishTransition || !document.querySelector('.input-composer p').textContent) return;
      appendMessage(document.querySelector('.input-composer p').textContent);
      navigate('zaizai');
      setTimeout(() => appendMessage('为什么海鸥飞到巴黎就不走了？ 因为巴黎欧莱雅（鸥来呀）', false), 750);
      return;
    }
    if (!event.target.closest('.input-composer, .keyboard')) {
      navigate('zaizai');
      return;
    }
  }
  if (button) navigate(button.dataset.page);
});
main.addEventListener('pointerdown', event => {
  if (currentPage !== 'me' || finishTransition || !event.isPrimary || event.button !== 0) return;
  gesture = {id:event.pointerId, x:event.clientX, y:event.clientY, active:false,
    scale:main.getBoundingClientRect().width / 390};
});
main.addEventListener('pointermove', event => {
  if (!gesture || event.pointerId !== gesture.id) return;
  const dx = (event.clientX - gesture.x) / gesture.scale;
  const dy = (event.clientY - gesture.y) / gesture.scale;
  if (!gesture.active) {
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) || dy < -8) {
      gesture = null;
      return;
    }
    if (dy < 6) return;
    gesture.active = true;
    main.setPointerCapture(event.pointerId);
    prepareZaizaiTransition();
  }
  event.preventDefault();
  setPullProgress(Math.max(0, Math.min(dy / 300, 1 / 3)));
  if (dy >= PULL_THRESHOLD) {
    suppressClickUntil = performance.now() + 700;
    gesture = null;
    navigate('zaizai');
  }
});
function releasePull(event) {
  if (!gesture || event.pointerId !== gesture.id) return;
  const active = gesture.active;
  gesture = null;
  if (active) {
    suppressClickUntil = performance.now() + 400;
    animateZaizai(pullProgress, 0, 'me', 250);
  }
}
main.addEventListener('pointerup', releasePull);
main.addEventListener('pointercancel', releasePull);
main.addEventListener('lostpointercapture', releasePull);
addEventListener('popstate', () => showPage(location.hash.slice(1)));
addEventListener('hashchange', () => showPage(location.hash.slice(1)));
addEventListener('resize', resize);
showPage(location.hash.slice(1));

const worksScreen = document.getElementById('works');
const worksScroll = worksScreen.querySelector('.works-scroll');
const worksTabs = worksScreen.querySelector('.tabs');
const compactHeader = document.createElement('div');
compactHeader.className = 'works-compact';
compactHeader.innerHTML = '<div class="works-compact-nav"><div class="works-compact-left"><button class="works-compact-back" data-page="me" aria-label="返回我"><img src="71b65.svg" alt=""></button><span class="works-compact-name">amoy TINA</span></div><span class="works-search"><img src="feb81.svg" alt="">搜索我的内容</span></div>';
compactHeader.prepend(document.querySelector('#me .status').cloneNode(true));
worksScreen.append(compactHeader);
function syncWorksSticky() {
  if (worksScreen.hidden) return;
  const threshold = worksScreen.querySelector('.details').offsetTop
    + worksScreen.querySelector('.grid').offsetTop - worksTabs.offsetHeight - 88;
  worksScreen.classList.toggle('is-stuck', worksScroll.scrollTop >= threshold);
}
worksScroll.addEventListener('scroll', syncWorksSticky, {passive:true});
new ResizeObserver(syncWorksSticky).observe(worksScroll);
