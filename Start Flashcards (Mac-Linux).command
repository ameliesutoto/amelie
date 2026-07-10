#!/bin/bash
# Double-click this file to run Revision Flashcards in your browser.
# It must stay in the SAME folder as RevisionFlashcards.html
cd "$(dirname "$0")"

FILE="RevisionFlashcards.html"
PORT=8000

if [ ! -f "$FILE" ]; then
  echo "Can't find $FILE next to this launcher."
  echo "Put this file in the same folder as $FILE, then try again."
  read -n 1 -s -r -p "Press any key to close..."
  exit 1
fi

PY="$(command -v python3 || command -v python)"
if [ -z "$PY" ]; then
  echo "Python 3 isn't installed. Get it free from https://www.python.org/downloads/ and try again."
  read -n 1 -s -r -p "Press any key to close..."
  exit 1
fi

URL="http://localhost:$PORT/$FILE"

# open the browser a moment after the server starts
( sleep 1; open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null ) &

echo "-----------------------------------------------------"
echo " Revision Flashcards is running."
echo " If your browser didn't open, go to:"
echo "   $URL"
echo ""
echo " KEEP THIS WINDOW OPEN while you use the app."
echo " Close this window (or press Ctrl+C) to stop."
echo "-----------------------------------------------------"

"$PY" -m http.server "$PORT"
