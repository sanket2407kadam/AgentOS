from rest_framework import serializers, viewsets
from rest_framework.permissions import IsAuthenticated
from .models import Agent


class AgentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Agent
        fields = '__all__'
        read_only_fields = ('created_by',)


class AgentViewSet(viewsets.ModelViewSet):
    serializer_class = AgentSerializer
    permission_classes = (IsAuthenticated,)

    def get_queryset(self):
        return Agent.objects.filter(organization__memberships__user=self.request.user)

    def perform_create(self, serializer):
        organization = serializer.validated_data['organization']
        if not organization.memberships.filter(user=self.request.user).exists():
            raise serializers.ValidationError({'organization': 'You are not a member of this organization.'})
        serializer.save(created_by=self.request.user)

