from rest_framework import serializers
from .models import Task, SubTask
from roadmaps.models import Roadmap

class SubTaskSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False, read_only=False)

    class Meta:
        model = SubTask
        fields = ('id', 'title', 'is_completed')

class TaskSerializer(serializers.ModelSerializer):
    subtasks = SubTaskSerializer(many=True, required=False)
    dependencies = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Task.objects.all(),
        required=False
    )
    # Return dependency details for read, but allow writing IDs
    dependency_details = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Task
        fields = (
            'id', 'title', 'description', 'estimated_hours',
            'priority', 'status', 'due_date', 'roadmap',
            'dependencies', 'dependency_details', 'subtasks',
            'created_by', 'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'created_by', 'created_at', 'updated_at')

    def get_dependency_details(self, obj):
        return [{'id': dep.id, 'title': dep.title} for dep in obj.dependencies.all()]

    def create(self, validated_data):
        subtasks_data = validated_data.pop('subtasks', [])
        dependencies_data = validated_data.pop('dependencies', [])
        
        # Inject request user
        validated_data['created_by'] = self.context['request'].user
        task = Task.objects.create(**validated_data)
        
        if dependencies_data:
            task.dependencies.set(dependencies_data)
            
        for subtask_data in subtasks_data:
            SubTask.objects.create(task=task, title=subtask_data.get('title'), is_completed=subtask_data.get('is_completed', False))
            
        return task

    def update(self, instance, validated_data):
        subtasks_data = validated_data.pop('subtasks', None)
        dependencies_data = validated_data.pop('dependencies', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if dependencies_data is not None:
            instance.dependencies.set(dependencies_data)

        if subtasks_data is not None:
            # Simple sync logic: delete existing and recreate or update
            keep_subtasks = []
            for subtask_item in subtasks_data:
                subtask_id = subtask_item.get('id')
                if subtask_id:
                    try:
                        subtask = SubTask.objects.get(id=subtask_id, task=instance)
                        subtask.title = subtask_item.get('title', subtask.title)
                        subtask.is_completed = subtask_item.get('is_completed', subtask.is_completed)
                        subtask.save()
                        keep_subtasks.append(subtask.id)
                    except SubTask.DoesNotExist:
                        pass
                else:
                    subtask = SubTask.objects.create(
                        task=instance,
                        title=subtask_item.get('title'),
                        is_completed=subtask_item.get('is_completed', False)
                    )
                    keep_subtasks.append(subtask.id)
            
            # Remove subtasks not in the list
            instance.subtasks.exclude(id__in=keep_subtasks).delete()

        return instance
