import os
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from .models import Roadmap
from .serializers import RoadmapSerializer
from .parsers import extract_text_from_file
from .analyzer import analyze_roadmap_text
from tasks.models import Task, SubTask

class RoadmapViewSet(viewsets.ModelViewSet):
    serializer_class = RoadmapSerializer

    def get_queryset(self):
        return Roadmap.objects.filter(created_by=self.request.user)

    def perform_create(self, serializer):
        # Save initially to write the uploaded file to disk and generate primary key
        roadmap = serializer.save(created_by=self.request.user)
        
        # If file is present, perform extraction
        if roadmap.uploaded_file:
            file_path = roadmap.uploaded_file.path
            _, file_extension = os.path.splitext(file_path)
            try:
                extracted_text = extract_text_from_file(file_path, file_extension)
                roadmap.parsed_text = extracted_text
                roadmap.ai_status = 'idle'
            except Exception as e:
                roadmap.parsed_text = f"[Extraction Error: {str(e)}]"
                roadmap.ai_status = 'failed'
            roadmap.save()

    @action(detail=True, methods=['post'], url_path='analyze')
    def analyze(self, request, pk=None):
        roadmap = self.get_object()
        roadmap.ai_status = 'processing'
        roadmap.save()

        try:
            user_profile = getattr(request.user, 'profile', None)
            tasks_list = analyze_roadmap_text(roadmap.parsed_text, user_profile)
            
            roadmap.ai_output = tasks_list
            roadmap.ai_status = 'review'
            roadmap.save()
            return Response(tasks_list, status=status.HTTP_200_OK)
        except Exception as e:
            roadmap.ai_status = 'failed'
            roadmap.save()
            return Response({"detail": f"AI Roadmap analysis failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['post'], url_path='save-tasks')
    def save_tasks(self, request, pk=None):
        roadmap = self.get_object()
        tasks_data = request.data.get('tasks', [])
        
        if not tasks_data:
            return Response({"detail": "No tasks provided."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                for t_data in tasks_data:
                    title = t_data.get('title')
                    if not title:
                        continue
                    
                    description = t_data.get('description', '')
                    estimated_hours = float(t_data.get('estimated_hours', 0.0) or 0.0)
                    priority = t_data.get('priority', 'Medium')
                    
                    # Create the Task
                    task = Task.objects.create(
                        title=title,
                        description=description,
                        estimated_hours=estimated_hours,
                        priority=priority,
                        status='Todo',
                        roadmap=roadmap,
                        created_by=request.user
                    )
                    
                    # Create Subtasks
                    subtasks = t_data.get('subtasks', [])
                    for sub_title in subtasks:
                        if sub_title:
                            SubTask.objects.create(
                                title=sub_title,
                                is_completed=False,
                                task=task
                            )
                            
                roadmap.ai_status = 'saved'
                roadmap.save()
                
            return Response({"detail": "Tasks saved successfully."}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({"detail": f"Failed to save tasks: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

