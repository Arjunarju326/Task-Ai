from django.db import models
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError

def validate_file_size(value):
    filesize = value.size
    # 10MB limit
    if filesize > 10 * 1024 * 1024:
        raise ValidationError("The maximum file size that can be uploaded is 10MB")
    return value

class Roadmap(models.Model):
    STATUS_CHOICES = [
        ('idle', 'idle'),
        ('processing', 'processing'),
        ('review', 'review'),
        ('saved', 'saved'),
        ('failed', 'failed'),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    uploaded_file = models.FileField(
        upload_to='roadmaps/',
        validators=[validate_file_size],
        blank=True,
        null=True
    )
    parsed_text = models.TextField(blank=True, null=True)
    ai_status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='idle')
    ai_output = models.JSONField(blank=True, null=True)
    
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='roadmaps')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title
