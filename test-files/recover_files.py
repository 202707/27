import json
import os

files_to_recover = [
    "/Users/2.o/businesskit/src/routes/dashboard/social/index.tsx",
    "/Users/2.o/businesskit/src/routes/dashboard/social/accounts/index.tsx",
    "/Users/2.o/businesskit/src/routes/dashboard/social/posts/index.tsx",
    "/Users/2.o/businesskit/src/routes/dashboard/social/calendar/index.tsx"
]

file_contents = {}

# Load original files from git
for f in files_to_recover:
    try:
        with open(f, 'r') as file:
            file_contents[f] = file.read()
    except:
        file_contents[f] = ""

def apply_replace(content, target, replacement, allow_multiple=False):
    if allow_multiple:
        return content.replace(target, replacement)
    else:
        return content.replace(target, replacement, 1)

transcript_path = "/Users/2.o/.gemini/antigravity-ide/brain/c154205b-39e9-480a-b970-77d09f93a9c8/.system_generated/logs/transcript_full.jsonl"
with open(transcript_path, 'r') as f:
    for line in f:
        try:
            data = json.loads(line)
            if data.get("type") == "PLANNER_RESPONSE" and "tool_calls" in data:
                for tc in data["tool_calls"]:
                    args = tc.get("args", {})
                    target_file = args.get("TargetFile")
                    if target_file in files_to_recover:
                        if tc["name"] == "write_to_file":
                            file_contents[target_file] = args.get("CodeContent", "")
                        elif tc["name"] == "replace_file_content":
                            file_contents[target_file] = apply_replace(
                                file_contents[target_file],
                                args.get("TargetContent", ""),
                                args.get("ReplacementContent", ""),
                                args.get("AllowMultiple", False)
                            )
                        elif tc["name"] == "multi_replace_file_content":
                            chunks = args.get("ReplacementChunks", [])
                            if isinstance(chunks, str):
                                chunks = json.loads(chunks)
                            for chunk in chunks:
                                file_contents[target_file] = apply_replace(
                                    file_contents[target_file],
                                    chunk.get("TargetContent", ""),
                                    chunk.get("ReplacementContent", ""),
                                    chunk.get("AllowMultiple", False)
                                )
        except Exception as e:
            pass

for f in files_to_recover:
    with open(f, 'w') as file:
        file.write(file_contents[f])
    print(f"Recovered {f}")
