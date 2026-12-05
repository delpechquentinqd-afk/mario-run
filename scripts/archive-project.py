#!/usr/bin/env python3
"""Archive autonome d'un lot commité, sans réseau ni modification Git distante."""
from pathlib import Path
import argparse,subprocess,hashlib,zipfile,gzip,json
parser=argparse.ArgumentParser();parser.add_argument('label');parser.add_argument('--report',action='append',default=[]);args=parser.parse_args()
if not args.label or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-' for c in args.label):parser.error('Libellé de lot invalide')
root=Path(__file__).resolve().parent.parent

def git(*args):return subprocess.check_output(['git',*args],cwd=root)
subprocess.run(['git','diff','--exit-code','--quiet'],cwd=root,check=True)
subprocess.run(['git','diff','--cached','--exit-code','--quiet'],cwd=root,check=True)
head=git('rev-parse','HEAD').decode().strip();out=root/'output';out.mkdir(exist_ok=True)
bundle=out/(args.label+'-history.bundle')
subprocess.run(['git','bundle','create',str(bundle),'HEAD'],cwd=root,check=True)
archive=out/('Mario_Run_EPS_'+args.label+'_SOURCES_COMPLETES.zip');manifest=[]
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
 def add(name,data):z.writestr('mario-run/'+name,data);manifest.append(hashlib.sha256(data).hexdigest()+'  '+name)
 for file in git('ls-files','-z').decode().split('\0'):
  if file:add(file,(root/file).read_bytes())
 add('history.bundle',bundle.read_bytes())
 add('sources-reconstituees/application.html',b''.join(gzip.decompress((root/f'app-part-{i}.gz').read_bytes()) for i in [1,2,3]))
 for report in args.report:
  p=(root/report).resolve()
  if not p.is_relative_to(root):raise ValueError('Rapport hors du projet')
  add('rapport-validation/'+p.name,p.read_bytes())
 add('RESTAURER_SOURCES.txt',('Lot '+args.label+'\nCommit : '+head+'\n\nDepuis ce dossier extrait, Git et Node >=20 installés :\ngit init\ngit fetch ./history.bundle HEAD\ngit reset --mixed FETCH_HEAD\nnpm run check\nnpm test\n\nLe bundle local contient les références nécessaires à la reconstruction et aux tests. Aucun accès GitHub nécessaire.\nSources lisibles et médias intégrés : sources-reconstituees/application.html.\n').encode())
 z.writestr('mario-run/SHA256SUMS.txt','\n'.join(manifest)+'\n')
with zipfile.ZipFile(archive) as z:
 if z.testzip() is not None:raise ValueError('Archive ZIP invalide')
 for line in z.read('mario-run/SHA256SUMS.txt').decode().splitlines():
  digest,name=line.split('  ',1)
  if hashlib.sha256(z.read('mario-run/'+name)).hexdigest()!=digest:raise ValueError(name)
sha=hashlib.sha256(archive.read_bytes()).hexdigest()
archive.with_suffix('.zip.sha256').write_text(sha+'  '+archive.name+'\n')
archive.with_suffix('.zip.json').write_text(json.dumps({'lot':args.label,'commit':head,'bytes':archive.stat().st_size,'sha256':sha,'manifest_files':len(manifest),'crc':'OK'},indent=2)+'\n')
print(json.dumps({'archive':str(archive),'bytes':archive.stat().st_size,'commit':head,'files':len(manifest),'sha256':sha},indent=2))
