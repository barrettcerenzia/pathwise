"""Run from the repo root with Python, openpyxl and the EPI workbook path."""
from collections import defaultdict
from statistics import median
import json, sys, subprocess
from openpyxl import load_workbook

states=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {states} from './lib/state-tax.mjs';console.log(JSON.stringify(Object.keys(states)))"]))
codes='AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split()
assert len(states)==len(codes)==51 and states[:-1]==sorted(states[:-1]) and states[-1]=='Washington DC'
groups=defaultdict(list)
for row in load_workbook(sys.argv[1],read_only=True,data_only=True)['County'].iter_rows(min_row=3,values_only=True):
    if row[4]=='1p0c':
        assert row[10]==0 and abs(sum(row[5:12])-row[12])<1
        groups[row[1]].append(row[5:10])
assert set(groups)==set(codes)
result={}
for state,code in zip(states,codes):
    rows=sorted(groups[code],key=sum)
    # Keep the mix of costs from the median county, averaging the two middle
    # budgets for even counts. Reconcile category rounding to the rounded total.
    middle=rows[(len(rows)-1)//2:len(rows)//2+1]
    costs=[round(median(column)) for column in zip(*middle)]
    costs[-1]+=round(median(map(sum,rows)))-sum(costs)
    result[state]=dict(zip(['Housing','Food','Transportation','Healthcare','Other'],costs))
with open('lib/state-costs.mjs','w') as out:
    print('// Adapted county budget data © Economic Policy Institute, March 2026. State medians licensed under CC BY-NC-SA 4.0 https://creativecommons.org/licenses/by-nc-sa/4.0/',file=out)
    print('// EPI Family Budget Calculator, March 2026, 2025 dollars. https://www.epi.org/resources/budget/',file=out)
    print('// Source https://files.epi.org/uploads/fbc_data_2026.xlsx | See scripts/state_costs.py',file=out)
    print('export const budgets = {',file=out)
    for state,costs in result.items():
        print('  '+json.dumps(state)+': '+json.dumps(costs)+',',file=out)
    print('};',file=out)
