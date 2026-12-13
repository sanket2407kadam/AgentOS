from django.db import migrations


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


def create_default_agents(apps, schema_editor):
    Organization = apps.get_model('organizations', 'Organization')
    Agent = apps.get_model('agents', 'Agent')

    for organization in Organization.objects.all():
        if Agent.objects.filter(organization=organization).exists():
            continue
        for name, role, instructions in DEFAULT_AGENTS:
            Agent.objects.create(
                organization=organization,
                name=name,
                role=role,
                description=instructions,
                system_instructions=instructions,
                model='gpt-4o-mini',
                enabled=True,
            )


class Migration(migrations.Migration):
    dependencies = [
        ('agents', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(create_default_agents, migrations.RunPython.noop),
    ]
