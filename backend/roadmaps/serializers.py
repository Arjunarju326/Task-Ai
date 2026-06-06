from rest_framework import serializers
from .models import Roadmap

class RoadmapSerializer(serializers.ModelSerializer):
    class Meta:
        model = Roadmap
        fields = (
            'id', 'title', 'description', 'uploaded_file', 
            'parsed_text', 'ai_status', 'ai_output', 
            'created_by', 'created_at'
        )
        read_only_fields = ('id', 'parsed_text', 'ai_status', 'ai_output', 'created_by', 'created_at')

