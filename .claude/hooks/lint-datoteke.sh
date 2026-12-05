#!/bin/bash
# Po vsakem Edit/Write požene ESLint na spremenjeni .js datoteki, ob napaki izpise rezultat na stderr in vrne 2 (agent napako vidi in popravi).

vhod=$(cat)
datoteka=$(printf '%s' "$vhod" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).tool_input.file_path||"")}catch(e){console.log("")}})')

case "$datoteka" in
    *.js) ;;
    *) exit 0 ;;
esac

case "$datoteka" in
    */node_modules/*|*/dist/*|*/coverage/*) exit 0 ;;
esac

[ -f "$datoteka" ] || exit 0

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

if ! izpis=$(npx --no-install eslint --no-warn-ignored "$datoteka" 2>&1); then
    echo "ESLint je v $datoteka našel napake, popravi jih:" >&2
    echo "$izpis" >&2
    exit 2
fi

exit 0
