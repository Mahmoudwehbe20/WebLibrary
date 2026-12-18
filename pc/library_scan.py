"""Prepare completed local games without modifying downloads, old playlists or saves."""
import collections, hashlib, json, os, re, shutil, stat, tempfile, zipfile, time, sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
RA=Path('C:/RetroArch-Win64')
BASE=RA/'downloads'/'Web Library'
READY=RA/'WebLibrary Prepared'
SYSTEMS={re.sub(r'[\\/:*?"<>|]', '-',s['name']):s for s in json.loads((HERE/'release-dist'/'systems.json').read_text('utf-8'))}
PREFERRED={4:'stella2014',39:'mame2003_plus',71:'mednafen_pce_fast',72:'mednafen_pce_fast',78:'mgba gpsp',79:'mgba doublecherrygb',80:'mgba doublecherrygb',81:'dolphin',83:'mupen64plus_next parallel_n64',85:'desmume',87:'fceumm',92:'snes9x mednafen_supafaust',96:'dolphin',99:'same_cdi cdi2015',108:'neocd',113:'picodrive',114:'flycast',115:'genesis_plus_gx',116:'genesis_plus_gx',117:'genesis_plus_gx blastem',118:'genesis_plus_gx',123:'mednafen_saturn yabasanshiro',129:'pcsx2',133:'ppsspp',135:'mednafen_psx_hw pcsx_rearmed',200:'cemu'}
FORMATS={4:'a26 bin',39:'zip',71:'pce',72:'cue chd',78:'gba',79:'gbc gb',80:'gb',81:'rvz gcm iso gcz ciso wia',83:'v64 n64 z64',85:'nds',87:'nes',92:'sfc smc',96:'rvz wbfs iso gcz ciso wad wia',99:'chd cue',108:'chd cue',113:'32x',114:'chd gdi cdi',115:'gg',116:'sms',117:'md gen bin',118:'chd cue',123:'chd cue',129:'chd iso cue cso',133:'iso chd cso pbp',135:'chd cue iso pbp',200:'wua wud wux'}
PREFERRED.update({63:'freeintv',109:'mednafen_ngp race',110:'mednafen_ngp race',73:'mednafen_supergrafx'})
FORMATS.update({63:'int bin rom',109:'ngc ngp',110:'ngp',73:'sgx pce'})
STATUS={}
def compatible(sid,ext=''):
 if sid not in FORMATS:raise ValueError('Manual setup · no verified core mapping')
 if ext and ext not in FORMATS[sid].split():raise ValueError('Manual setup · unsupported .'+ext)
 found=False
 for name in PREFERRED[sid].split():
  core=RA/'cores'/(name+'_libretro.dll')
  if not core.is_file() or not plain(core):continue
  found=True
  info=RA/'info'/(core.stem+'.info')
  meta=info.read_text('utf8',errors='replace') if info.exists() else ''
  match=re.search(r'(?im)^supported_extensions\s*=\s*"([^"]+)"',meta)
  types=match[1].lower().split('|') if match else []
  if ext and types and ext not in types:continue
  required={63:['exec.bin','grom.bin'],99:['same_cdi/bios/cdimono1.zip']}.get(sid,[])
  missing=[x for x in required if not (RA/'system'/x).is_file()]
  if missing:raise ValueError('Needs firmware · '+', '.join(missing))
  return core,types
 if found:raise ValueError('Installed core does not accept .'+ext)
 raise ValueError('Needs core · '+PREFERRED[sid].split()[0])
def preflight(key,name):
 try:
  sid=int(key.split(':')[0]);ext=Path(name).suffix[1:].lower()
  archive=ext in ('zip','7z','rar') and sid!=39
  core,_=compatible(sid,'' if archive else ext)
  if archive and ext!='zip':return 'Manual extraction may be needed · '+core.stem.split('_libretro')[0]
  return core.stem.split('_libretro')[0]+(' installed · ZIP contents checked after download' if archive else ' installed · file checked after download')
 except (ValueError,OSError) as e:return str(e) if isinstance(e,ValueError) else 'Could not check core'
def status(path):
 return STATUS.get(str(path),'Downloaded · waiting for scan')
def disc_set(folder,entries):
 if len(entries)<2 or not folder.name.startswith('Disc Set '):return
 if len({e[0]['core_path'] for e in entries})!=1 or not all('m3u' in e[1] for e in entries):return
 parts={}
 label=None
 for item,_ in entries:
  m=re.search(r'(?i)[(\[]\s*(?:disc|disk|cd)\s*0*(\d+)(?:\s+of\s+(\d+))?\s*[)\]]',item['label'])
  if not m or m[2] and int(m[2])!=len(entries):return
  title=(item['label'][:m.start()]+item['label'][m.end():]).strip()
  if not title or label and label!=title:return
  label=title;parts[int(m[1])]=item['path']
 if sorted(parts)!=list(range(1,len(entries)+1)):return
 READY.mkdir(exist_ok=True)
 if not plain(READY):raise ValueError('Unsafe playlist folder')
 body=''.join(parts[i]+'\n' for i in sorted(parts))
 path=READY/('Set-'+hashlib.sha256(body.encode()).hexdigest()[:20]+'.m3u')
 if not path.exists():
  with tempfile.NamedTemporaryFile('w',encoding='utf8',dir=READY,delete=False) as tmp:tmp.write(body)
  os.rename(tmp.name,path)
 if not plain(path) or path.read_text('utf8')!=body:return
 return dict(entries[0][0],path=str(path),label=label)
def plain(path):
 return not path.is_symlink() and not getattr(path.lstat(),'st_file_attributes',0)&1024
def save(path,value):
 raw=json.dumps(value,ensure_ascii=False,indent=1)
 if path.exists() and path.read_text('utf-8')==raw:return
 with tempfile.NamedTemporaryFile('w',encoding='utf-8',dir=path.parent,delete=False) as tmp:tmp.write(raw)
 os.replace(tmp.name,path)
def validate(file,sid):
 ext=file.suffix[1:].lower()
 size=file.stat().st_size
 if size<256:raise ValueError('Empty or truncated game')
 with file.open('rb') as f:b=f.read(512)
 magic={'chd':b'MComprHD','rvz':b'RVZ\x01','wia':b'WIA\x01','wbfs':b'WBFS','nes':b'NES\x1a','z64':bytes.fromhex('80371240'),'n64':bytes.fromhex('40123780'),'v64':bytes.fromhex('37804012')}
 if ext in magic and not b.startswith(magic[ext]):raise ValueError('Game header does not match .'+ext)
 if ext=='rvz' and (sid==81 and b[116:120]!=bytes.fromhex('c2339f3d') or sid==96 and b[112:116]!=bytes.fromhex('5d1c9ea3')):raise ValueError('RVZ belongs to a different console')
 if ext in ('gcm','iso') and sid in (81,96) and b[28 if sid==81 else 24:32 if sid==81 else 28]!=bytes.fromhex('c2339f3d' if sid==81 else '5d1c9ea3'):raise ValueError('Wrong Nintendo disc format')
 if ext=='gba' and b[178]!=150:raise ValueError('Invalid GBA header')
 if ext in ('gb','gbc') and b[260:264]!=bytes.fromhex('ceed6666'):raise ValueError('Invalid Game Boy header')
 if ext=='32x' and b'SEGA' not in b[256:272]:raise ValueError('Invalid 32X header')
 if b.startswith((b'MZ',b'PK\x03\x04',b'<!DOCTYPE html')) and ext not in ('zip','wua'):raise ValueError('Wrong file type')
def clean_cue(source,files,sid):
 lines=[]; tracks=[]
 for line in source.splitlines():
  s=line.strip()
  if not s or re.match('(?i)^(REM|CATALOG|TITLE|PERFORMER|ISRC|SONGWRITER) ',s):continue
  m=re.fullmatch('(?i)FILE +"([^"]+)" +BINARY',s)
  if m:
   name=m[1].casefold()
   if name not in files or '/' in name or chr(92) in name:raise ValueError('Missing or unsafe CUE dependency')
   tracks.append(name);lines.append('FILE "'+files[name]+'" BINARY')
  elif re.fullmatch(r'(?i)TRACK +\d{1,2} +(AUDIO|MODE[12]/(2048|2336|2352)|CDI/2352)',s):
   if not tracks:raise ValueError('Track without file')
   lines.append('  '+s.upper().replace('CDI/2352','MODE2/2352'))
  elif re.fullmatch(r'(?i)(INDEX +\d{1,2}|PREGAP|POSTGAP) +\d{2,3}:\d\d:\d\d',s):lines.append('    '+s.upper())
  else:raise ValueError('Unsupported CUE directive')
 if not tracks or not any('INDEX 01' in l for l in lines):raise ValueError('Invalid disc index')
 return '\n'.join(lines)+'\n',tracks
def prepare(file,sid):
 if not READY.exists():READY.mkdir()
 if not plain(READY):raise ValueError('Unsafe target')
 sig=hashlib.sha256((str(file)+str(file.stat().st_mtime_ns)+str(file.stat().st_size)).encode()).hexdigest()[:20]
 stem=re.sub('[^a-zA-Z0-9 ._-]','',file.stem).strip()[:64]+'-'+sig[:8]
 out=READY/sig
 if out.exists():
  if not plain(out):raise ValueError('Unsafe target')
  for old in out.glob('game.*'):
   dest=out/(stem+old.suffix)
   if plain(old) and not dest.exists():os.link(old,dest)
  games=[x for x in out.glob(stem+'.*') if plain(x) and x.suffix[1:] in FORMATS[sid].split()]
  if len(games)!=1:raise ValueError('Check previously extracted files')
  return games[0]
 with zipfile.ZipFile(file) as z, tempfile.TemporaryDirectory(dir=READY) as tmp:
  dst=Path(tmp)/'ready';dst.mkdir()
  if len(z.filelist)>256:raise ValueError('Too many archive entries')
  picks=[]; bins={}
  for x in z.infolist():
   if x.is_dir():continue
   if x.flag_bits&1 or stat.S_ISLNK(x.external_attr>>16):raise ValueError('Encrypted or linked archive entry')
   ext=Path(x.filename).suffix[1:].lower()
   if ext in FORMATS[sid].split():picks.append(x)
   elif ext=='bin':
    key=Path(x.filename).name.casefold()
    if key in bins:raise ValueError('Duplicate track name')
    bins[key]=x
   elif ext not in ('txt','pdf','nfo','md','diz','png','jpg','jpeg','sfv','xml','dat','log','url','srt'):raise ValueError('Check archive contents (.'+ext[:10]+')')
  if len(picks)!=1:raise ValueError('Needs a single game or complete disc image')
  item=picks[0];ext=Path(item.filename).suffix.lower();target=dst/(stem+ext)
  tasks=[(item,target)]
  if ext=='.cue':
   if item.file_size>65536:raise ValueError('Oversized cue sheet')
   names={k:f'track{i:02d}.bin' for i,k in enumerate(bins,1)}
   cue,keys=clean_cue(z.read(item).decode('utf-8-sig'),names,sid)
   if set(keys)!=set(bins):raise ValueError('Unmatched tracks')
   tasks=[(bins[k],dst/names[k]) for k in dict.fromkeys(keys)]
   target.write_text(cue,encoding='ascii')
  elif bins:raise ValueError('Extra disc tracks need review')
  size=sum(x.file_size for x,_ in tasks)
  if size>min(20*1024**3,shutil.disk_usage(dst).free-3*1024**3):raise ValueError('Not enough extraction space or file too large')
  for x,t in tasks:
   with z.open(x) as src,t.open('xb') as dest:shutil.copyfileobj(src,dest,1024*1024)
   if t.stat().st_size!=x.file_size or x.file_size<256:raise ValueError('Truncated file')
  if ext!='.cue':validate(target,sid)
  os.rename(dst,out)
  return out/target.name
def scan():
 global STATUS
 checks={}
 cores={p.stem.lower().removesuffix('_libretro'):p for p in (RA/'cores').glob('*_libretro.dll') if plain(p)}
 items=[];problems=[];seen=set()
 if not plain(BASE):raise ValueError('Unsafe source')
 for folder,dirs,files in os.walk(BASE):
  d=Path(folder);dirs[:]=[x for x in dirs if not x.startswith('.') and plain(d/x)]
  if d==BASE:continue
  system=SYSTEMS.get(d.relative_to(BASE).parts[0])
  sid=system['id'] if system else 0
  group=[];errors=len(problems)
  for name in sorted(files):
   f=d/name;ext=f.suffix.lower()[1:]
   if name.startswith('.') or ext in ('txt','png','log','xml','aria2','jpg','nfo','srm','sav','json','md5','sha1','m3u'):continue
   if ext=='bin' and any(x.lower().endswith('.cue') for x in files):continue
   try:
    if not plain(f) or not f.is_file() or Path(str(f)+'.aria2').exists():continue
    if sid not in FORMATS:raise ValueError('No verified core mapping')
    if ext=='zip' and sid!=39:f=prepare(f,sid)
    elif ext not in FORMATS[sid].split():raise ValueError('Needs format review · .'+ext)
    ext=f.suffix[1:].lower()
    if ext=='cue':
     if f.stat().st_size>65536:raise ValueError('Oversized cue sheet')
     clean_cue(f.read_text('utf-8-sig'),{x.name.casefold():x.name for x in f.parent.glob('*') if x.suffix.lower()=='.bin' and plain(x) and x.is_file() and x.stat().st_size},sid)
    else:validate(f,sid)
    core,types=compatible(sid,ext)
    if f in seen:continue
    seen.add(f)
    db=next(iter(system['sources'].values()))
    items.append(dict(path=str(f),label=Path(name).stem,core_path=str(core),core_name=core.stem.split('_libretro')[0],crc32='00000000|crc',db_name=db+'.lpl'))
    group.append((items[-1],types))
    checks[str(d/name)]=('Extracted · ' if f!=d/name else '')+'Prepared · '+items[-1]['core_name']
   except Exception as e:
    checks[str(d/name)]=str(e)[:140] if isinstance(e,ValueError) else 'Check file · '+type(e).__name__
    problems.append([d.relative_to(BASE).parts[0],name,str(e)[:140] if isinstance(e,ValueError) else type(e).__name__])
  if d.name.startswith('Disc Set '):
   combined=disc_set(d,group) if errors==len(problems) else None
   if combined:
    items[-len(group):]=[combined]
    checks[str(d)]='Prepared · '+str(len(group))+' discs · M3U'
   else:checks[str(d)]='Review disc order or core support · discs kept separate'
 target=RA/'playlists' /'Web Library - Prepared.lpl'
 items.sort(key=lambda g:g['label'].casefold())
 ledger=HERE/'managed-entries.json'
 if target.exists():
  prior=json.loads(target.read_text('utf-8-sig'))
  owned=set(json.loads(ledger.read_text('utf8'))) if ledger.exists() else set()
  if not prior.get('web_library_managed') and any(g['path'] not in owned for g in prior['items']):raise ValueError('Existing custom playlist protected')
 save(ledger,[g['path'] for g in items])
 save(target,dict(version='1.5',web_library_managed=True,default_core_path='',default_core_name='',items=items))
 STATUS=checks
 save(HERE/'prepared-status.json',dict(count=len(items),issues=problems))
 return len(items),problems
def watch():
 while True:
  try:scan()
  except Exception as exc:
   try:save(HERE/'prepared-status.json',dict(issues=[['Scanner','Playlist',type(exc).__name__]]))
   except OSError:pass
  time.sleep(90)
if __name__=='__main__':print(scan())
