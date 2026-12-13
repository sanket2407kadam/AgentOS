"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import include, path
from rest_framework import routers
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from django.http import JsonResponse
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from organizations.models import Organization
from agents.models import Agent
from workflows.models import Workflow
from tasks.models import Task
from django.contrib.auth.models import User
from django.utils import timezone
from datetime import timedelta
from accounts.views import RegisterView, CurrentUserView
from organizations.views import OrganizationViewSet
from agents.views import AgentViewSet
from workflows.views import WorkflowViewSet
from tasks.views import TaskViewSet

router = routers.DefaultRouter()
router.register('organizations', OrganizationViewSet, basename='organization')
router.register('agents', AgentViewSet, basename='agent')
router.register('workflows', WorkflowViewSet, basename='workflow')
router.register('tasks', TaskViewSet, basename='task')


class DashboardMetricsView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        organizations = Organization.objects.filter(memberships__user=request.user)
        tasks = Task.objects.filter(organization__in=organizations)
        agents = Agent.objects.filter(organization__in=organizations)
        workflows = Workflow.objects.filter(organization__in=organizations)
        today = timezone.localdate()
        activity = []
        for offset in range(6, -1, -1):
            day = today - timedelta(days=offset)
            activity.append({
                'name': day.strftime('%a'),
                'completed': tasks.filter(status=Task.Status.COMPLETED, updated_at__date=day).count(),
            })
        return JsonResponse({
            'active_agents': agents.filter(enabled=True).count(),
            'tasks_completed': tasks.filter(status=Task.Status.COMPLETED).count(),
            'running_workflows': workflows.filter(executions__status='running').distinct().count(),
            'pending_tasks': tasks.filter(status=Task.Status.APPROVAL).count(),
            'total_tasks': tasks.count(),
            'organizations': organizations.count(),
            'activity': activity,
        })


class AdminDashboardMetricsView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if not request.user.is_staff:
            return JsonResponse({'detail': 'Admin access required.'}, status=403)
        today = timezone.localdate()
        task_activity = []
        for offset in range(6, -1, -1):
            day = today - timedelta(days=offset)
            task_activity.append({
                'name': day.strftime('%a'),
                'tasks': Task.objects.filter(created_at__date=day).count(),
                'completed': Task.objects.filter(status=Task.Status.COMPLETED, updated_at__date=day).count(),
            })
        recent_tasks = Task.objects.select_related('organization', 'created_by').order_by('-created_at')[:6]
        recent_users = User.objects.order_by('-date_joined')[:5]
        return JsonResponse({
            'users': User.objects.count(),
            'organizations': Organization.objects.count(),
            'agents': Agent.objects.count(),
            'workflows': Workflow.objects.count(),
            'tasks': Task.objects.count(),
            'completed_tasks': Task.objects.filter(status=Task.Status.COMPLETED).count(),
            'pending_tasks': Task.objects.filter(status=Task.Status.APPROVAL).count(),
            'failed_tasks': Task.objects.filter(status=Task.Status.FAILED).count(),
            'active_agents': Agent.objects.filter(enabled=True).count(),
            'active_users': User.objects.filter(is_active=True).count(),
            'staff_users': User.objects.filter(is_staff=True).count(),
            'task_activity': task_activity,
            'recent_tasks': [
                {
                    'id': str(task.id),
                    'title': task.title,
                    'status': task.status,
                    'organization': task.organization.name,
                    'owner': task.created_by.username if task.created_by else 'Unknown',
                    'created_at': task.created_at.isoformat(),
                }
                for task in recent_tasks
            ],
            'recent_users': [
                {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                    'is_staff': user.is_staff,
                    'date_joined': user.date_joined.isoformat(),
                }
                for user in recent_users
            ],
        })


class AIProviderStatusView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        import os
        provider = os.getenv('AI_PROVIDER', 'openai').lower()
        configured = provider == 'ollama' or bool(os.getenv('OPENAI_API_KEY'))
        return JsonResponse({
            'configured': configured,
            'provider': 'Ollama' if provider == 'ollama' else 'OpenAI',
            'model': (
                os.getenv('OLLAMA_MODEL', 'qwen2.5:1.5b')
                if provider == 'ollama'
                else os.getenv('OPENAI_MODEL', 'gpt-4o-mini')
            ),
        })

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/auth/register/', RegisterView.as_view()),
    path('api/v1/auth/me/', CurrentUserView.as_view()),
    path('api/v1/auth/login/', TokenObtainPairView.as_view()),
    path('api/v1/auth/refresh/', TokenRefreshView.as_view()),
    path('api/v1/analytics/dashboard/', DashboardMetricsView.as_view()),
    path('api/v1/analytics/admin-dashboard/', AdminDashboardMetricsView.as_view()),
    path('api/v1/ai/status/', AIProviderStatusView.as_view()),
    path('api/v1/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/v1/docs/', SpectacularSwaggerView.as_view(url_name='schema')),
    path('api/v1/', include(router.urls)),
]
