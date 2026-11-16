import os
import sys
from pathlib import Path

curr_dir = Path(__file__).resolve().parent
if str(curr_dir) not in sys.path:
    sys.path.insert(0, str(curr_dir))

import tremorlens.api as t_api

app = t_api.app
application = app
