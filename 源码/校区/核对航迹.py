"""沿用旧命令，统一检查五分钟影片开场实际使用的 route.json。"""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).resolve().with_name('五分钟净空.py')),run_name='__main__')
