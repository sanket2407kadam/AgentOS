import json
import os
import urllib.error
import urllib.request
from typing import Any


class AIProviderError(RuntimeError):
    pass


class OpenAIProvider:
    def complete_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key:
            raise AIProviderError(
                'AI is not configured. Set OPENAI_API_KEY in the backend environment, then restart Django.'
            )

        payload = {
            'model': os.getenv('OPENAI_MODEL', 'gpt-4o-mini'),
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_prompt},
            ],
            'response_format': {'type': 'json_object'},
        }
        request = urllib.request.Request(
            'https://api.openai.com/v1/chat/completions',
            data=json.dumps(payload).encode('utf-8'),
            headers={
                'Authorization': f'Bearer {api_key}',
                'Content-Type': 'application/json',
            },
            method='POST',
        )
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                data = json.loads(response.read().decode('utf-8'))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode('utf-8', errors='replace')
            if exc.code == 429:
                raise AIProviderError(
                    'OpenAI has no remaining API credits. Add credits to the OpenAI account '
                    'or configure a different provider key, then retry.'
                ) from exc
            raise AIProviderError(f'AI provider returned HTTP {exc.code}: {body[:500]}') from exc
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            raise AIProviderError(f'AI provider request failed: {exc}') from exc

        try:
            content = data['choices'][0]['message']['content']
            return json.loads(content)
        except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
            raise AIProviderError('AI provider returned an invalid structured response') from exc


class OllamaProvider:
    def complete_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        payload = {
            'model': os.getenv('OLLAMA_MODEL', 'qwen2.5:1.5b'),
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_prompt},
            ],
            'stream': False,
            'format': 'json',
        }
        request = urllib.request.Request(
            f"{os.getenv('OLLAMA_BASE_URL', 'http://127.0.0.1:11434').rstrip('/')}/api/chat",
            data=json.dumps(payload).encode('utf-8'),
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                data = json.loads(response.read().decode('utf-8'))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode('utf-8', errors='replace')
            raise AIProviderError(f'Ollama returned HTTP {exc.code}: {body[:500]}') from exc
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            raise AIProviderError(f'Local AI request failed: {exc}') from exc

        try:
            content = data['message']['content']
            return json.loads(content)
        except (KeyError, TypeError, json.JSONDecodeError) as exc:
            raise AIProviderError('Local AI returned an invalid structured response') from exc


def create_provider():
    if os.getenv('AI_PROVIDER', 'openai').lower() == 'ollama':
        return OllamaProvider()
    return OpenAIProvider()


class OrchestratorService:
    def __init__(self, provider=None):
        self.provider = provider or create_provider()

    def create_plan(self, task_description: str) -> list[dict[str, Any]]:
        system_prompt = (
            'You are AgentOS orchestrator. Analyze the task and return a JSON object '
            'with a "plan" array. Each step must contain title, agent_role, objective, and approval_required.'
        )
        result = self.provider.complete_json(system_prompt, task_description)
        plan = result.get('plan')
        if not isinstance(plan, list) or not all(isinstance(step, dict) for step in plan):
            raise AIProviderError('Invalid orchestration plan')
        return plan

    def execute_task(self, task_description: str, agent=None) -> dict[str, Any]:
        agent_context = ''
        if agent:
            agent_context = (
                f'Act as the "{agent.name}" AI agent. '
                f'Your role is {agent.get_role_display()}. '
                f'Follow these instructions: {agent.system_instructions or agent.description or "Complete the task accurately."}'
            )
        result = self.provider.complete_json(
            'You are an AI task execution agent. '
            f'{agent_context} '
            'Fulfill the user request using your model knowledge. Do not claim to have searched the web, '
            'accessed private files, or used tools. Return a JSON object with "answer" (string), '
            '"plan" (array of objects with "title", "agent_role", "objective"), and '
            '"requires_approval" (boolean). Set requires_approval true only if a real-world '
            'external action is proposed.',
            task_description,
        )
        answer = result.get('answer')
        plan = result.get('plan')
        requires_approval = result.get('requires_approval')
        if (
            not isinstance(answer, str)
            or not answer.strip()
            or not isinstance(plan, list)
            or not all(isinstance(step, dict) for step in plan)
            or not isinstance(requires_approval, bool)
        ):
            raise AIProviderError('AI provider returned an invalid task result')
        return {
            'answer': answer,
            'plan': plan,
            'requires_approval': requires_approval,
        }
