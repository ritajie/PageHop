const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('web/home.html', 'utf8');
const demo = html.match(/<figure id="demo" class="macbook">(.*?)<\/figure>/s)?.[1];
assert.ok(demo, 'Keep the MacBook frame on the homepage');
assert.match(demo, /<a\b[^>]*class="demo-screen"[^>]*href="demo\.html"[^>]*>.*<video\b.*<\/a>/s,
  'The video screen links to the online playground');
const screen = demo.match(/<a\b[^>]*class="demo-screen"[^>]*>(.*?)<\/a>/s)[1];
assert.match(screen, /class="demo-overlay"/);
assert.doesNotMatch(screen, /class="(?:display|laptop-base)"/,
  'The hover target contains only the screen, not the bezel or laptop base');
assert.match(demo, /<div class="display">\s*<a\b.*<\/a>\s*<div class="laptop-base"/s);
assert.match(demo, /data-en="Click to play">点击试玩<\/span>/);
assert.match(demo, /<video\b.*class="laptop-base"/s);
assert.doesNotMatch(html, /frame-picker|data-frame=|searchParams\.\w+\(['"]frame['"]/);
const videos = html.match(/<video\b[^>]*>/gi) ?? [];
assert.equal(videos.length, 1, 'Use one localized video on the homepage');
assert.doesNotMatch(html, /baidu\.gif/i);
const [video] = videos;
for (const flag of ['muted', 'autoplay', 'loop', 'playsinline', 'disablepictureinpicture', 'disableremoteplayback']) {
  assert.match(video, new RegExp('\\s' + flag + '(?=[\\s=>])', 'i'));
}
assert.doesNotMatch(video, /\scontrols(?=[\s=>])/i);

for (const [attr, name] of [[/\ssrc=["']([^"']+)/, 'baidu'], [/\sdata-en-src=["']([^"']+)/, 'google']]) {
  const path = 'assets/' + name + '-demo.mp4';
  assert.equal(video.match(attr)?.[1], path);
  const file = fs.readFileSync('web/' + path);
  assert.ok(file.length < 1_000_000, path + ' must be under 1 MB');
  assert.equal(file.toString('ascii', 4, 8), 'ftyp', path + ' must be an MP4');
}
console.log('MacBook frame, localized looping homepage videos and file sizes passed');
