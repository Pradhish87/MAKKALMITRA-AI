import unittest
from fastapi.testclient import TestClient
from app import app

client = TestClient(app)

class TestMitra(unittest.TestCase):
    def turn(self, text, lang='en', state=None):
        payload = {k: state[k] for k in ('selected','answers','pending')} if state else {}
        response = client.post('/api/turn', json={**payload,'text':text,'language':lang})
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_home(self):
        self.assertIn('MAKKALMITRA', client.get('/').text)
        self.assertEqual(client.get('/api/health').json()['catalogue'], 4)

    def test_multiple(self):
        a = self.turn('farmer and pension')
        self.assertEqual(a['pending'], ['kisan','pension'])
        b = self.turn('yes', state=a)
        c = self.turn('yes', state=b)
        self.assertEqual(len(c['results']), 2)
        self.assertEqual(c['results'][0]['status'], 'Potential match')
        self.assertEqual(c['results'][1]['status'], 'Discovery referral')

    def test_tamil(self):
        a = self.turn('விவசாயி', 'ta')
        b = self.turn('ஆம்', 'ta', a)
        self.assertEqual(b['results'][0]['status'], 'சாத்தியமான பொருத்தம்')

    def test_no(self):
        a = self.turn('gas')
        b = self.turn('no', state=a)
        self.assertEqual(b['results'][0]['status'], 'Condition not met')

    def test_uncertain(self):
        a = self.turn('farmer')
        b = self.turn('not sure', state=a)
        self.assertEqual(b['results'][0]['status'], 'Needs verification')

    def test_retry(self):
        a = self.turn('farmer')
        b = self.turn('maybe tomorrow', state=a)
        self.assertEqual(b['pending'], ['kisan'])
        self.assertEqual(b['results'], [])

    def test_unknown(self):
        self.assertEqual(self.turn('transport')['results'], [])

    def test_bad_request(self):
        self.assertEqual(client.post('/api/turn',json={'text':'','language':'en'}).status_code,422)
        self.assertEqual(client.post('/api/turn',json={'text':'farmer','language':'xx'}).status_code,400)

if __name__ == '__main__':
    unittest.main()
