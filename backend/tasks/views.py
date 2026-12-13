from rest_framework import serializers, viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from ai_engine.services import AIProviderError, OrchestratorService
from agents.models import Agent
from .models import Task


class TaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = '__all__'
        read_only_fields = ('plan', 'result', 'status', 'created_by')

    def validate_organization(self, organization):
        if not organization.memberships.filter(user=self.context['request'].user).exists():
            raise serializers.ValidationError('You are not a member of this organization.')
        return organization


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = (IsAuthenticated,)

    def get_queryset(self):
        return Task.objects.filter(organization__memberships__user=self.request.user).order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, status=Task.Status.QUEUED)

    @action(detail=True, methods=['post'])
    def run(self, request, pk=None):
        task = self.get_object()
        if task.status not in (Task.Status.QUEUED, Task.Status.FAILED):
            return Response(
                {'detail': f'Task cannot run while status is "{task.status}".'},
                status=status.HTTP_409_CONFLICT,
            )
        task.status = Task.Status.RUNNING
        task.save(update_fields=['status', 'updated_at'])
        try:
            agent = None
            agent_id = request.data.get('agent_id')
            if agent_id:
                agent = Agent.objects.filter(
                    id=agent_id,
                    organization=task.organization,
                    enabled=True,
                ).first()
                if agent is None:
                    raise ValidationError({'agent_id': 'Select an enabled agent from this workspace.'})
            result = OrchestratorService().execute_task(task.description, agent)
        except ValidationError as exc:
            task.status = Task.Status.QUEUED
            task.save(update_fields=['status', 'updated_at'])
            return Response(exc.detail, status=status.HTTP_400_BAD_REQUEST)
        except AIProviderError as exc:
            task.status = Task.Status.FAILED
            task.result = {'error': str(exc)}
            task.save(update_fields=['status', 'result', 'updated_at'])
            return Response(
                {'detail': str(exc), 'task': TaskSerializer(task).data},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        task.plan = result['plan']
        task.result = {'answer': result['answer']}
        task.status = Task.Status.APPROVAL if result['requires_approval'] else Task.Status.COMPLETED
        task.save(update_fields=['plan', 'result', 'status', 'updated_at'])
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        task = self.get_object()
        if task.status != Task.Status.APPROVAL:
            return Response({'detail': 'Only tasks awaiting approval can be approved.'}, status=status.HTTP_409_CONFLICT)
        task.result = {**task.result, 'approved_by': request.user.username}
        task.status = Task.Status.COMPLETED
        task.save(update_fields=['status', 'result', 'updated_at'])
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        task = self.get_object()
        if task.status != Task.Status.APPROVAL:
            return Response({'detail': 'Only tasks awaiting approval can be rejected.'}, status=status.HTTP_409_CONFLICT)
        task.result = {**task.result, 'rejected_by': request.user.username}
        task.status = Task.Status.FAILED
        task.save(update_fields=['status', 'result', 'updated_at'])
        return Response(TaskSerializer(task).data)
