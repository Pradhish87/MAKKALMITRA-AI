'use strict';
const el = id => document.getElementById(id);
const language = el('language');
const mic = el('mic');
const status = el('status');
const chat = el('chat');
const results = el('results');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let state = {selected: [], pending: [], answers: {}};
let cards = [];
let busy = false;
let recognition = null;
let generation = 0;
const tamil = () => language.value === 'ta';
const tr = (en, ta) => tamil() ? ta : en;

function bubble(text, role) {
  const item = document.createElement('div');
  item.className = 'bubble ' + role;
  item.textContent = text;
  chat.append(item);
  chat.scrollTop = chat.scrollHeight;
}

function speak(text) {
  if (!el('speech').checked || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = tamil() ? 'ta-IN' : 'en-IN';
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find(v => v.lang.toLowerCase() === utterance.lang.toLowerCase()) || voices.find(v => v.lang.startsWith(language.value));
  if (voice) utterance.voice = voice;
  else if (tamil()) {
    status.textContent = 'Tamil speech output voice unavailable on this device.';
    return;
  }
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

function node(tag, text, parent, cls) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (cls) item.className = cls;
  parent.append(item);
  return item;
}

function renderCards(items) {
  cards = items;
  results.replaceChildren();
  el('preview').hidden = true;
  el('download').hidden = true;
  el('summary').disabled = !items.length;
  if (!items.length) {
    node('div', tr('Your guidance will appear here.', 'உங்கள் வழிகாட்டுதல் இங்கே தோன்றும்.'), results, 'empty');
    return;
  }
  for (const item of items) {
    const card = node('article', '', results, 'result');
    node('h3', item.name, card);
    node('span', item.status, card, 'status');
    node('p', item.benefit, card);
    node('strong', tr('Documents to check', 'சரிபார்க்க வேண்டிய ஆவணங்கள்'), card);
    const list = node('ul', '', card);
    for (const doc of item.documents) node('li', doc, list);
    node('p', item.caveat, card);
    const link = node('a', tr('Official information and application guidance', 'அதிகாரப்பூர்வ தகவல் மற்றும் விண்ணப்ப வழிகாட்டுதல்'), card);
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
}

function setBusy(value) {
  busy = value;
  mic.disabled = value || !Recognition;
  el('send').disabled = value;
  for (const button of document.querySelectorAll('[data-example]')) button.disabled = value;
}

async function submit(text) {
  text = text.trim();
  if (!text || busy) return;
  if (text.length > 500) {
    status.textContent = 'Please use fewer than 500 characters.';
    return;
  }
  if (recognition) recognition.abort();
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  const requestGeneration = generation;
  setBusy(true);
  bubble(text, 'user');
  el('message').value = '';
  status.textContent = tr('Finding guidance…', 'தகவல் தேடுகிறது…');
  try {
    const response = await fetch('/api/turn', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...state, language: language.value, text})
    });
    if (!response.ok) throw new Error('Request failed');
    const data = await response.json();
    if (requestGeneration !== generation) return;
    state = {selected: data.selected, pending: data.pending, answers: data.answers};
    bubble(data.reply, 'assistant');
    renderCards(data.results);
    status.textContent = tr('Ready', 'தயார்');
    speak(data.reply);
  } catch (error) {
    if (requestGeneration !== generation) return;
    status.textContent = tr('Service unavailable. Please retry.', 'சேவை கிடைக்கவில்லை. மீண்டும் முயற்சிக்கவும்.');
    el('message').value = text;
  } finally {
    if (requestGeneration === generation) setBusy(false);
  }
}

function startVoice() {
  if (!Recognition || busy || recognition) return;
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  const current = new Recognition();
  recognition = current;
  current.lang = tamil() ? 'ta-IN' : 'en-IN';
  current.interimResults = false;
  current.continuous = false;
  current.onstart = () => {
    mic.classList.add('listening');
    status.textContent = tr('Listening…', 'கேட்கிறது…');
  };
  current.onresult = event => {
    if (recognition !== current) return;
    const text = event.results[0][0].transcript;
    submit(text);
  };
  current.onerror = event => {
    if (recognition !== current || event.error === 'aborted') return;
    status.textContent = tr('Voice unavailable: check microphone, browser or network. Typing is available.', 'குரல் சேவை கிடைக்கவில்லை. தட்டச்சு செய்யலாம்.');
  };
  current.onend = () => {
    if (recognition !== current) return;
    recognition = null;
    mic.classList.remove('listening');
    if (status.textContent === 'Listening…' || status.textContent === 'கேட்கிறது…') status.textContent = tr('Ready', 'தயார்');
  };
  try { current.start(); }
  catch (error) {
    recognition = null;
    status.textContent = 'Unable to start microphone. Please retry or type.';
  }
}

function reset() {
  generation += 1;
  if (recognition) recognition.abort();
  recognition = null;
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  mic.classList.remove('listening');
  state = {selected: [], pending: [], answers: {}};
  chat.replaceChildren();
  el('message').value = '';
  document.documentElement.lang = language.value;
  el('miclabel').textContent = tr('Tap to speak', 'பேச அழுத்தவும்');
  el('calltitle').textContent = tr('Talk to Mitra', 'மித்ராவிடம் பேசுங்கள்');
  el('resulttitle').textContent = tr('Your next steps', 'அடுத்த படிகள்');
  bubble(tr('Hello! Tell me about farming, pension, education or cooking gas assistance.', 'வணக்கம்! விவசாயம், ஓய்வூதியம், கல்வி அல்லது சமையல் எரிவாயு உதவி பற்றி சொல்லுங்கள்.'), 'assistant');
  renderCards([]);
  status.textContent = Recognition ? tr('Ready', 'தயார்') : 'Speech recognition unavailable. Use typing fallback.';
  setBusy(false);
}

function summaryText() {
  return ['MAKKALMITRA AI — guidance preview (not an official decision)', ...cards.map(c => [c.name, c.status, c.benefit, ...c.documents, c.caveat, c.url].join('\n'))].join('\n\n');
}

el('form').addEventListener('submit', event => {
  event.preventDefault();
  submit(el('message').value);
});
mic.addEventListener('click', startVoice);
el('reset').addEventListener('click', reset);
language.addEventListener('change', reset);
el('speech').addEventListener('change', () => {
  if (!el('speech').checked && window.speechSynthesis) window.speechSynthesis.cancel();
});
for (const button of document.querySelectorAll('[data-example]')) {
  button.addEventListener('click', () => submit(tamil() ? button.dataset.ta : button.dataset.example));
}
el('summary').addEventListener('click', () => {
  el('preview').textContent = summaryText();
  el('preview').hidden = false;
  el('download').hidden = false;
});
el('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([summaryText()], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'makkalmitra-guidance.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
reset();
