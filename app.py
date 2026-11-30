import json
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).parent
SCHEMES = json.loads((ROOT / 'data/schemes.json').read_text(encoding='utf-8'))
app = FastAPI(title='MAKKALMITRA AI')

class Turn(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    language: str = 'en'
    pending: list[str] = Field(default_factory=list, max_length=4)
    answers: dict[str, str] = Field(default_factory=dict)
    selected: list[str] = Field(default_factory=list, max_length=4)


def localized(scheme, key, language):
    return scheme.get(key + '_ta', scheme[key]) if language == 'ta' else scheme[key]


def find_topics(text):
    normalized = text.casefold()
    return [s['id'] for s in SCHEMES if any(k in normalized for k in s['keywords'])]


def parse_answer(text):
    value = text.casefold().strip().strip('.,!?')
    if value in {'yes', 'yes i do', 'yes i am', 'ஆம்', 'ஆமாம்', 'ஆமா', 'உள்ளது', 'இருக்கு'}:
        return 'yes'
    if value in {'no', 'no i do not', 'no i am not', 'இல்லை', 'இல்ல'}:
        return 'no'
    if value in {'skip', 'not sure', 'unknown', 'தெரியவில்லை', 'தவிர்'}:
        return 'unknown'
    return None


def get_scheme(key):
    return next((s for s in SCHEMES if s['id'] == key), None)


def result(key, answer, language):
    scheme = get_scheme(key)
    statuses = {
        'yes': ('Potential match', 'சாத்தியமான பொருத்தம்'),
        'no': ('Condition not met', 'நிபந்தனை பொருந்தவில்லை'),
        'unknown': ('Needs verification', 'சரிபார்ப்பு தேவை'),
    }
    status = statuses[answer][language == 'ta']
    if key in {'pension', 'student'}:
        status = 'தகவல் தேடல்' if language == 'ta' else 'Discovery referral'
    return {
        'name': scheme['ta'] if language == 'ta' else scheme['name'],
        'status': status,
        'benefit': localized(scheme, 'benefit', language),
        'documents': localized(scheme, 'documents', language),
        'caveat': localized(scheme, 'caveat', language),
        'url': scheme['url'],
    }


def conversation(turn):
    lang = turn.language
    if lang not in {'en', 'ta'}:
        raise HTTPException(400, 'Unsupported language')
    ta = lang == 'ta'
    valid = {s['id'] for s in SCHEMES}
    selected = list(dict.fromkeys(x for x in turn.selected if x in valid))
    answers = {k: v for k, v in turn.answers.items() if k in selected and v in {'yes','no','unknown'}}
    pending = [k for k in selected if k not in answers]
    if pending:
        answer = parse_answer(turn.text)
        if answer is None:
            reply = ('ஆம், இல்லை அல்லது தெரியவில்லை என்று சொல்லுங்கள். ' if ta else 'Please say yes, no or not sure. ')
            reply += localized(get_scheme(pending[0]), 'question', lang)
            return dict(reply=reply, selected=selected, answers=answers, pending=pending, results=[])
        answers[pending.pop(0)] = answer
    else:
        selected = find_topics(turn.text)
        answers = {}
        pending = selected.copy()
    if pending:
        reply = localized(get_scheme(pending[0]), 'question', lang)
        results = []
    elif selected:
        results = [result(k, answers[k], lang) for k in selected]
        reply = ('உங்களுக்கு தொடர்புடைய தகவல்கள் கீழே உள்ளன. இறுதி தகுதியை அதிகாரப்பூர்வ தளத்தில் சரிபார்க்கவும்.' if ta else 'Your guidance is ready. Please check final eligibility on the official portals.')
    else:
        results = []
        reply = ('விவசாயம், ஓய்வூதியம், கல்வி உதவித்தொகை அல்லது சமையல் எரிவாயு பற்றி சொல்லுங்கள்.' if ta else 'Tell me about farming, pensions, scholarships or cooking gas. For other needs, visit myScheme.')
    return dict(reply=reply, selected=selected, answers=answers, pending=pending, results=results)


@app.post('/api/turn')
def next_turn(turn: Turn):
    return conversation(turn)


@app.get('/api/health')
def health():
    return {'status':'ok', 'catalogue':len(SCHEMES)}


app.mount('/', StaticFiles(directory=ROOT / 'frontend', html=True), name='frontend')
