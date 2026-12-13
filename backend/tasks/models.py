from django.db import models

import uuid
from django.conf import settings
from django.db import models
from organizations.models import Organization
from workflows.models import Workflow


class Task(models.Model):
    class Status(models.TextChoices):
        QUEUED = 'queued', 'Queued'
        PLANNING = 'planning', 'Planning'
        RUNNING = 'running', 'Running'
        APPROVAL = 'approval', 'Awaiting approval'
        COMPLETED = 'completed', 'Completed'
        FAILED = 'failed', 'Failed'
        CANCELLED = 'cancelled', 'Cancelled'

    class Priority(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'
        URGENT = 'urgent', 'Urgent'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='tasks')
    workflow = models.ForeignKey(Workflow, on_delete=models.SET_NULL, null=True, blank=True)
    title = models.CharField(max_length=200)
    description = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.QUEUED)
    priority = models.CharField(max_length=20, choices=Priority.choices, default=Priority.MEDIUM)
    plan = models.JSONField(default=list)
    result = models.JSONField(default=dict)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
