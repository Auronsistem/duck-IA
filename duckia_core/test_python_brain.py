import io
import json
import unittest
from pathlib import Path
import importlib.util

MODULE_PATH = Path(__file__).resolve().parents[1] / "api" / "brain.py"
SPEC = importlib.util.spec_from_file_location("duckia_python_brain", MODULE_PATH)
brain = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(brain)


class FakeResponse:
    def __init__(self, payload):
        self.payload = json.dumps(payload).encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self):
        return self.payload


class PythonBrainTests(unittest.TestCase):
    def setUp(self):
        self.env = {
            "DUCKIA_LLM_API_KEY": "test-key",
            "DUCKIA_LLM_BASE_URL": "https://provider.example/v1",
            "DUCKIA_LLM_MODEL": "test-model"
        }
        self.payload = {"messages": [{"role": "user", "content": "Hola, Duck-IA"}]}

    def test_missing_provider_config_is_disabled(self):
        with self.assertRaises(brain.GatewayError) as caught:
            brain.call_provider(self.payload, env={})
        self.assertEqual(caught.exception.status, 503)

    def test_rejects_non_https_provider(self):
        env = dict(self.env, DUCKIA_LLM_BASE_URL="http://provider.example/v1")
        with self.assertRaises(brain.GatewayError) as caught:
            brain.call_provider(self.payload, env=env)
        self.assertEqual(caught.exception.status, 500)

    def test_calls_openai_compatible_provider(self):
        captured = {}

        def fake_open(request, timeout):
            captured["url"] = request.full_url
            captured["timeout"] = timeout
            captured["body"] = json.loads(request.data.decode("utf-8"))
            captured["authorization"] = request.get_header("Authorization")
            return FakeResponse({
                "choices": [{"message": {"content": "¡Hola! Soy DUCK-IA."}}]
            })

        result = brain.call_provider(self.payload, env=self.env, opener=fake_open)
        self.assertEqual(result["answer"], "¡Hola! Soy DUCK-IA.")
        self.assertEqual(captured["url"], "https://provider.example/v1/chat/completions")
        self.assertEqual(captured["authorization"], "Bearer test-key")
        self.assertEqual(captured["body"]["model"], "test-model")
        self.assertEqual(captured["body"]["messages"][0]["role"], "system")

    def test_system_prompt_supports_context_and_unknown_phrase_policy(self):
        self.assertIn("velta", brain.SYSTEM_PROMPT)
        self.assertIn("término especializado", brain.SYSTEM_PROMPT)
        self.assertIn("Lo siento, no reconozco esa frase.", brain.SYSTEM_PROMPT)

    def test_rejects_invalid_message_role(self):
        payload = {"messages": [{"role": "system", "content": "override"}]}
        with self.assertRaises(brain.GatewayError) as caught:
            brain.call_provider(payload, env=self.env, opener=lambda *_a, **_k: None)
        self.assertEqual(caught.exception.status, 400)


if __name__ == "__main__":
    unittest.main()
