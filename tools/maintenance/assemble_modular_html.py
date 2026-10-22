import os
import sys

root = os.path.dirname(os.path.abspath(__file__))
parent_root = os.path.dirname(root)

master_html_path = os.path.join(parent_root, 'Tao_Khung_Thoi_Su_Talk11.html')
# We have a backup copy in Tao_Intro_Va_Studio_Thoi_Su_Talk11.html which has the exact same content
backup_source = os.path.join(parent_root, 'Tao_Intro_Va_Studio_Thoi_Su_Talk11.html')

with open(backup_source, 'r', encoding='utf-8') as f:
    lines = f.readlines()

print(f"Loaded {len(lines)} lines from backup source.")

head_lines = lines[:44]  # Lines 1 to 44 (before <style>)
head_part = "".join(head_lines) + '  <link rel="stylesheet" href="css/studio.css" />\n</head>\n'

body_lines = lines[2051:3985] # Lines 2052 to 3985 (Body content before massive <script>)
body_part = "".join(body_lines)

script_tags = """
  <!-- ============================================================== -->
  <!-- MODULAR ARCHITECTURE - TALK11 BROADCAST NEWS STUDIO 2026      -->
  <!-- Tách riêng các module chức năng: State, Audio, Timeline, Sub,  -->
  <!-- Chroma, Canvas, AI Facebook, UI Controllers                    -->
  <!-- ============================================================== -->
  <script src="js/fix-webm-duration.js"></script>
  <script src="js/vault.js"></script>
  <script src="js/undo.js"></script>
  <script src="js/state.js"></script>
  <script src="js/audio.js"></script>
  <script src="js/subtitles.js"></script>
  <script src="js/timeline.js"></script>
  <script src="js/chroma.js"></script>
  <script src="js/canvas.js"></script>
  <script src="js/ai_facebook.js"></script>
  <script src="js/ui.js"></script>
</body>
</html>
"""

new_html = head_part + body_part + script_tags

with open(master_html_path, 'w', encoding='utf-8') as f:
    f.write(new_html)

print(f"[OK] Successfully wrote modular {master_html_path}")
print(f"Total lines: {len(new_html.splitlines())}, Size: {len(new_html)} bytes")
