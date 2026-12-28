cd ~/pearson-tower && RELATIVE_ASSETS=1 npm run build 2>&1 | grep -E 'rror|Compiled'
rm -rf /home/claude/site && mkdir -p /home/claude/site/next/static && cp -r out/data out/map out/index.html /home/claude/site/ && cp -r out/_next/static/chunks /home/claude/site/next/static/ && cd /home/claude/site && grep -rl '_next/' index.html next | xargs sed -i 's#_next/#next/#g'
