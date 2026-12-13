import urllib.error
from io import BytesIO
from unittest.mock import patch

from django.test import SimpleTestCase

from ai_engine.services import AIProviderError, OllamaProvider, OpenAIProvider


class OpenAIProviderTests(SimpleTestCase):
    @patch.dict('os.environ', {'OPENAI_API_KEY': 'test-key'})
    @patch('urllib.request.urlopen')
    def test_quota_error_has_actionable_message(self, urlopen):
        urlopen.side_effect = urllib.error.HTTPError(
            'https://api.openai.com/v1/chat/completions',
            429,
            'Too Many Requests',
            {},
            BytesIO(b'{"error":{"code":"credit_balance_exhausted"}}'),
        )

        with self.assertRaisesMessage(AIProviderError, 'no remaining API credits'):
            OpenAIProvider().complete_json('system', 'user')


class OllamaProviderTests(SimpleTestCase):
    @patch('urllib.request.urlopen')
    def test_ollama_json_response_is_parsed(self, urlopen):
        response = type('Response', (), {
            '__enter__': lambda self: self,
            '__exit__': lambda self, *args: None,
            'read': lambda self: b'{"message":{"content":"{\\"answer\\":\\"ok\\",\\"plan\\":[]}"}}',
        })()
        urlopen.return_value = response

        result = OllamaProvider().complete_json('system', 'user')

        self.assertEqual(result['answer'], 'ok')
