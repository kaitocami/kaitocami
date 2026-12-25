function initializeProductGallery(main, frames) {
  const gallery = main.querySelector('.gallery');
  const strip = gallery.querySelector('.thumbnails');
  const photo = gallery.querySelector('#photo');
  const photoStage = photo.parentElement;
  const position = gallery.querySelector('#position');
  let current = 0;
  let touchStart;

  const thumbs = frames.map(([file], index) => {
    const button = document.createElement('button');
    const thumbnail = document.createElement('img');
    button.type = 'button';
    button.className = 'thumb';
    button.setAttribute('aria-label', 'Фото ' + (index + 1));
    thumbnail.src = 'images/' + file + '-thumb.webp';
    thumbnail.alt = '';
    thumbnail.loading = 'lazy';
    button.append(thumbnail);
    button.addEventListener('click', () => show(index));
    strip.append(button);
    return button;
  });

  function show(index) {
    thumbs[current].removeAttribute('aria-current');
    current = (index + frames.length) % frames.length;
    const [file, alt, canMagnify = true] = frames[current];
    photoStage.classList.toggle('can-magnify', canMagnify);
    if (!canMagnify) photoStage.classList.remove('is-magnified');
    const thumb = thumbs[current];
    photo.src = 'images/' + file + '.jpg';
    photo.alt = alt;
    position.textContent = (current + 1) + ' / ' + frames.length;
    const page = Math.floor(current / 3);
    thumbs.forEach((item, i) => {
      item.classList.toggle('off-page', Math.floor(i / 3) !== page);
    });
    thumb.setAttribute('aria-current', 'true');
    if (thumb.offsetLeft < strip.scrollLeft || thumb.offsetLeft + thumb.offsetWidth > strip.scrollLeft + strip.clientWidth) {
      strip.scrollLeft = thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2;
    }
  }

  gallery.querySelector('#previous').addEventListener('click', () => show(current - 1));
  gallery.querySelector('#next').addEventListener('click', () => show(current + 1));

  gallery.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(current + (event.key === 'ArrowLeft' ? -1 : 1));
      if (event.target.classList.contains('thumb')) thumbs[current].focus({ preventScroll: true });
    }
  });

  photo.addEventListener('touchstart', (event) => {
    touchStart = event.touches.length === 1 ? event.touches[0] : undefined;
  }, { passive: true });

  photo.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const horizontal = touch.clientX - touchStart.clientX;
    const vertical = touch.clientY - touchStart.clientY;
    touchStart = undefined;
    if (Math.abs(horizontal) > Math.max(35, Math.abs(vertical) * 1.5)) {
      show(current + (horizontal < 0 ? 1 : -1));
    }
  }, { passive: true });

  photo.addEventListener('touchcancel', () => { touchStart = undefined; }, { passive: true });

  photoStage.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !photoStage.classList.contains('can-magnify')) return;
    const bounds = photoStage.getBoundingClientRect();
    photoStage.style.setProperty('--zoom-x', `${(event.clientX - bounds.left) / bounds.width * 100}%`);
    photoStage.style.setProperty('--zoom-y', `${(event.clientY - bounds.top) / bounds.height * 100}%`);
    photoStage.classList.add('is-magnified');
  });
  photoStage.addEventListener('pointerleave', () => photoStage.classList.remove('is-magnified'));
  photoStage.addEventListener('pointercancel', () => photoStage.classList.remove('is-magnified'));

  show(0);
}

function initializeProductPage(main) {
  const frameData = main.querySelector('.gallery-frames');
  if (frameData) initializeProductGallery(main, JSON.parse(frameData.textContent));

  const order = main.querySelector('#order');
  if (order) {
    order.addEventListener('submit', (event) => {
      event.preventDefault();
      const size = new FormData(order).get('size');
      const chat = new URL(order.action);
      chat.searchParams.set('text', 'Привет! Хочу купить футболку Arms Deal, размер ' + size + '.');
      window.location.assign(chat.href);
    });
  }

  const videos = main.querySelectorAll('video');
  videos.forEach(video => {
    if (video.dataset.poster) {
      const reveal = () => {
        video.poster = video.dataset.poster;
        delete video.dataset.poster;
      };
      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            reveal();
            observer.disconnect();
          }
        }, { rootMargin: '400px' });
        observer.observe(video);
        video.addEventListener('play', () => observer.disconnect(), { once: true });
      } else {
        reveal();
      }
    }
    const player = document.createElement('div');
    player.className = 'inline-player';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'start-video';
    button.setAttribute('aria-label', 'Воспроизвести видео');
    video.replaceWith(player);
    player.append(video, button);
    video.controls = false;
    video.addEventListener('playing', () => {
      video.controls = true;
      button.remove();
    });
    video.addEventListener('ended', () => {
      video.controls = false;
      video.load();
      button.disabled = false;
      player.append(button);
    });
    button.addEventListener('click', () => {
      button.disabled = true;
      video.play().catch(() => {
        video.controls = true;
        button.remove();
      });
    });
  });
  return () => videos.forEach(video => video.pause());
}
