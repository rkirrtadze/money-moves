import json,re,subprocess
d=json.loads(subprocess.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
r=[]
for k,v in d.items():
    m=re.search(r'\.iOS-(\d+)-(\d+)$',k)
    if m: r+=[((int(m[1]),int(m[2])),x['name'],x['udid']) for x in v if re.match(r'iPhone \d+( Pro)?$',x['name'])]
print(max(r)[2])
