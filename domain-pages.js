import { winterPrint } from './domain-landscape.js?v=16';

(() => {
  const reader = document.querySelector('#reader');
  const stage = document.querySelector('#stage');
  const sections = [...reader.querySelectorAll('section')];
  const links = [...reader.querySelectorAll('nav a')];
  const next = reader.querySelector('.next');
  const art = winterPrint(reader);
  let current = -1, previousFocus;

  function route() {
    const index = sections.findIndex(s=>'#'+s.id===location.hash);
    if (index === current) return;
    const opening = current<0;
    current=index;
    if (index<0) {
      art.hide();
      reader.classList.remove('visible');
      stage.inert=false;
      stage.dispatchEvent(new Event("resume"));
      document.title='Roy Tsai';
      previousFocus?.focus({preventScroll:true});
      return;
    }
    if (opening) {
      previousFocus=document.activeElement;
      stage.dispatchEvent(new Event('reading'));
      stage.inert=true;
    }
    const following=links[(index+1)%links.length];
    next.href=following.href;
    next.querySelector('b').textContent=following.textContent;
    links.forEach((link,i)=>i===index ? link.setAttribute('aria-current','page') : link.removeAttribute('aria-current'));
    sections.forEach((s,i)=>s.classList.toggle('selected',i===index));
    document.title=links[index].textContent+' — Roy Tsai';
    reader.classList.add('visible');
    reader.scrollTop=0;
    requestAnimationFrame(()=>{ reader.scrollTop=0; });
    sections[index].focus({preventScroll:true});
    art.show(index);
  }
  // A reader visit is a single history entry, so Back always restores the scene.
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');
    if(!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if(link.hash==='#stage') {
      if(history.state?.fromScene) history.back();
      else { history.replaceState(null,'',location.pathname+location.search); route(); }
    } else {
      if(current<0) history.pushState({fromScene:true},'',link.hash);
      else history.replaceState(history.state,'',link.hash);
      route();
    }
  });
  addEventListener('keydown',e=>{
    if(e.key==='Escape' && current>=0 && !reader.querySelector('dialog').open) {
      e.stopImmediatePropagation();
      reader.querySelector('.return').click();
    }
  },true);
  addEventListener('hashchange',route);
  addEventListener('popstate',route);
  route();
})();
