from unittest.mock import patch

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from organizations.models import Organization, OrganizationMembership
from agents.models import Agent
from tasks.models import Task


class TaskExecutionApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='task-owner', password='StrongPass123!')
        self.organization = Organization.objects.create(name='Owner workspace', slug='owner-workspace')
        OrganizationMembership.objects.create(
            organization=self.organization,
            user=self.user,
            role=OrganizationMembership.Role.ADMIN,
        )
        self.client.force_authenticate(self.user)

    def test_user_cannot_create_task_in_another_tenant(self):
        other_user = User.objects.create_user(username='other-owner', password='StrongPass123!')
        other_organization = Organization.objects.create(name='Other workspace', slug='other-workspace')
        OrganizationMembership.objects.create(
            organization=other_organization,
            user=other_user,
            role=OrganizationMembership.Role.ADMIN,
        )

        response = self.client.post('/api/v1/tasks/', {
            'organization': str(other_organization.id),
            'title': 'Cross-tenant task',
            'description': 'This must not be accepted',
        })

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Task.objects.exists())

    @patch.dict('os.environ', {}, clear=True)
    def test_missing_ai_key_is_reported_as_failed_not_success(self):
        task = Task.objects.create(
            organization=self.organization,
            title='Run with no provider key',
            description='Return a useful answer',
            created_by=self.user,
        )

        response = self.client.post(f'/api/v1/tasks/{task.id}/run/')

        task.refresh_from_db()
        self.assertEqual(response.status_code, 503)
        self.assertEqual(task.status, Task.Status.FAILED)
        self.assertIn('OPENAI_API_KEY', task.result['error'])

    @patch('tasks.views.OrchestratorService')
    def test_ai_result_is_persisted_as_completed_task(self, orchestrator):
        orchestrator.return_value.execute_task.return_value = {
            'answer': 'The generated answer.',
            'plan': [{'title': 'Analyze request', 'agent_role': 'analyst', 'objective': 'Analyze the input.'}],
            'requires_approval': False,
        }
        task = Task.objects.create(
            organization=self.organization,
            title='Run with configured provider',
            description='Return a useful answer',
            created_by=self.user,
        )

        response = self.client.post(f'/api/v1/tasks/{task.id}/run/')

        task.refresh_from_db()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(task.status, Task.Status.COMPLETED)
        self.assertEqual(task.result['answer'], 'The generated answer.')

    @patch('tasks.views.OrchestratorService')
    def test_task_run_uses_selected_enabled_agent(self, orchestrator):
        agent = Agent.objects.create(
            organization=self.organization,
            name='Research Assistant',
            role=Agent.Role.RESEARCH,
            description='Research and summarize.',
            system_instructions='Use concise evidence-based answers.',
            created_by=self.user,
        )
        orchestrator.return_value.execute_task.return_value = {
            'answer': 'Agent-generated answer.',
            'plan': [],
            'requires_approval': False,
        }
        task = Task.objects.create(
            organization=self.organization,
            title='Run with an agent',
            description='Research this topic',
            created_by=self.user,
        )

        response = self.client.post(f'/api/v1/tasks/{task.id}/run/', {'agent_id': str(agent.id)})

        self.assertEqual(response.status_code, 200)
        orchestrator.return_value.execute_task.assert_called_once_with(task.description, agent)

    @patch('tasks.views.OrchestratorService')
    def test_task_run_rejects_agent_from_another_workspace(self, orchestrator):
        other_organization = Organization.objects.create(name='Other', slug='other')
        agent = Agent.objects.create(
            organization=other_organization,
            name='Other agent',
            role=Agent.Role.ANALYST,
        )
        task = Task.objects.create(
            organization=self.organization,
            title='Run with an invalid agent',
            description='Do this',
            created_by=self.user,
        )

        response = self.client.post(f'/api/v1/tasks/{task.id}/run/', {'agent_id': str(agent.id)})

        self.assertEqual(response.status_code, 400)
        task.refresh_from_db()
        self.assertEqual(task.status, Task.Status.QUEUED)
        orchestrator.return_value.execute_task.assert_not_called()
