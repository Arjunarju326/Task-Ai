import csv
import json
from django.http import HttpResponse
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from .models import Task, SubTask
from .serializers import TaskSerializer, SubTaskSerializer

class TaskViewSet(viewsets.ModelModelViewSet if hasattr(viewsets, 'ModelModelViewSet') else viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'priority', 'due_date', 'roadmap']
    search_fields = ['title', 'description']
    ordering_fields = ['due_date', 'created_at', 'priority', 'estimated_hours']
    ordering = ['created_at']

    def get_queryset(self):
        # Users can only see/edit their own tasks
        return Task.objects.filter(created_by=self.request.user).prefetch_related('subtasks', 'dependencies')

    @action(detail=False, methods=['post'], url_path='bulk-delete')
    def bulk_delete(self, request):
        task_ids = request.data.get('ids', [])
        if not task_ids:
            return Response({"detail": "No task ids provided."}, status=status.HTTP_400_BAD_REQUEST)
        
        deleted_count, _ = self.get_queryset().filter(id__in=task_ids).delete()
        return Response(
            {"detail": f"Successfully deleted {deleted_count} tasks."},
            status=status.HTTP_200_OK
        )

    @action(detail=False, methods=['get'], url_path='export')
    def export_tasks(self, request):
        format_type = request.query_params.get('format', 'json').lower()
        tasks = self.get_queryset()

        if format_type == 'csv':
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="tasks.csv"'
            writer = csv.writer(response)
            writer.writerow(['ID', 'Title', 'Description', 'Estimated Hours', 'Priority', 'Status', 'Due Date', 'Created At'])
            for t in tasks:
                writer.writerow([
                    t.id, t.title, t.description or '', t.estimated_hours, 
                    t.priority, t.status, t.due_date or '', t.created_at
                ])
            return response
        else:
            # default JSON
            serializer = self.get_serializer(tasks, many=True)
            response = HttpResponse(
                json.dumps(serializer.data, default=str, indent=2), 
                content_type='application/json'
            )
            response['Content-Disposition'] = 'attachment; filename="tasks.json"'
            return response

class SubTaskViewSet(viewsets.ModelViewSet):
    serializer_class = SubTaskSerializer

    def get_queryset(self):
        return SubTask.objects.filter(task__created_by=self.request.user)

    def perform_create(self, serializer):
        # Ensure task belongs to the user
        task_id = self.request.data.get('task')
        try:
            task = Task.objects.get(id=task_id, created_by=self.request.user)
            serializer.save(task=task)
        except Task.DoesNotExist:
            from rest_framework.exceptions import ValidationError
            raise ValidationError("Task does not exist or does not belong to you.")
