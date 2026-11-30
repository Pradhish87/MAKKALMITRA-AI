# MAKKALMITRA AI
Your Voice. Your Rights. Your Government.

Independent Build for Bharat Round 2 prototype, not an official government service.

## Run
Install Docker Desktop, extract this folder, open a terminal in it and run:

```sh
docker compose up --build
```

Open http://localhost:8080 in Chrome or Edge. No `.env` or API keys are needed. Docker's initial build needs internet to fetch Python and packages. Allow microphone access. Browser speech recognition may need internet; supported languages and speech output voices depend on browser and device. Typing is an explicitly labelled fallback, not a substitute for the voice demo.

Local alternative: `python -m pip install -r requirements.txt` then `python -m uvicorn app:app --port 8080`.

## Demonstrate
Choose English. Speak “I am a farmer and need pension information”. When asked about cultivable land, say “yes” or “not sure”. Answer the pension question. Review both results, official links, document guidance and local summary preview. Reset and select Tamil; speak “நான் விவசாயி” then “ஆம்”. Test actual speech before recording. Example buttons are text examples, not recorded voice.

## Design and limitations
FastAPI serves a static frontend and a stateless conversation endpoint. The browser sends recognized text and structured conversation state; no database, audio recording, user accounts, external LLM or application submission. Server code does not intentionally persist conversation text; browser speech services may process audio remotely. Do not enter identity numbers or sensitive information. The summary can be downloaded locally. Real calls, SMS and WhatsApp are not implemented. The rules screen only selected conditions, not full eligibility. Pension and scholarship cards are discovery referrals, not scheme-specific eligibility. Tamil support is limited to curated keywords and short answers. No unrestricted chatbot or generative AI. No live government database synchronization.

## Sources
Reviewed 28 November 2026: https://www.pmkisan.gov.in/ (landholding and exclusions), https://www.pmuy.gov.in/Ujjwala2.html (conditions and documents), https://search.myscheme.gov.in/about (discovery). Check official rules before use; catalogue is not automatically updated. No government partnership is claimed.

## Tests
Install `httpx` for tests: `python -m pip install httpx`; run `python -m unittest discover -s tests -v`. Eight tests passed in the development environment; `node --check frontend/app.js` also passed. Docker runtime and microphone recognition were not tested there. Ask a teammate to clone the public repo and run Docker with no `.env` file. Confirm live voice in both languages, microphone-denial handling and summary download.

## Team authorship
This is an AI-assisted reference implementation. Check the event's AI policy, understand the code and make meaningful original contributions. Do not claim AI-generated work as independently authored. The approximately 300-line rule is not satisfied merely by counting generated lines. Publish only if the event permits this assistance.
