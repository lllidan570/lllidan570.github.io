const motion = matchMedia('(prefers-reduced-motion: reduce)');
const videos = document.querySelectorAll('video[data-video]');

const observer = new IntersectionObserver(entries => {
  for (const { target: video, isIntersecting } of entries) {
    if (!isIntersecting || motion.matches) {
      video.pause();
      continue;
    }
    if (!video.src) video.src = video.dataset.video;
    video.play().catch(() => {});
  }
}, { threshold: 0.05 });

for (const video of videos) {
  video.addEventListener('playing', () => video.classList.add('is-playing'));
  video.addEventListener('error', () => video.classList.remove('is-playing'));
  video.addEventListener('timeupdate', () => {
    if (!Number.isFinite(video.duration)) return;
    video.classList.toggle('is-playing', video.duration - video.currentTime > 0.5);
  });
}

function updateMotionPreference() {
  observer.disconnect();
  for (const video of videos) {
    if (motion.matches) {
      video.pause();
      video.classList.remove('is-playing');
    } else {
      observer.observe(video);
    }
  }
}

motion.addEventListener('change', updateMotionPreference);
updateMotionPreference();
