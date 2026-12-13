from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from ai_engine.services import AIProviderError, OrchestratorService
from .models import Workflow, WorkflowExecution


class WorkflowSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workflow
        fields = '__all__'
        read_only_fields = ('created_by',)


class WorkflowViewSet(viewsets.ModelViewSet):
    serializer_class = WorkflowSerializer
    permission_classes = (IsAuthenticated,)

    def get_queryset(self):
        return Workflow.objects.filter(organization__memberships__user=self.request.user)

    def perform_create(self, serializer):
        organization = serializer.validated_data['organization']
        if not organization.memberships.filter(user=self.request.user).exists():
            raise serializers.ValidationError({'organization': 'You are not a member of this organization.'})
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'])
    def execute(self, request, pk=None):
        workflow = self.get_object()
        description = request.data.get('input')
        if not isinstance(description, str) or not description.strip():
            return Response({'input': 'Provide a non-empty task description.'}, status=status.HTTP_400_BAD_REQUEST)
        execution = WorkflowExecution.objects.create(
            workflow=workflow,
            status=WorkflowExecution.Status.RUNNING,
            input={'description': description},
        )
        try:
            result = OrchestratorService().execute_task(description)
        except AIProviderError as exc:
            execution.status = WorkflowExecution.Status.FAILED
            execution.output = {'error': str(exc)}
            execution.save(update_fields=['status', 'output'])
            return Response(
                {'detail': str(exc), 'execution_id': str(execution.id)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        execution.status = WorkflowExecution.Status.COMPLETED
        execution.output = result
        execution.save(update_fields=['status', 'output'])
        return Response({
            'id': str(execution.id),
            'workflow': str(workflow.id),
            'status': execution.status,
            'output': result,
        }, status=status.HTTP_201_CREATED)
