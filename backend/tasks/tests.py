import tempfile
import os
from django.urls import reverse
from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from rest_framework import status
from .models import Task, SubTask
from roadmaps.models import Roadmap

class PlotfolioTests(APITestCase):
    def setUp(self):
        # Create user
        self.user = User.objects.create_user(
            username='testapiuser',
            email='testapi@example.com',
            password='password123'
        )
        self.token_url = reverse('token_obtain_pair')
        self.tasks_list_url = reverse('task-list')
        self.roadmaps_list_url = reverse('roadmap-list')
        
    def get_token(self):
        response = self.client.post(self.token_url, {
            'username': 'testapiuser',
            'password': 'password123'
        })
        return response.data['access']

    def test_login(self):
        response = self.client.post(self.token_url, {
            'username': 'testapiuser',
            'password': 'password123'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_task_crud(self):
        token = self.get_token()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        # Create Task
        data = {
            'title': 'Test Task',
            'description': 'Test Description',
            'estimated_hours': 5.5,
            'priority': 'High',
            'status': 'Todo',
            'subtasks': [
                {'title': 'Sub 1', 'is_completed': False},
                {'title': 'Sub 2', 'is_completed': True}
            ]
        }
        response = self.client.post(self.tasks_list_url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], 'Test Task')
        self.assertEqual(len(response.data['subtasks']), 2)

        # Retrieve Tasks (paginated)
        response = self.client.get(self.tasks_list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('results', response.data)
        self.assertEqual(len(response.data['results']), 1)

    def test_roadmap_parsing(self):
        token = self.get_token()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        # Create dummy text file
        with tempfile.NamedTemporaryFile(suffix='.txt', delete=False) as temp_file:
            temp_file.write(b"Line 1: Learn Django\nLine 2: Build frontend")
            temp_file_name = temp_file.name

        try:
            with open(temp_file_name, 'rb') as upload_file:
                data = {
                    'title': 'Test Roadmap',
                    'description': 'Dummy description',
                    'uploaded_file': upload_file
                }
                response = self.client.post(self.roadmaps_list_url, data, format='multipart')
                
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)
            # Retrieve detail and assert text extracted
            roadmap_id = response.data['id']
            detail_url = reverse('roadmap-detail', kwargs={'pk': roadmap_id})
            detail_response = self.client.get(detail_url)
            self.assertEqual(detail_response.status_code, status.HTTP_200_OK)
            self.assertIn('Learn Django', detail_response.data['parsed_text'])
            self.assertEqual(detail_response.data['ai_status'], 'idle')
        finally:
            if os.path.exists(temp_file_name):
                os.remove(temp_file_name)

    def test_roadmap_analysis_and_saving(self):
        token = self.get_token()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        # Create Roadmap directly
        roadmap = Roadmap.objects.create(
            title="AI Roadmap",
            parsed_text="Learn Python (10 hours)\n- Write scripts\n- Setup objects\nLearn SQL (2 hours)",
            created_by=self.user,
            ai_status='idle'
        )

        # 1. Trigger analysis
        analyze_url = reverse('roadmap-analyze', kwargs={'pk': roadmap.id})
        response = self.client.post(analyze_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should extract two tasks: "Learn Python" and "Learn SQL"
        self.assertEqual(len(response.data), 2)
        self.assertEqual(response.data[0]['title'], 'Learn Python')
        self.assertEqual(response.data[0]['estimated_hours'], 10.0)
        self.assertEqual(len(response.data[0]['subtasks']), 2)
        self.assertEqual(response.data[1]['title'], 'Learn SQL')
        self.assertEqual(response.data[1]['estimated_hours'], 2.0)

        # 2. Trigger save tasks
        save_url = reverse('roadmap-save-tasks', kwargs={'pk': roadmap.id})
        save_data = {
            "tasks": [
                {
                    "title": "Learn Python Reviewed",
                    "description": "Python basics",
                    "estimated_hours": 12.0,
                    "priority": "High",
                    "subtasks": ["Vars", "Classes"]
                }
            ]
        }
        save_response = self.client.post(save_url, save_data, format='json')
        self.assertEqual(save_response.status_code, status.HTTP_200_OK)

        # Verify task is created in db
        self.assertTrue(Task.objects.filter(title="Learn Python Reviewed").exists())
        task = Task.objects.get(title="Learn Python Reviewed")
        self.assertEqual(task.estimated_hours, 12.0)
        self.assertEqual(task.subtasks.count(), 2)

