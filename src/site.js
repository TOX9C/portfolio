// The parts of the page that work with or without the film: demos, the Baghdad clock, and starting the film itself.
const $ = (q) => document.querySelector(q),
  root = document.documentElement;
const DEMOS = {
  macaw: [
    'Macaw',
    'Apollo clicks Give control beside Dana’s name. Both named cursors stay visible as Dana types in the shared release notes.',
  ],
  switchyard: [
    'Switchyard',
    'Switchyard sends requests for the same model to three accounts. New calls appear in the log, then the dashboard highlights when each quota resets.',
  ],
  athenas: [
    'Athenas Core',
    'A release notes task joins the queue. One coordinator delegates to two builders, and a builder asks for a code review in the activity feed.',
  ],
};

const dialog = $('dialog'),
  video = $('dialog video'),
  OPEN = 750,
  CLOSE = 420;
let settle;
for (const button of document.querySelectorAll('[data-demo]'))
  button.addEventListener('click', () => {
    const name = button.dataset.demo,
      file = `assets/video/${name}${innerWidth < 700 ? '-mobile' : ''}`,
      [title, text] = DEMOS[name];
    $('#demo-title').textContent = title;
    $('#demo-text').textContent = text;
    video.poster = `${file}.webp`;
    video.src = `${file}.mp4`;
    dialog.showModal();
    video.play().catch(() => {});
    settle = setTimeout(() => dialog.classList.add('settled'), OPEN);
  });
const leave = () => {
  clearTimeout(settle);
  if (!dialog.open || dialog.classList.contains('leaving')) return;
  dialog.classList.remove('settled');
  dialog.classList.add('leaving');
  setTimeout(() => dialog.close(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : CLOSE);
};
$('#demo-close').addEventListener('click', leave);
dialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  leave();
});
dialog.addEventListener('close', () => {
  clearTimeout(settle);
  dialog.classList.remove('leaving', 'settled');
  video.pause();
  video.removeAttribute('src');
  video.load();
});

const clock = $('#clock'),
  format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', hour: '2-digit', minute: '2-digit' });
const tick = () => {
  clock.textContent = format.format(new Date());
};
tick();
setInterval(tick, 15000);

if (root.classList.contains('film')) {
  // Play can be pressed while the film is still loading; it starts as soon as it can.
  if (new URLSearchParams(location.search).get('film') === 'play') root.classList.add('cued');
  $('#cover').addEventListener('click', () => {
    if (root.classList.contains('ready')) return;
    root.classList.add('cued');
    // Browsers only allow sound that starts inside a press, so open it now and let the film take over.
    try {
      window.__audio ??= new AudioContext({ sampleRate: 44100 });
      window.__audio.resume().catch(() => {});
    } catch {
      // No sound here; the film still plays.
    }
  });
  const script = document.createElement('script');
  script.src = 'assets/js/film.js';
  script.onerror = () => root.classList.remove('film');
  document.body.append(script);
}
