#!/bin/zsh
# Rebuild one image: ./render.sh noren-wide [scale 0-1] [samples]. For another colour, change CLOTH in noren.py.
set -e
cd ${0:a:h}; name=$1; work=${WORK:-${TMPDIR:-/tmp}/noren-work}; mkdir -p $work out
export PYTHONDONTWRITEBYTECODE=1
py=(uv run -q --python 3.13 --with pillow --with numpy --with fonttools --with resvg-py --with opencv-python-headless python)
$py art.py $name $work
~/Developer/tools/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 -P noren.py -- $name $work ${2:-1} ${3:-256} | grep -E "DRAPE|SLIT|Error|Time:"
[[ $name == noren-wide ]] && fw=1200 || fw=390
$py finish.py $work/$name-raw.png out/$name.png $fw
