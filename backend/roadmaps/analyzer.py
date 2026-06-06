import re
import json
import os
from django.conf import settings

def rule_based_fallback_parser(text):
    """
    Regex rule-based parser to extract tasks, durations, and subtasks offline.
    Matches lines like:
      - Learn Django (10 hours)
        * Read tutorial docs
        * Practice views
    """
    if not text:
        return []
        
    tasks = []
    current_task = None
    
    # Split text into lines
    lines = text.split('\n')
    for line in lines:
        cleaned = line.strip()
        if not cleaned:
            continue
            
        # Is it a subtask candidate? (Starts with spaces/bullets)
        is_subtask = False
        if line.startswith(' ') or line.startswith('\t') or cleaned.startswith('-') or cleaned.startswith('*') or cleaned.startswith('•') or cleaned.startswith('+'):
            is_subtask = True
            
        # Clean subtask bullet characters
        sub_title = re.sub(r'^[\-\*\s\•\+\d\.]+', '', cleaned).strip()
        
        # Check for duration e.g., "(10 hours)", "(5h)", "(2.5 hrs)", "[3 hours]"
        duration_match = re.search(r'[\(\[\{]\s*(\d+(?:\.\d+)?)\s*(?:hours|hour|hrs|hr|h|mins|min)?\s*[\)\]\}]', cleaned, re.IGNORECASE)
        hours = 0.0
        if duration_match:
            hours = float(duration_match.group(1))
            # Clean duration string from title
            title_cleaned = re.sub(r'[\(\[\{]\s*\d+(?:\.\d+)?\s*(?:hours|hour|hrs|hr|h|mins|min)?\s*[\)\]\}]', '', cleaned).strip()
        else:
            title_cleaned = cleaned
            
        title_cleaned = re.sub(r'^[\-\*\s\•\+\d\.]+', '', title_cleaned).strip()
        
        if is_subtask and current_task:
            if sub_title and sub_title.lower() != current_task['title'].lower():
                current_task['subtasks'].append(sub_title)
        else:
            if title_cleaned:
                current_task = {
                    'title': title_cleaned,
                    'description': f"Extracted task: {title_cleaned}",
                    'estimated_hours': hours,
                    'priority': 'Medium',
                    'subtasks': []
                }
                tasks.append(current_task)
                
    return tasks

def analyze_roadmap_text(text, user_profile=None):
    """
    Main entry point for analyzing roadmap text.
    First checks for configured API keys (Gemini, Groq, OpenAI, Claude).
    If present, calls the LLM using the key.
    If none are configured, runs the rule-based local parser.
    """
    # 1. Gather API keys
    gemini_key = user_profile.gemini_key if user_profile else None
    if not gemini_key:
        gemini_key = os.environ.get('GEMINI_API_KEY')
        
    groq_key = user_profile.groq_key if user_profile else None
    if not groq_key:
        groq_key = os.environ.get('GROQ_API_KEY')
        
    openai_key = user_profile.openai_key if user_profile else None
    if not openai_key:
        openai_key = os.environ.get('OPENAI_API_KEY')
        
    claude_key = user_profile.claude_key if user_profile else None
    if not claude_key:
        claude_key = os.environ.get('CLAUDE_API_KEY')

    prompt = (
        "You are an expert curriculum assistant. Parse the following learning roadmap text. "
        "Extract a list of tasks. For each task, extract:\n"
        "- 'title': The name of the task.\n"
        "- 'description': Short summary of the task.\n"
        "- 'estimated_hours': The duration in hours (as a number). If a task lists a time duration like '10 hours' or '2h', extract it. Default to 0 if not specified.\n"
        "- 'priority': Low, Medium, High, or Critical.\n"
        "- 'subtasks': A list of subtask titles listed under it.\n\n"
        "Return ONLY a valid JSON object matching this schema:\n"
        "{\n"
        "  \"tasks\": [\n"
        "    {\n"
        "      \"title\": \"string\",\n"
        "      \"description\": \"string\",\n"
        "      \"estimated_hours\": number,\n"
        "      \"priority\": \"Low\"|\"Medium\"|\"High\"|\"Critical\",\n"
        "      \"subtasks\": [\"string\"]\n"
        "    }\n"
        "  ]\n"
        "}\n\n"
        f"Roadmap Text:\n{text}"
    )

    # 2. Try Gemini
    if gemini_key:
        try:
            import google.generativeai as genai
            genai.configure(api_key=gemini_key)
            model = genai.GenerativeModel('gemini-1.5-flash', generation_config={"response_mime_type": "application/json"})
            response = model.generate_content(prompt)
            data = json.loads(response.text)
            if 'tasks' in data:
                return data['tasks']
        except Exception as e:
            print("Gemini analysis failed, trying fallback:", e)

    # 3. Try Groq
    if groq_key:
        try:
            from groq import Groq
            client = Groq(api_key=groq_key)
            completion = client.chat.completions.create(
                model="llama3-8b-8192",
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"}
            )
            data = json.loads(completion.choices[0].message.content)
            if 'tasks' in data:
                return data['tasks']
        except Exception as e:
            print("Groq analysis failed, trying fallback:", e)

    # 4. Try OpenAI
    if openai_key:
        try:
            from openai import OpenAI
            client = OpenAI(api_key=openai_key)
            completion = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"}
            )
            data = json.loads(completion.choices[0].message.content)
            if 'tasks' in data:
                return data['tasks']
        except Exception as e:
            print("OpenAI analysis failed, trying fallback:", e)

    # 5. Fallback: Local rule-based parser
    return rule_based_fallback_parser(text)
