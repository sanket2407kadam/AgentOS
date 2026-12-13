from django.shortcuts import render

import uuid

from django.contrib.auth.models import User
from django.db import transaction
from django.utils.text import slugify
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from django.contrib.auth.password_validation import validate_password
from rest_framework_simplejwt.tokens import RefreshToken

from organizations.models import Organization, OrganizationMembership


DEFAULT_AGENTS = (
    (
        'Research Analyst',
        'research',
        'Research topics, gather relevant facts, and summarize findings clearly.',
    ),
    (
        'Data Analyst',
        'analyst',
        'Analyze information, identify patterns, and present practical conclusions.',
    ),
    (
        'Content Writer',
        'communication',
        'Create clear, concise, audience-ready written content.',
    ),
)


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password')

    def validate_password(self, value):
        validate_password(value, user=User(username=self.initial_data.get('username', '')))
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class RegisterView(APIView):
    permission_classes = (AllowAny,)

    @transaction.atomic
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        workspace_slug = f"{slugify(user.username)[:40]}-workspace-{uuid.uuid4().hex[:8]}"
        organization = Organization.objects.create(
            name=f"{user.username}'s Workspace",
            slug=workspace_slug,
            plan='starter',
        )
        OrganizationMembership.objects.create(
            organization=organization,
            user=user,
            role=OrganizationMembership.Role.ADMIN,
        )
        for name, role, instructions in DEFAULT_AGENTS:
            organization.agents.create(
                name=name,
                role=role,
                description=instructions,
                system_instructions=instructions,
                model='gpt-4o-mini',
                created_by=user,
            )
        refresh = RefreshToken.for_user(user)
        return Response({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        }, status=status.HTTP_201_CREATED)


class CurrentUserView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        user = request.user
        return Response({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'is_staff': user.is_staff,
            'is_superuser': user.is_superuser,
        })
