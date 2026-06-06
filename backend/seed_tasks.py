import os
import django
from django.utils import timezone
from datetime import timedelta

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'task_manager.settings')
django.setup()

from django.contrib.auth.models import User
from tasks.models import Task, SubTask

def seed():
    # 1. Create default test user
    user, created = User.objects.get_or_create(
        username='testuser',
        email='testuser@example.com'
    )
    if created:
        user.set_password('password123')
        user.save()
        print("Created test user 'testuser' with password 'password123'")
    else:
        print("Test user already exists.")

    # Clean existing tasks to make seeding clean and repeatable
    Task.objects.filter(created_by=user).delete()
    print("Cleaned existing tasks.")

    today = timezone.localdate()

    # 2. Seed Tasks
    tasks_data = [
        {
            'title': 'Learn Django Fundamentals',
            'description': 'Understand Django models, migrations, views, and routing.',
            'estimated_hours': 10.0,
            'priority': 'High',
            'status': 'Completed',
            'due_date': today - timedelta(days=2),
            'subtasks': [
                {'title': 'Read Django Docs tutorial', 'is_completed': True},
                {'title': 'Create first dummy app', 'is_completed': True},
            ]
        },
        {
            'title': 'Build a REST API with DRF',
            'description': 'Implement authentication, ViewSets, and custom serializers.',
            'estimated_hours': 8.0,
            'priority': 'Critical',
            'status': 'In Progress',
            'due_date': today + timedelta(days=2),
            'subtasks': [
                {'title': 'Install DRF and simplejwt', 'is_completed': True},
                {'title': 'Implement TokenObtainPairView', 'is_completed': True},
                {'title': 'Write custom Task ViewSet', 'is_completed': False},
            ]
        },
        {
            'title': 'Design Frontend with Vite & React',
            'description': 'Setup routing, contexts, TailwindCSS, and main layout structures.',
            'estimated_hours': 12.0,
            'priority': 'High',
            'status': 'Todo',
            'due_date': today + timedelta(days=4),
            'subtasks': [
                {'title': 'Install Tailwind & shadcn', 'is_completed': False},
                {'title': 'Setup AuthContext and Axios client', 'is_completed': False},
            ]
        },
        {
            'title': 'Implement PDF Text Extraction',
            'description': 'Configure PyMuPDF parser and local media storage.',
            'estimated_hours': 6.0,
            'priority': 'Medium',
            'status': 'Blocked',
            'due_date': today + timedelta(days=6),
            'subtasks': [
                {'title': 'Write extract_text_from_file function', 'is_completed': True},
                {'title': 'Configure Django Media settings', 'is_completed': True},
                {'title': 'Install PyMuPDF', 'is_completed': True},
            ]
        },
        {
            'title': 'Submit Project Milestone 1',
            'description': 'Upload tasks database and code files to workspace.',
            'estimated_hours': 2.0,
            'priority': 'Low',
            'status': 'Todo',
            'due_date': today - timedelta(days=1), # Overdue!
            'subtasks': [
                {'title': 'Zip project directory', 'is_completed': False},
            ]
        }
    ]

    created_tasks = []
    for td in tasks_data:
        subtasks_list = td.pop('subtasks', [])
        task = Task.objects.create(created_by=user, **td)
        created_tasks.append(task)
        print(f"Created task: {task.title}")
        for s in subtasks_list:
            SubTask.objects.create(task=task, **s)
            
    # Add dependency: Milestone 1 depends on Learn Django Fundamentals
    created_tasks[4].dependencies.add(created_tasks[0])
    print("Linked task dependencies.")

if __name__ == '__main__':
    seed()
