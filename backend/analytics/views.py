from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from tasks.models import Task
from datetime import timedelta

class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        user = request.user
        tasks = Task.objects.filter(created_by=user)
        
        total_tasks = tasks.count()
        completed_tasks = tasks.filter(status='Completed').count()
        in_progress_tasks = tasks.filter(status='In Progress').count()
        
        today = timezone.localdate()
        # Overdue means due date in the past and not completed
        overdue_tasks = tasks.exclude(status='Completed').filter(due_date__lt=today).count()
        
        # Calculate completion streak based on completion date (updated_at when status='Completed')
        completed_tasks_qs = tasks.filter(status='Completed')
        completed_dates_set = set()
        for t in completed_tasks_qs:
            # Fallback to created_at if updated_at is missing, but updated_at is always auto_now
            dt = t.updated_at or t.created_at
            completed_dates_set.add(timezone.localtime(dt).date())
        
        streak = 0
        current_date = today
        # Check if the user completed a task today or yesterday to continue/start the streak
        if today in completed_dates_set or (today - timedelta(days=1)) in completed_dates_set:
            if today in completed_dates_set:
                streak = 1
                current_date = today - timedelta(days=1)
            else:
                streak = 1
                current_date = today - timedelta(days=2)
                
            while current_date in completed_dates_set:
                streak += 1
                current_date -= timedelta(days=1)
        
        # Completion Rate Chart Data: Last 7 Days details
        chart_data = []
        for i in range(6, -1, -1):
            day = today - timedelta(days=i)
            # Count tasks created on this day
            created_count = tasks.filter(created_at__date=day).count()
            # Count tasks completed on this day (based on updated_at)
            completed_count = tasks.filter(status='Completed', updated_at__date=day).count()
            chart_data.append({
                'date': day.strftime('%b %d'),
                'created': created_count,
                'completed': completed_count,
            })

        return Response({
            'metrics': {
                'total_tasks': total_tasks,
                'completed_tasks': completed_tasks,
                'in_progress_tasks': in_progress_tasks,
                'overdue_tasks': overdue_tasks,
                'streak': streak,
            },
            'chart_data': chart_data
        })
