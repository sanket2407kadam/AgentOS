from django.db import models

import uuid
from django.conf import settings
from django.db import models
from organizations.models import Organization


class Agent(models.Model):
    class Role(models.TextChoices):
        ORCHESTRATOR = 'orchestrator', 'Orchestrator'
        RESEARCH = 'research', 'Research'
        ANALYST = 'analyst', 'Data Analyst'
        REPORT = 'report', 'Report Generator'
        QA = 'qa', 'Quality Assurance'
        COMMUNICATION = 'communication', 'Communication'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='agents')
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    role = models.CharField(max_length=30, choices=Role.choices)
    model = models.CharField(max_length=100, default='gpt-4o-mini')
    system_instructions = models.TextField(blank=True)
    execution_limit = models.PositiveIntegerField(default=10)
    enabled = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
