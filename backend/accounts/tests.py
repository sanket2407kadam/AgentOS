from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient

from organizations.models import Organization, OrganizationMembership


class RegistrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_registration_creates_user_workspace_membership_and_tokens(self):
        response = self.client.post('/api/v1/auth/register/', {
            'username': 'new-user',
            'email': 'new-user@example.com',
            'password': 'Strong!Passphrase2026',
        })

        self.assertEqual(response.status_code, 201)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        user = User.objects.get(username='new-user')
        organization = Organization.objects.get(name="new-user's Workspace")
        self.assertTrue(OrganizationMembership.objects.filter(
            organization=organization,
            user=user,
            role=OrganizationMembership.Role.ADMIN,
        ).exists())
        self.assertEqual(organization.agents.count(), 3)

    def test_registration_does_not_create_user_when_password_is_rejected(self):
        response = self.client.post('/api/v1/auth/register/', {
            'username': 'new-user',
            'email': 'new-user@example.com',
            'password': 'password',
        })

        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(username='new-user').exists())
        self.assertFalse(Organization.objects.exists())
