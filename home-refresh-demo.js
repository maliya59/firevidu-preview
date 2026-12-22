window.HOME_REFRESH_SCRIPT_LOADED=true;
(function(){
  'use strict';

  const THRESHOLD = 90;
  const REFRESH_DURATION = 1200;
  const COMPLETE_DURATION = 260;

  function createMarkup(){
    const layer = document.createElement('div');
    layer.className = 'home-refresh-demo';
    layer.setAttribute('role', 'status');
    layer.setAttribute('aria-live', 'polite');
    layer.setAttribute('aria-label', '下拉刷新演示区域');
    layer.innerHTML = `
      <div class="home-refresh-visual" aria-hidden="true">
        <svg class="home-refresh-svg" viewBox="0 0 120 100" focusable="false">
          <defs>
            <linearGradient id="home-refresh-star-fill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#fff9ff"/>
              <stop offset="0.48" stop-color="#eed8ff"/>
              <stop offset="1" stop-color="#c992ff"/>
            </linearGradient>
            <filter id="home-refresh-star-glow" x="-90%" y="-90%" width="280%" height="280%">
              <feGaussianBlur stdDeviation="5.5" result="blur"/>
            </filter>
            <filter id="home-refresh-orbit-glow" x="-40%" y="-120%" width="180%" height="340%">
              <feGaussianBlur stdDeviation="2.2" result="blur"/>
            </filter>
          </defs>
          <g class="home-refresh-orbit-group">
            <ellipse class="home-refresh-orbit-glow" cx="60" cy="50" rx="51" ry="17" transform="rotate(-25 60 50)"/>
            <ellipse class="home-refresh-orbit" cx="60" cy="50" rx="51" ry="17" transform="rotate(-25 60 50)"/>
          </g>
          <g class="home-refresh-star-group">
            <path class="home-refresh-star-glow" d="M60 9 C64 28 72 37 101 50 C72 53 64 63 60 91 C56 63 48 53 19 50 C48 37 56 28 60 9 Z"/>
            <path class="home-refresh-star" d="M60 9 C64 28 72 37 101 50 C72 53 64 63 60 91 C56 63 48 53 19 50 C48 37 56 28 60 9 Z"/>
          </g>
        </svg>
      </div>
      <span class="home-refresh-label">下拉刷新</span>
    `;
    return layer;
  }

  function setText(layer, value){
    const label = layer.querySelector('.home-refresh-label');
    if(label) label.textContent = value;
    layer.setAttribute('aria-label', value);
  }

  function setPull(layer, distance){
    const progress = Math.max(0, Math.min(1, distance / THRESHOLD));
    layer.style.setProperty('--pull-distance', distance.toFixed(2) + 'px');
    layer.style.setProperty('--pull-progress', progress.toFixed(3));
    layer.classList.toggle('is-visible', progress > 0);
    layer.classList.toggle('is-ready', distance >= THRESHOLD);
    setText(layer, distance >= THRESHOLD ? '松手刷新' : '下拉刷新');
  }

  function complete(layer){
    layer.classList.remove('is-refreshing', 'is-ready', 'is-pulling');
    layer.classList.add('is-complete');
    setText(layer, '刷新完成');
    window.setTimeout(function(){
      layer.classList.remove('is-complete', 'is-visible');
      layer.style.setProperty('--pull-distance', '0px');
      layer.style.setProperty('--pull-progress', '0');
      setText(layer, '下拉刷新');
    }, COMPLETE_DURATION + 40);
  }

  function refresh(layer){
    if(layer.classList.contains('is-refreshing')) return;
    layer.classList.remove('is-pulling', 'is-ready', 'is-complete');
    layer.classList.add('is-visible', 'is-refreshing');
    layer.style.setProperty('--pull-distance', THRESHOLD + 'px');
    layer.style.setProperty('--pull-progress', '1');
    setText(layer, '正在刷新，发现新模板...');
    window.setTimeout(function(){ complete(layer); }, REFRESH_DURATION);
  }

  function installHomeRefresh(root){
    if(!root || root.querySelector('.home-refresh-demo')) return;
    const layer = createMarkup();
    root.appendChild(layer);
    let startY = 0;
    let distance = 0;
    let dragging = false;
    let autoPlayed = false;

    layer.addEventListener('pointerdown', function(event){
      if(event.button !== 0 || layer.classList.contains('is-refreshing')) return;
      dragging = true;
      startY = event.clientY;
      distance = 0;
      layer.classList.add('is-pulling');
      layer.setPointerCapture?.(event.pointerId);
      setPull(layer, 0);
      event.preventDefault();
    });

    layer.addEventListener('pointermove', function(event){
      if(!dragging) return;
      const delta = event.clientY - startY;
      distance = Math.max(0, Math.min(126, delta));
      setPull(layer, distance);
      event.preventDefault();
    });

    function release(event){
      if(!dragging) return;
      dragging = false;
      layer.releasePointerCapture?.(event.pointerId);
      if(distance >= THRESHOLD){
        refresh(layer);
      }else{
        layer.classList.remove('is-pulling', 'is-ready');
        layer.classList.add('is-settling');
        setText(layer, '下拉刷新');
        window.setTimeout(function(){
          layer.classList.remove('is-settling', 'is-visible');
          layer.style.setProperty('--pull-distance', '0px');
          layer.style.setProperty('--pull-progress', '0');
        }, 180);
      }
      event.preventDefault();
    }
    layer.addEventListener('pointerup', release);
    layer.addEventListener('pointercancel', release);

    // 自动播放一次，打开原型即可看到与参考图一致的刷新状态。之后仍可手动下拉重播。
    window.setTimeout(function(){
      if(autoPlayed || !document.body.contains(layer)) return;
      autoPlayed = true;
      refresh(layer);
    }, 420);

    layer.replay = function(){ refresh(layer); };
    window.__HOME_REFRESH_DEMO__ = { layer, replay: layer.replay };
  }

  window.installHomeRefresh = installHomeRefresh;
})();
