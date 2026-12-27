#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir "$1"
cp .nojekyll LICENSE NOTICE.md index.html style.css app.mjs worker.mjs examples.mjs engine.mjs "$1/"
