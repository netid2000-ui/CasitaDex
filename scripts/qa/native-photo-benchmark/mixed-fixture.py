"""Convert only the deterministic synthetic PNG fixture to a mixed native QA collection."""
import pathlib,sys,json,sqlite3,hashlib,shutil
from PIL import Image
src,dst=map(pathlib.Path,sys.argv[1:])
assert sys.platform=='darwin' and src.is_dir() and not dst.exists()
dst.mkdir(parents=True);(dst/'media').mkdir()
m=json.loads((src/'manifest.json').read_text())
db=sqlite3.connect('file:'+str(src/'casitadex-development-v1.db')+'?mode=ro',uri=True)
s=json.loads(db.execute('select payload from eng_state_v2 where slot=1').fetchone()[0]);db.close()
assert m['memories']==20 and len(s['data']['media']['media'])==32
dimensions=[]
for i,entry in enumerate(s['data']['media']['media']):
 p=src/entry['path'];assert p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest()==entry['sha256']
 if i%2==0:
  dest=dst/'media'/(p.stem+'.jpg')
  with Image.open(p) as im:
   im=im.convert('RGB'); exif=im.getexif();orientation=1
   if i in (0,2,4,6):
    im=im.resize((4000,3000),Image.Resampling.BICUBIC);orientation={0:1,2:3,4:6,6:8}[i]
   exif[274]=orientation
   im.save(dest,format='JPEG',quality=87,exif=exif)
   dimensions.append({'id':entry['id'],'width':im.width,'height':im.height,'orientation':orientation,'mime':'image/jpeg'})
  entry['path']='media/'+dest.name;entry['mime']='image/jpeg'
 else:
  dest=dst/entry['path'];shutil.copyfile(p,dest)
  with Image.open(dest) as im:dimensions.append({'id':entry['id'],'width':im.width,'height':im.height,'orientation':1,'mime':entry['mime']})
 b=dest.read_bytes();assert len(b)<=10_000_000
 entry['bytes']=len(b);entry['sha256']=hashlib.sha256(b).hexdigest()
assert len({x['sha256'] for x in s['data']['media']['media']})==32
(dst/'snapshot-input.json').write_text(json.dumps(s,separators=(',',':')))
(dst/'dimensions.json').write_text(json.dumps(dimensions,indent=2))
