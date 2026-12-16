#!/bin/bash
set -euo pipefail
cd /downloads/hoba-wheel
TOKF=/home/sandbox/.vault/github-pat-mrhopa2026-c1eee5/password
TOK="$(cat "$TOKF")"

# 1) create repo if missing
code=$(curl -s -o /tmp/repo.json -w '%{http_code}' -H "Authorization: Bearer $TOK" -H 'Accept: application/vnd.github+json' \
  https://api.github.com/repos/mrhopa2026/hoba-wheel)
if [ "$code" != "200" ]; then
  curl -s -H "Authorization: Bearer $TOK" -H 'Accept: application/vnd.github+json' \
    -d '{"name":"hoba-wheel","private":false,"description":"لعبة الحصة التفاعلية - مستر هوبا"}' \
    https://api.github.com/user/repos -o /tmp/repo.json
  echo "created: $(python3 -c "import json;d=json.load(open('/tmp/repo.json'));print(d.get('full_name'), d.get('message',''))")"
else
  echo "exists: $(python3 -c "import json;d=json.load(open('/tmp/repo.json'));print(d.get('full_name'))")"
fi

# 2) git push
cat > .gitignore <<'EOF'
node_modules/
test.js
dbg.js
package.json
package-lock.json
EOF
git init -q 2>/dev/null || true
git config user.email "instinct@local"
git config user.name "Instinct"
git add -A
git commit -qm "لعبة إيه جايزتك من مستر هوبا - أول نسخة" || echo "nothing to commit"
git branch -M main
git remote remove origin 2>/dev/null || true
git remote add origin https://github.com/mrhopa2026/hoba-wheel.git
printf 'https://x-access-token:%s@github.com\n' "$TOK" > /tmp/gitcred
chmod 600 /tmp/gitcred
git -c credential.helper="store --file=/tmp/gitcred" push -u origin main --force 2>&1 | tail -3
rm -f /tmp/gitcred

# 3) enable pages
curl -s -X POST -H "Authorization: Bearer $TOK" -H 'Accept: application/vnd.github+json' \
  -d '{"source":{"branch":"main","path":"/"}}' \
  https://api.github.com/repos/mrhopa2026/hoba-wheel/pages -o /tmp/pages.json -w 'pages:%{http_code}\n'
head -c 300 /tmp/pages.json; echo
